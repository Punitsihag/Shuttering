import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';

const STORAGE_KEY = 'skywinn_saved_drivers_v1';

// Module-level cache & subscriber list so every modal stays in sync instantaneously
let cachedRemoteDrivers = null;
let inflightPromise = null;
const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore subscriber error
    }
  }
}

export function normalizeVehicleKey(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function formatVehicleDisplay(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function loadLocalDrivers() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalDriver({ vehicleNo, driverName, driverMobile }) {
  const key = normalizeVehicleKey(vehicleNo);
  if (!key) return null;
  const display = formatVehicleDisplay(vehicleNo);
  const name = String(driverName || '').trim();
  const mobile = String(driverMobile || '').trim();
  const now = new Date().toISOString();

  const existingList = loadLocalDrivers();
  const idx = existingList.findIndex((d) => normalizeVehicleKey(d.vehicleNo || d.vehicleKey) === key);
  let savedEntry;
  let nextList;

  if (idx >= 0) {
    const prev = existingList[idx];
    savedEntry = {
      id: prev.id ?? null,
      vehicleKey: key,
      vehicleNo: display || prev.vehicleNo,
      driverName: name || prev.driverName || '',
      driverMobile: mobile || prev.driverMobile || '',
      updatedAt: now,
    };
    nextList = [savedEntry, ...existingList.filter((_, i) => i !== idx)];
  } else {
    savedEntry = {
      id: null,
      vehicleKey: key,
      vehicleNo: display,
      driverName: name,
      driverMobile: mobile,
      updatedAt: now,
    };
    nextList = [savedEntry, ...existingList].slice(0, 500);
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // ignore storage quota errors
  }

  // Also patch module cache immediately so any modal opened right after sees the new driver
  if (Array.isArray(cachedRemoteDrivers)) {
    cachedRemoteDrivers = mergeDriverLists([savedEntry], cachedRemoteDrivers);
  }
  notifyListeners();
  return savedEntry;
}

export function extractDriversFromRecords(records = []) {
  if (!Array.isArray(records)) return [];
  const out = [];
  for (const r of records) {
    if (!r) continue;
    const rawVehicle = r.vehicleNo ?? r.vehicleNumber ?? '';
    const key = normalizeVehicleKey(rawVehicle);
    if (!key) continue;
    out.push({
      id: null,
      vehicleKey: key,
      vehicleNo: formatVehicleDisplay(rawVehicle),
      driverName: String(r.transporterName ?? r.driverName ?? '').trim(),
      driverMobile: String(r.driverMobile ?? r.driverNumber ?? '').trim(),
      updatedAt: r.updatedAt || r.createdAt || r.challanDate || r.entryDate || '',
    });
  }
  return out;
}

export function mergeDriverLists(...lists) {
  const byKey = new Map();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (!raw) continue;
      const key = normalizeVehicleKey(raw.vehicleKey || raw.vehicleNo || raw.vehicleNumber);
      if (!key) continue;
      const display = formatVehicleDisplay(raw.vehicleNo || raw.vehicleNumber || key);
      const name = String(raw.driverName ?? raw.transporterName ?? '').trim();
      const mobile = String(raw.driverMobile ?? raw.driverNumber ?? '').trim();
      const ts = raw.updatedAt || raw.createdAt || '';
      const tsMs = ts ? Date.parse(ts) || 0 : 0;

      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, {
          id: raw.id ?? null,
          vehicleKey: key,
          vehicleNo: display,
          driverName: name,
          driverMobile: mobile,
          updatedAt: ts,
          _tsMs: tsMs,
        });
      } else {
        const takeNewer = tsMs > prev._tsMs;
        byKey.set(key, {
          id: prev.id ?? raw.id ?? null,
          vehicleKey: key,
          vehicleNo: takeNewer ? display : prev.vehicleNo,
          driverName: takeNewer ? (name || prev.driverName) : (prev.driverName || name),
          driverMobile: takeNewer ? (mobile || prev.driverMobile) : (prev.driverMobile || mobile),
          updatedAt: takeNewer ? ts : prev.updatedAt,
          _tsMs: Math.max(prev._tsMs, tsMs),
        });
      }
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => {
      if (b._tsMs !== a._tsMs) return b._tsMs - a._tsMs;
      return a.vehicleNo.localeCompare(b.vehicleNo);
    })
    .map((entry) => ({
      id: entry.id,
      vehicleKey: entry.vehicleKey,
      vehicleNo: entry.vehicleNo,
      driverName: entry.driverName,
      driverMobile: entry.driverMobile,
      updatedAt: entry.updatedAt,
    }));
}

export function filterDrivers(drivers = [], query = '') {
  const list = Array.isArray(drivers) ? drivers : [];
  const rawQ = String(query || '').trim();
  if (!rawQ) return list.slice(0, 30);

  const qKey = normalizeVehicleKey(rawQ);
  const qLower = rawQ.toLowerCase();

  const scored = [];
  for (const d of list) {
    const vKey = d.vehicleKey || normalizeVehicleKey(d.vehicleNo);
    const vLower = String(d.vehicleNo || '').toLowerCase();
    const nLower = String(d.driverName || '').toLowerCase();
    const mStr = String(d.driverMobile || '').toLowerCase();

    let rank = -1;
    if (qKey && vKey.startsWith(qKey)) rank = 0;
    else if (qKey && vKey.includes(qKey)) rank = 1;
    else if (vLower.includes(qLower)) rank = 2;
    else if (nLower.includes(qLower) || mStr.includes(qLower)) rank = 3;

    if (rank >= 0) {
      scored.push({ d, rank });
    }
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return String(a.d.vehicleNo || '').localeCompare(String(b.d.vehicleNo || ''));
  });
  return scored.slice(0, 40).map((x) => x.d);
}

export function findExactDriver(drivers = [], vehicleNo = '') {
  const key = normalizeVehicleKey(vehicleNo);
  if (key.length < 4) return null;
  return (drivers || []).find((d) => (d.vehicleKey || normalizeVehicleKey(d.vehicleNo)) === key) || null;
}

async function fetchRemoteDrivers(force = false) {
  if (!force && Array.isArray(cachedRemoteDrivers)) return cachedRemoteDrivers;
  if (!force && inflightPromise) return inflightPromise;

  inflightPromise = apiRequest('/api/company/drivers')
    .then((res) => {
      const list = Array.isArray(res) ? res : [];
      cachedRemoteDrivers = mergeDriverLists(loadLocalDrivers(), list);
      // Warm localStorage with server records so next load is instant even offline
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedRemoteDrivers.slice(0, 500)));
      } catch {
        // ignore quota errors
      }
      notifyListeners();
      return cachedRemoteDrivers;
    })
    .catch(() => {
      // Gracefully fall back to localStorage + in-memory records if endpoint is unavailable
      return cachedRemoteDrivers || loadLocalDrivers();
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function useDriverDirectory(extraRecordArrays = []) {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    listeners.add(onChange);
    // Fetch fresh merged directory from server in background
    fetchRemoteDrivers(false);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const fromProps = useMemo(() => {
    const out = [];
    for (const arr of extraRecordArrays) {
      if (Array.isArray(arr) && arr.length > 0) {
        out.push(...extractDriversFromRecords(arr));
      }
    }
    return out;
  }, [extraRecordArrays]);

  const propsSignature = useMemo(
    () =>
      fromProps
        .map((d) => `${d.vehicleKey}|${d.driverName}|${d.driverMobile}`)
        .join(';'),
    [fromProps]
  );

  const drivers = useMemo(() => {
    void version; // re-derive whenever localStorage or remote cache updates
    void propsSignature;
    const local = loadLocalDrivers();
    return mergeDriverLists(cachedRemoteDrivers || [], local, fromProps);
  }, [version, propsSignature, fromProps]);

  const saveDriver = useCallback(({ vehicleNo, driverName, driverMobile }) => {
    return saveLocalDriver({ vehicleNo, driverName, driverMobile });
  }, []);

  const refreshDrivers = useCallback(() => {
    return fetchRemoteDrivers(true);
  }, []);

  return { drivers, saveDriver, refreshDrivers };
}
