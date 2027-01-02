import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { formatLookupAddress } from '../../utils/gstinHelper';
import { compareChallanNumberDesc, exportChallanExcel, exportChallanPdf } from '../../utils/challanExport';
import {
  countByFinancialYear,
  getFinancialYearForDate,
  getFinancialYearOptions,
  getFinancialYearRange,
  groupItemsByFinancialYear,
  matchesFyAndDateRange,
} from '../../utils/financialYear';
import { useDriverDirectory } from '../../utils/driverDirectory';
import FinancialYearDateBar from './FinancialYearDateBar';
import SearchableItemSelect from './SearchableItemSelect';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import GstinLookupInput from './GstinLookupInput';
import DuplicateChallanNoticeModal, { isDuplicateChallanEntry } from './DuplicateChallanNoticeModal';
import { showConfirmPopup, showDataPopup, showTopToast } from './TopToast';

const DEFAULT_HSN = '730890';
const AUTO_EST_RATE = 82.6;

function todayIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function suggestNextKachaChallanNo(rows, type, settings) {
  let prefix = 'IH-';
  if (type === 'RECEIVE') {
    const raw = (settings?.receivingPrefix || '').trim();
    prefix = !raw || raw.toUpperCase() === 'RC' ? 'RH-' : raw;
  } else {
    const raw = (settings?.challanPrefix || '').trim();
    prefix = !raw || raw.toUpperCase() === 'DC' ? 'IH-' : raw;
  }
  const existing = new Set((rows || []).map((r) => String(r.challanNumber || '').trim()).filter(Boolean));
  let seq = 1;
  while (seq < 100000) {
    const cand = `${prefix}${String(seq).padStart(3, '0')}`;
    if (!existing.has(cand)) return cand;
    seq += 1;
  }
  return `${prefix}001`;
}

function calcAutoEstimate(wtStr) {
  if (wtStr === '' || wtStr === null || wtStr === undefined) return '';
  const wt = Number(wtStr);
  if (!Number.isFinite(wt) || wt < 0) return '';
  return String(Math.round(wt * AUTO_EST_RATE * 100) / 100);
}

function upperRow(r) {
  return r ? { ...r, itemName: r.itemName ? String(r.itemName).toUpperCase() : r.itemName } : r;
}

function buildLocalStorageKey(user) {
  return `skywinn_kacha_challans_v1_${user?.companyId || user?.id || 'default'}`;
}

function loadLocalKacha(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(upperRow) : [];
  } catch {
    return [];
  }
}

function saveLocalKacha(key, rows) {
  try {
    window.localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    // ignore storage quota errors
  }
}

function isMissingEndpointErr(err) {
  const msg = String(err?.message || '');
  return err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg);
}

function groupRowsByChallan(rows) {
  const map = new Map();
  for (const r of rows) {
    const key = `${String(r.type || 'ISSUE').toUpperCase()}||${String(r.challanNumber || '').trim()}||${String(r.siteId || r.partyName || '')}`;
    if (!map.has(key)) map.set(key, { key, lines: [] });
    map.get(key).lines.push(r);
  }
  return Array.from(map.values()).sort((a, b) =>
    compareChallanNumberDesc(a.lines[0]?.challanNumber, b.lines[0]?.challanNumber)
  );
}

function buildDeduplicatedParties(parties, sites) {
  const byName = new Map();
  for (const s of sites || []) {
    const pName = String(s.partyName || '').trim();
    if (!pName) continue;
    const norm = pName.toLowerCase();
    if (!byName.has(norm)) {
      byName.set(norm, { key: norm, name: pName, party: null, sites: [] });
    }
    byName.get(norm).sites.push(s);
  }
  for (const p of parties || []) {
    const pName = String(p.name || p.partyName || '').trim();
    if (!pName) continue;
    const norm = pName.toLowerCase();
    if (!byName.has(norm)) {
      byName.set(norm, { key: norm, name: pName, party: p, sites: [] });
    } else {
      byName.get(norm).party = p;
    }
  }
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function KachaChallanModal({
  mode, // 'create' | 'edit'
  type, // 'ISSUE' | 'RECEIVE'
  initialLines = [],
  allRows = [],
  parties = [],
  sites = [],
  inventory = [],
  settings = {},
  savedDrivers = [],
  onRefreshData,
  onQuickAddSite,
  onQuickAddItem,
  onClose,
  onSaveCreate,
  onSaveEdit,
}) {
  const isEdit = mode === 'edit';
  const isIssue = type === 'ISSUE';
  const isReceive = type === 'RECEIVE';
  const first = initialLines[0] || {};
  const lineIds = useMemo(() => new Set(initialLines.map((l) => l.id)), [initialLines]);
  const dedupParties = useMemo(() => buildDeduplicatedParties(parties, sites), [parties, sites]);

  const initialPartyMatch = useMemo(() => {
    if (!isEdit) return '';
    const norm = String(first.partyName || '').trim().toLowerCase();
    return dedupParties.find((p) => p.key === norm)?.key || '';
  }, [isEdit, first.partyName, dedupParties]);

  const defaultHsn = DEFAULT_HSN;
  const [selectedPartyKey, setSelectedPartyKey] = useState(initialPartyMatch);
  const [siteId, setSiteId] = useState(first.siteId ? String(first.siteId) : '');
  const [partyName, setPartyName] = useState(first.partyName || '');
  const [siteName, setSiteName] = useState(first.siteName || '');
  const [challanNumber, setChallanNumber] = useState(
    isEdit ? first.challanNumber || '' : suggestNextKachaChallanNo(allRows, type, settings)
  );
  const [challanDate, setChallanDate] = useState(isEdit ? first.challanDate || todayIso() : todayIso());
  const [hsnCode, setHsnCode] = useState(DEFAULT_HSN);
  const [cartage, setCartage] = useState(
    isEdit
      ? initialLines.find((x) => Number(x.transportCharge || 0) > 0)?.transportCharge ?? (first.transportCharge || '')
      : ''
  );
  const [estimateWeight, setEstimateWeight] = useState(
    isEdit
      ? initialLines.find((x) => x.estimateWeight != null && Number(x.estimateWeight) > 0)?.estimateWeight ?? ''
      : ''
  );
  const [estimateValue, setEstimateValue] = useState(
    isEdit
      ? initialLines.find((x) => x.estimateValue != null && Number(x.estimateValue) > 0)?.estimateValue ?? ''
      : ''
  );
  const [advanceOrDeposit, setAdvanceOrDeposit] = useState(
    isEdit
      ? initialLines.find((x) => x.advanceOrDeposit != null && Number(x.advanceOrDeposit) > 0)?.advanceOrDeposit ?? ''
      : ''
  );
  const [placeOfSupplyName, setPlaceOfSupplyName] = useState(first.placeOfSupplyName || '');
  const [placeOfSupplyAddress, setPlaceOfSupplyAddress] = useState(first.placeOfSupplyAddress || '');
  const [placeOfSupplyStateCode, setPlaceOfSupplyStateCode] = useState(first.placeOfSupplyStateCode || '');
  const [placeOfSupplyGstin, setPlaceOfSupplyGstin] = useState(first.placeOfSupplyGstin || '');
  const [vehicleNo, setVehicleNo] = useState(first.vehicleNo || '');
  const [transporterName, setTransporterName] = useState(first.transporterName || '');
  const [driverMobile, setDriverMobile] = useState(first.driverMobile || '');
  const [ewayBillNo, setEwayBillNo] = useState(first.ewayBillNo || '');
  const [timeSlot, setTimeSlot] = useState(
    first.timeSlot || (isIssue ? 'Morning' : 'Evening')
  );
  const [notes, setNotes] = useState(first.notes || '');

  const [itemRows, setItemRows] = useState(() =>
    isEdit
      ? initialLines.map((l) => ({
          id: l.id,
          inventoryItemId: l.inventoryItemId || '',
          itemName: String(l.itemName || '').toUpperCase(),
          quantity: String(l.quantity || ''),
          excessQuantity: String(l.excessQuantity ?? 0),
          ratePerDay: String(l.ratePerDay ?? 0),
        }))
      : []
  );
  const [deletedIds, setDeletedIds] = useState([]);
  const [pendingByItem, setPendingByItem] = useState({});

  const [draftItemId, setDraftItemId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftExcessQty, setDraftExcessQty] = useState('');
  const [draftRate, setDraftRate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dupMatch, setDupMatch] = useState(null);
  const [pendingAction, setPendingAction] = useState(false);

  const selectedPartyObj = useMemo(
    () => dedupParties.find((p) => p.key === selectedPartyKey) || null,
    [dedupParties, selectedPartyKey]
  );

  const selectedSiteObj = useMemo(
    () => (sites || []).find((s) => String(s.id) === String(siteId)) || null,
    [sites, siteId]
  );

  // Read-only pending items lookup for Kacha Receive Challan (mirrors original Receiving Challan)
  useEffect(() => {
    if (!isReceive || !siteId) {
      return;
    }
    let cancelled = false;
    apiRequest(`/api/company/sites/${siteId}/pending-items`)
      .then((list) => {
        if (cancelled) return;
        const map = {};
        for (const entry of list || []) {
          map[String(entry.inventoryItemId)] = entry;
        }
        setPendingByItem(map);
      })
      .catch(() => {
        if (!cancelled) setPendingByItem({});
      });
    return () => {
      cancelled = true;
    };
  }, [siteId, isReceive]);

  const applyPosFromSiteOrParty = (s, partyObj) => {
    const rawGst = String(s?.gstin || partyObj?.party?.gstNumber || partyObj?.party?.gstin || '').trim();
    const cleanGst = rawGst && rawGst !== 'Non-GST' ? rawGst : '';
    const fullAddr = s
      ? [s.siteName, s.addressLine2, s.address].filter(Boolean).join(', ')
      : String(partyObj?.party?.address || '').trim();
    setPlaceOfSupplyName(s?.partyName || partyObj?.name || '');
    setPlaceOfSupplyAddress(fullAddr);
    setPlaceOfSupplyGstin(cleanGst);
    if (/^\d{2}/.test(cleanGst) && cleanGst.slice(0, 2) >= '01' && cleanGst.slice(0, 2) <= '38') {
      setPlaceOfSupplyStateCode(cleanGst.slice(0, 2));
    } else {
      setPlaceOfSupplyStateCode('');
    }
  };

  const handleSelectParty = (pKey) => {
    if (pKey === '__ADD_SITE__') {
      onQuickAddSite?.();
      return;
    }
    setSelectedPartyKey(pKey);
    const obj = dedupParties.find((p) => p.key === pKey);
    if (!obj) {
      setSiteId('');
      setPartyName('');
      setSiteName('');
      setPendingByItem({});
      return;
    }
    setPartyName(obj.name);
    if (obj.sites.length > 0) {
      // Automatically pick an active (CURRENT) site just like original challans
      const preferred = obj.sites.find((s) => s.status === 'CURRENT') || obj.sites[0];
      setSiteId(String(preferred.id));
      setSiteName(preferred.siteName || '');
      applyPosFromSiteOrParty(preferred, obj);
    } else {
      setSiteId('');
      setSiteName(obj.name);
      setPendingByItem({});
      applyPosFromSiteOrParty(null, obj);
    }
  };

  const handleSelectSite = (sid) => {
    setSiteId(sid);
    if (!sid) setPendingByItem({});
    const s = (selectedPartyObj?.sites || []).find((x) => String(x.id) === String(sid));
    if (s) {
      setSiteName(s.siteName || '');
      applyPosFromSiteOrParty(s, selectedPartyObj);
    }
  };

  const handleReceiveAll = async () => {
    if (!siteId) {
      showTopToast('warning', 'Select a party/site first to load pending items.');
      return;
    }
    try {
      const list = await apiRequest(`/api/company/sites/${siteId}/pending-items`);
      if (!list || list.length === 0) {
        showTopToast('warning', 'No pending items found on this site.');
        return;
      }
      setItemRows(
        list.map((p) => ({
          id: null,
          inventoryItemId: p.inventoryItemId,
          itemName: String(p.itemName || '').toUpperCase(),
          quantity: String(p.pendingQty),
          excessQuantity: '0',
          ratePerDay: String(Number(p.dailyRate || 0)),
        }))
      );
      showTopToast('success', `Loaded ${list.length} pending item${list.length === 1 ? '' : 's'}!`);
    } catch {
      showTopToast('error', 'Could not load pending items.');
    }
  };

  const handleDraftItemChange = (val) => {
    if (val === '__ADD_ITEM__') {
      onQuickAddItem?.();
      return;
    }
    setDraftItemId(val);
    const inv = (inventory || []).find((i) => String(i.id) === String(val));
    if (inv && inv.dailyRate != null) setDraftRate(String(inv.dailyRate));
  };

  const addDraftItem = () => {
    const inv = (inventory || []).find((i) => String(i.id) === String(draftItemId));
    const qty = Number(draftQty);
    if (!inv || !Number.isFinite(qty) || qty <= 0) {
      showTopToast('warning', 'Select an item and enter a valid positive quantity.');
      return;
    }
    const rate = draftRate !== '' ? Number(draftRate) : Number(inv.dailyRate || 0);
    const excess = isReceive && draftExcessQty !== '' ? Number(draftExcessQty) : 0;
    setItemRows((prev) => [
      ...prev,
      {
        id: null,
        inventoryItemId: inv.id,
        itemName: String(inv.itemName || '').toUpperCase(),
        quantity: String(qty),
        excessQuantity: String(Number.isFinite(excess) && excess >= 0 ? excess : 0),
        ratePerDay: String(Number.isFinite(rate) ? rate : 0),
      },
    ]);
    setDraftItemId('');
    setDraftQty('');
    setDraftExcessQty('');
    setDraftRate('');
  };

  const commitSave = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      let finalItems = [...itemRows];
      if (draftItemId && Number(draftQty) > 0) {
        const inv = (inventory || []).find((i) => String(i.id) === String(draftItemId));
        if (inv) {
          finalItems.push({
            id: null,
            inventoryItemId: inv.id,
            itemName: String(inv.itemName || '').toUpperCase(),
            quantity: String(Number(draftQty)),
            excessQuantity: String(isReceive && draftExcessQty !== '' ? Number(draftExcessQty) : 0),
            ratePerDay: String(draftRate !== '' ? Number(draftRate) : Number(inv.dailyRate || 0)),
          });
        }
      }

      if (finalItems.length === 0) {
        showTopToast('warning', 'Please add at least one item.');
        setSubmitting(false);
        return;
      }

      const finalHsn = String(hsnCode || '').trim() || defaultHsn;
      const payload = {
        siteId: siteId ? Number(siteId) : null,
        partyName: String(partyName || '').trim() || 'PARTY',
        siteName: String(siteName || partyName || '').trim(),
        type,
        challanNumber: String(challanNumber || '').trim() || suggestNextKachaChallanNo(allRows, type, settings),
        challanDate: challanDate || todayIso(),
        hsnCode: finalHsn,
        transportCharge: cartage !== '' ? Number(cartage) : 0,
        advanceOrDeposit: advanceOrDeposit !== '' ? Number(advanceOrDeposit) : null,
        estimateValue: estimateValue !== '' ? Number(estimateValue) : null,
        estimateWeight: estimateWeight !== '' ? Number(estimateWeight) : null,
        vehicleNo: vehicleNo.trim(),
        transporterName: transporterName.trim(),
        driverMobile: driverMobile.trim(),
        ewayBillNo: ewayBillNo.trim(),
        placeOfSupplyName: placeOfSupplyName.trim(),
        placeOfSupplyAddress: placeOfSupplyAddress.trim(),
        placeOfSupplyStateCode: placeOfSupplyStateCode.trim(),
        placeOfSupplyGstin: placeOfSupplyGstin.trim(),
        timeSlot,
        notes: notes.trim(),
        items: finalItems.map((r) => ({
          id: r.id,
          inventoryItemId: r.inventoryItemId ? Number(r.inventoryItemId) : null,
          itemName: String(r.itemName || '').trim().toUpperCase(),
          quantity: Number(r.quantity),
          excessQuantity: isReceive ? Math.max(0, Number(r.excessQuantity || 0)) : 0,
          ratePerDay: Number(r.ratePerDay || 0),
        })),
      };

      if (isEdit) {
        await onSaveEdit(payload, deletedIds);
        showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', `Kacha Challan ${payload.challanNumber} updated successfully.`);
      } else {
        await onSaveCreate(payload);
        showDataPopup('success', 'DATA IS SUCCESSFULLY SAVED', `Kacha Challan ${payload.challanNumber} saved successfully.`);
      }
      onClose();
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT SAVED', `${err?.message || 'Failed to save kacha challan.'}${code}`);
    } finally {
      setSubmitting(false);
      setPendingAction(false);
      setDupMatch(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!String(partyName || '').trim()) {
      showTopToast('warning', 'Please select or enter a Party Name.');
      return;
    }
    const match = isDuplicateChallanEntry(allRows, challanNumber, challanDate, {
      excludeIds: isEdit ? lineIds : null,
      matchType: type,
    });
    if (match) {
      setDupMatch(match);
      setPendingAction(true);
      return;
    }
    await commitSave();
  };

  const timeOptions = isIssue
    ? ['Morning', 'Evening (The day is not counted)']
    : ['Morning (The day is not counted)', 'Evening'];

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col border border-slate-200"
        >
          <div className="bg-[#01276B] text-white px-5 py-3 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-base uppercase tracking-wide">
                {isEdit ? 'Edit' : 'New'} Kacha {isIssue ? 'Delivery (Issue)' : 'Receiving'} Challan
              </h2>
              <p className="text-[11px] text-amber-200">
                Isolated Kacha Challan — NOT added to Stock, Godown Sheet, Master Sheet, or Party Balance Sheet
              </p>
            </div>
            <button type="button" onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
              <X size={20} />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4 flex-1 text-sm">
            {/* Party & Site Selection (mirrors original SiteSelectRow) */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold text-[#0d2c54] mb-1">Select Party (Saved)</label>
                  <select
                    value={selectedPartyKey}
                    onChange={(e) => handleSelectParty(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
                  >
                    <option value="">Choose Party (or type manually)...</option>
                    {onQuickAddSite && <option value="__ADD_SITE__">+ Add New Party / Site</option>}
                    {dedupParties.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.name.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedPartyObj && selectedPartyObj.sites.length > 1 ? (
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-bold text-[#0b2c59] mb-1">
                      Delivery Site / Address ({selectedPartyObj.sites.length})
                    </label>
                    <select
                      value={siteId}
                      onChange={(e) => handleSelectSite(e.target.value)}
                      className="w-full px-3 py-2 border border-blue-300 rounded-[4px] text-sm bg-blue-50/40 focus:outline-none focus:border-[#1261d4]"
                    >
                      <option value="">-- Choose Site --</option>
                      {selectedPartyObj.sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.siteName}{s.addressLine2 ? `, ${s.addressLine2}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-bold text-[#0d2c54] mb-1">Party Name *</label>
                    <input
                      type="text"
                      required
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      placeholder="Party Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                    />
                  </div>
                )}
                <div className={onRefreshData ? 'sm:col-span-3' : 'sm:col-span-4'}>
                  <label className="block text-xs font-bold text-[#0d2c54] mb-1">Site Name</label>
                  <input
                    type="text"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    placeholder="Site / Project name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  />
                </div>
                {onRefreshData && (
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      title="Refresh Parties, Sites & Inventory"
                      onClick={onRefreshData}
                      className="w-10 h-10 rounded-[4px] bg-[#008000] hover:bg-[#006400] text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <RefreshCw size={17} />
                    </button>
                  </div>
                )}
              </div>
              {selectedSiteObj && (
                <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded px-2.5 py-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span>
                    <strong className="text-[#0b2c59]">Site:</strong> {selectedSiteObj.siteName}
                    {selectedSiteObj.addressLine2 ? `, ${selectedSiteObj.addressLine2}` : ''}
                  </span>
                  {selectedSiteObj.phone && (
                    <span><strong className="text-[#0b2c59]">Ph:</strong> {selectedSiteObj.phone}</span>
                  )}
                  {selectedSiteObj.gstin && selectedSiteObj.gstin !== 'Non-GST' && (
                    <span className="font-mono"><strong className="text-[#0b2c59] font-sans">GST:</strong> {selectedSiteObj.gstin}</span>
                  )}
                </div>
              )}
            </div>

            {/* Header Numbers & Auto Formulas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div>
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">Challan No. *</label>
                <input
                  type="text"
                  required
                  placeholder={isReceive ? 'RH-001' : 'IH-001'}
                  value={challanNumber}
                  onChange={(e) => setChallanNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-mono font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                  Date *
                  {getFinancialYearForDate(challanDate) && (
                    <span
                      title={getFinancialYearRange(getFinancialYearForDate(challanDate)).displayRange}
                      className="ml-1.5 text-[10px] font-bold text-[#01276B] bg-blue-100 px-1.5 py-0.5 rounded"
                    >
                      FY {getFinancialYearForDate(challanDate)}
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  required
                  value={challanDate}
                  onChange={(e) => setChallanDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">HSN Code</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  placeholder="730890"
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">Cartage (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cartage}
                  onChange={(e) => setCartage(e.target.value)}
                  placeholder="Freight / cartage"
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                  {isIssue ? 'Advance Payment' : 'Deposit'} (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={advanceOrDeposit}
                  onChange={(e) => setAdvanceOrDeposit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                  Estimate Value (₹)
                  <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Auto from Kata Wt × 82.6"
                  value={estimateValue}
                  onChange={(e) => setEstimateValue(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-xs font-bold text-[#0d2c54] mb-1">Kata Parchi Wt (KG)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Enter Kata parchi weight to auto-fill Estimate Value"
                  value={estimateWeight}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEstimateWeight(val);
                    setEstimateValue(calcAutoEstimate(val));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white"
                />
              </div>
            </div>

            {/* Place of Supply (exact GST auto-fill parity with original challan) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-blue-50/50 border border-blue-200 rounded-lg p-3">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">Place of Supply — Name</label>
                <input
                  type="text"
                  value={placeOfSupplyName}
                  onChange={(e) => setPlaceOfSupplyName(e.target.value)}
                  placeholder="Consignee / Site party name"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">
                  Place of Supply — Address (if different from Party Bill To)
                </label>
                <input
                  type="text"
                  value={placeOfSupplyAddress}
                  onChange={(e) => setPlaceOfSupplyAddress(e.target.value)}
                  placeholder="Delivery site address"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">POS State Code</label>
                <input
                  type="text"
                  value={placeOfSupplyStateCode}
                  onChange={(e) => setPlaceOfSupplyStateCode(e.target.value)}
                  placeholder="03 / 04"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-12">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">
                  POS GSTIN (auto-fills Name, Address &amp; State Code + checks GSTIN)
                </label>
                <GstinLookupInput
                  compact
                  value={placeOfSupplyGstin}
                  placeholder="Optional 15-char GSTIN"
                  buttonLabel="Fetch GST"
                  onChange={(clean, decoded) => {
                    setPlaceOfSupplyGstin(clean);
                    if (decoded?.stateCode) setPlaceOfSupplyStateCode(decoded.stateCode);
                  }}
                  onResolved={(res) => {
                    if (res.gstin) setPlaceOfSupplyGstin(res.gstin);
                    if (res.name) setPlaceOfSupplyName(res.name);
                    const fullAddr = formatLookupAddress(res);
                    if (fullAddr) setPlaceOfSupplyAddress(fullAddr);
                    if (res.stateCode) setPlaceOfSupplyStateCode(res.stateCode);
                  }}
                />
              </div>
            </div>

            {/* Item Builder */}
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-900 uppercase">Items on Kacha Challan</div>
                {isReceive && siteId && (
                  <div className="text-xs text-[#223354]">
                    Select Items or{' '}
                    <button
                      type="button"
                      onClick={handleReceiveAll}
                      className="text-[#1976d2] hover:underline font-semibold cursor-pointer"
                    >
                      receive all
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className={isReceive ? 'sm:col-span-4' : 'sm:col-span-5'}>
                  <label className="block text-[11px] font-semibold mb-1">Choose Item (Search)</label>
                  <SearchableItemSelect
                    items={inventory}
                    value={draftItemId}
                    onChange={handleDraftItemChange}
                    placeholder="Choose item... (type e.g. 24)"
                    showAddNew={Boolean(onQuickAddItem)}
                    onAddNew={() => handleDraftItemChange('__ADD_ITEM__')}
                    getExtraMeta={(i) => {
                      const pending = pendingByItem[String(i.id)]?.pendingQty;
                      return pending !== undefined ? ` | Site Pending: ${pending}` : '';
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">Qty *</label>
                  <input
                    type="number"
                    min="1"
                    value={draftQty}
                    onChange={(e) => setDraftQty(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDraftItem();
                      }
                    }}
                    placeholder="Qty"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded text-sm bg-white"
                  />
                </div>
                {isReceive && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Excess Qty</label>
                    <input
                      type="number"
                      min="0"
                      value={draftExcessQty}
                      onChange={(e) => setDraftExcessQty(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addDraftItem();
                        }
                      }}
                      placeholder="0"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                )}
                <div className={isReceive ? 'sm:col-span-2' : 'sm:col-span-3'}>
                  <label className="block text-[11px] font-semibold mb-1">Rate / Day (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draftRate}
                    onChange={(e) => setDraftRate(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDraftItem();
                      }
                    }}
                    placeholder="0"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded text-sm bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={addDraftItem}
                    className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded uppercase cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
              </div>

              {itemRows.length > 0 && (
                <div className="overflow-x-auto bg-white rounded border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 text-[#01276B] uppercase">
                      <tr>
                        <th className="px-3 py-1.5 text-left">#</th>
                        <th className="px-3 py-1.5 text-left">Item Name</th>
                        <th className="px-3 py-1.5 text-right w-28">Qty</th>
                        {isReceive && <th className="px-3 py-1.5 text-right w-28">Excess Qty</th>}
                        <th className="px-3 py-1.5 text-right w-28">Rate/Day</th>
                        <th className="px-3 py-1.5 text-center w-24">Edit / Del</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemRows.map((row, idx) => (
                        <tr key={`${row.id || 'new'}-${idx}`} className="border-t border-slate-100">
                          <td className="px-3 py-1.5 font-semibold text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-1.5 font-bold text-slate-800">{row.itemName}</td>
                          <td className="px-3 py-1.5 text-right">
                            <input
                              id={`kacha-qty-${idx}`}
                              type="number"
                              min="1"
                              value={row.quantity}
                              onChange={(e) =>
                                setItemRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r))
                                )
                              }
                              className="w-20 px-2 py-1 border border-slate-300 rounded text-right font-semibold"
                            />
                          </td>
                          {isReceive && (
                            <td className="px-3 py-1.5 text-right">
                              <input
                                type="number"
                                min="0"
                                value={row.excessQuantity ?? 0}
                                onChange={(e) =>
                                  setItemRows((prev) =>
                                    prev.map((r, i) => (i === idx ? { ...r, excessQuantity: e.target.value } : r))
                                  )
                                }
                                className="w-20 px-2 py-1 border border-slate-300 rounded text-right"
                              />
                            </td>
                          )}
                          <td className="px-3 py-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={row.ratePerDay}
                              onChange={(e) =>
                                setItemRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, ratePerDay: e.target.value } : r))
                                )
                              }
                              className="w-20 px-2 py-1 border border-slate-300 rounded text-right"
                            />
                          </td>
                          <td className="px-3 py-1.5 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Edit Qty"
                                onClick={() => {
                                  const el = document.getElementById(`kacha-qty-${idx}`);
                                  if (el) {
                                    el.focus();
                                    el.select();
                                  }
                                }}
                                className="p-1 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded inline-flex items-center gap-0.5 text-[10px] font-bold cursor-pointer"
                              >
                                <Edit3 size={12} />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (row.id) setDeletedIds((prev) => [...prev, row.id]);
                                  setItemRows((prev) => prev.filter((_, i) => i !== idx));
                                }}
                                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Transport, E-Way Bill & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Vehicle No.</label>
                <VehicleNoAutocomplete
                  value={vehicleNo}
                  onChange={setVehicleNo}
                  drivers={savedDrivers}
                  onSelectDriver={(d) => {
                    setVehicleNo(d.vehicleNo || '');
                    if (d.driverName) setTransporterName(d.driverName);
                    if (d.driverMobile) setDriverMobile(d.driverMobile);
                  }}
                  onExactMatch={(d) => {
                    if (d.driverName && !transporterName) setTransporterName(d.driverName);
                    if (d.driverMobile && !driverMobile) setDriverMobile(d.driverMobile);
                  }}
                  placeholder="Vehicle No (type e.g. CH)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Driver Name</label>
                <input
                  type="text"
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Driver Mobile</label>
                <input
                  type="tel"
                  value={driverMobile}
                  onChange={(e) => setDriverMobile(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">E-Way Bill No.</label>
                <input
                  type="text"
                  placeholder="e.g. 392407925731"
                  value={ewayBillNo}
                  onChange={(e) => setEwayBillNo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Select Time</label>
                <select
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                >
                  {timeOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remarks"
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[4px] border border-slate-300 bg-white text-slate-700 text-xs font-bold uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 rounded-[4px] bg-[#2ea043] hover:bg-[#27893a] disabled:opacity-60 text-white text-xs font-bold uppercase cursor-pointer"
            >
              {submitting ? 'SAVING...' : isEdit ? 'SAVE CHANGES' : 'SAVE CHALLAN'}
            </button>
          </div>
        </form>
      </div>

      <DuplicateChallanNoticeModal
        open={Boolean(pendingAction && dupMatch)}
        challanNumber={challanNumber.trim()}
        challanDate={challanDate}
        existingLabel={dupMatch?.partyName || dupMatch?.siteName || '—'}
        entityKind="Party"
        confirmLabel="I want to add this challan"
        submitting={submitting}
        onCancel={() => {
          setPendingAction(false);
          setDupMatch(null);
        }}
        onConfirm={commitSave}
      />
    </>
  );
}

export default function KachaChallanView({
  user,
  parties = [],
  sites = [],
  inventory = [],
  challans = [],
  settings = {},
  onRefreshData,
  onQuickAddSite,
  onQuickAddItem,
  onBack,
}) {
  const storageKey = useMemo(() => buildLocalStorageKey(user), [user]);
  const [subTab, setSubTab] = useState('ISSUE'); // 'ISSUE' | 'RECEIVE'
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [localMode, setLocalMode] = useState(false);

  const [search, setSearch] = useState('');
  const [fy, setFy] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());

  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingLines, setEditingLines] = useState([]);

  const canAdd = hasTaskPermission(user, 'KACHA_CHALLAN_ADD');
  const canEdit = hasTaskPermission(user, 'KACHA_CHALLAN_EDIT');
  const canDelete = hasTaskPermission(user, 'KACHA_CHALLAN_DELETE');
  // Read-only suggestion merge from original challans + kacha challans (never writes back to global tables)
  const { drivers: savedDrivers } = useDriverDirectory([rows, challans]);

  const loadRows = useCallback(async () => {
    try {
      const data = await apiRequest('/api/company/kacha-challans');
      const normalized = Array.isArray(data) ? data.map(upperRow) : [];
      setRows(normalized);
      setLocalMode(false);
      saveLocalKacha(storageKey, normalized);
    } catch (err) {
      if (isMissingEndpointErr(err)) {
        setLocalMode(true);
        setRows(loadLocalKacha(storageKey));
      } else {
        showTopToast('error', err?.message || 'Failed to load kacha challans.');
      }
    } finally {
      setLoading(false);
    }
  }, [storageKey]);

  useEffect(() => {
    let active = true;
    apiRequest('/api/company/kacha-challans')
      .then((data) => {
        if (!active) return;
        const normalized = Array.isArray(data) ? data.map(upperRow) : [];
        setRows(normalized);
        setLocalMode(false);
        saveLocalKacha(storageKey, normalized);
      })
      .catch((err) => {
        if (!active) return;
        if (isMissingEndpointErr(err)) {
          setLocalMode(true);
          setRows(loadLocalKacha(storageKey));
        } else {
          showTopToast('error', err?.message || 'Failed to load kacha challans.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storageKey]);

  const typeRows = useMemo(
    () => rows.filter((r) => String(r.type || 'ISSUE').toUpperCase() === subTab),
    [rows, subTab]
  );

  const fyOptions = useMemo(() => getFinancialYearOptions(typeRows, (r) => r.challanDate), [typeRows]);
  const fyCounts = useMemo(() => countByFinancialYear(typeRows, (r) => r.challanDate), [typeRows]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const byDate = typeRows.filter((r) => matchesFyAndDateRange(r.challanDate, { fy, fromDate, toDate }));
    const groups = groupRowsByChallan(byDate);
    if (!q) return groups;
    return groups.filter(({ lines }) =>
      lines.some((c) =>
        `${c.challanNumber || ''} ${c.partyName || ''} ${c.siteName || ''} ${c.itemName || ''} ${c.vehicleNo || ''} ${c.challanDate || ''} ${c.hsnCode || ''}`
          .toLowerCase()
          .includes(q)
      )
    );
  }, [typeRows, fy, fromDate, toDate, search]);

  const fySections = useMemo(
    () => groupItemsByFinancialYear(filteredGroups, (g) => g.lines[0]?.challanDate),
    [filteredGroups]
  );

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const partyMap = useMemo(() => {
    const m = new Map();
    for (const p of parties || []) {
      const name = String(p.name || p.partyName || '').trim().toLowerCase();
      if (name) m.set(name, p);
    }
    return m;
  }, [parties]);

  const inventoryMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory || []) m.set(i.id, i);
    return m;
  }, [inventory]);

  const exportCtx = useMemo(
    () => ({
      mode: subTab === 'ISSUE' ? 'OUT' : 'IN',
      siteMap,
      partyMap,
      inventoryMap,
      settings,
      user,
    }),
    [subTab, siteMap, partyMap, inventoryMap, settings, user]
  );

  const handleExportExcel = async (data) => {
    try {
      await exportChallanExcel(data, exportCtx);
      showTopToast('success', 'Excel downloaded!');
    } catch (err) {
      showTopToast('error', err?.message || 'Failed to export Excel.');
    }
  };

  const handleExportPdf = (data) => {
    try {
      exportChallanPdf(data, exportCtx);
    } catch (err) {
      showTopToast('error', err?.message || 'Failed to open PDF.');
    }
  };

  const handleSaveCreate = async (payload) => {
    if (localMode) {
      const now = Date.now();
      const created = payload.items.map((it, idx) =>
        upperRow({
          ...payload,
          id: `local-${now}-${idx}`,
          inventoryItemId: it.inventoryItemId,
          itemName: it.itemName,
          quantity: it.quantity,
          excessQuantity: it.excessQuantity ?? 0,
          ratePerDay: it.ratePerDay,
          transportCharge: idx === 0 ? payload.transportCharge : 0,
          advanceOrDeposit: idx === 0 ? payload.advanceOrDeposit : null,
          estimateValue: idx === 0 ? payload.estimateValue : null,
          estimateWeight: idx === 0 ? payload.estimateWeight : null,
          createdAt: new Date().toISOString(),
        })
      );
      const next = [...created, ...rows];
      setRows(next);
      saveLocalKacha(storageKey, next);
      showTopToast('success', `Kacha Challan ${payload.challanNumber} saved!`);
      return;
    }

    const res = await apiRequest('/api/company/kacha-challans/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const created = Array.isArray(res) ? res.map(upperRow) : [];
    const next = [...created, ...rows];
    setRows(next);
    saveLocalKacha(storageKey, next);
    showTopToast('success', `Kacha Challan ${payload.challanNumber} saved!`);
  };

  const handleSaveEdit = async (payload, deletedIds) => {
    if (localMode) {
      const delSet = new Set(deletedIds);
      let next = rows.filter((r) => !delSet.has(r.id));
      const updatedExisting = payload.items.filter((it) => it.id);
      const newOnes = payload.items.filter((it) => !it.id);

      next = next.map((r) => {
        const idx = updatedExisting.findIndex((u) => u.id === r.id);
        if (idx === -1) return r;
        const u = updatedExisting[idx];
        return upperRow({
          ...r,
          ...payload,
          id: r.id,
          inventoryItemId: u.inventoryItemId,
          itemName: u.itemName,
          quantity: u.quantity,
          excessQuantity: u.excessQuantity ?? 0,
          ratePerDay: u.ratePerDay,
          transportCharge: idx === 0 ? payload.transportCharge : 0,
          advanceOrDeposit: idx === 0 ? payload.advanceOrDeposit : null,
          estimateValue: idx === 0 ? payload.estimateValue : null,
          estimateWeight: idx === 0 ? payload.estimateWeight : null,
        });
      });

      const now = Date.now();
      const added = newOnes.map((it, idx) =>
        upperRow({
          ...payload,
          id: `local-${now}-${idx}`,
          inventoryItemId: it.inventoryItemId,
          itemName: it.itemName,
          quantity: it.quantity,
          excessQuantity: it.excessQuantity ?? 0,
          ratePerDay: it.ratePerDay,
          transportCharge: 0,
          advanceOrDeposit: null,
          estimateValue: null,
          estimateWeight: null,
          createdAt: new Date().toISOString(),
        })
      );
      next = [...added, ...next];
      setRows(next);
      saveLocalKacha(storageKey, next);
      showTopToast('success', `Kacha Challan ${payload.challanNumber} updated!`);
      return;
    }

    for (const delId of deletedIds) {
      await apiRequest(`/api/company/kacha-challans/${delId}`, { method: 'DELETE' });
    }
    const existingItems = payload.items.filter((it) => it.id);
    for (let i = 0; i < existingItems.length; i++) {
      const it = existingItems[i];
      await apiRequest(`/api/company/kacha-challans/${it.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          siteId: payload.siteId,
          partyName: payload.partyName,
          siteName: payload.siteName,
          challanNumber: payload.challanNumber,
          challanDate: payload.challanDate,
          itemName: it.itemName,
          quantity: it.quantity,
          excessQuantity: it.excessQuantity ?? 0,
          ratePerDay: it.ratePerDay,
          transportCharge: i === 0 ? payload.transportCharge : 0,
          advanceOrDeposit: i === 0 ? payload.advanceOrDeposit : null,
          estimateValue: i === 0 ? payload.estimateValue : null,
          estimateWeight: i === 0 ? payload.estimateWeight : null,
          hsnCode: payload.hsnCode,
          vehicleNo: payload.vehicleNo,
          transporterName: payload.transporterName,
          driverMobile: payload.driverMobile,
          ewayBillNo: payload.ewayBillNo,
          placeOfSupplyName: payload.placeOfSupplyName,
          placeOfSupplyAddress: payload.placeOfSupplyAddress,
          placeOfSupplyStateCode: payload.placeOfSupplyStateCode,
          placeOfSupplyGstin: payload.placeOfSupplyGstin,
          timeSlot: payload.timeSlot,
          notes: payload.notes,
        }),
      });
    }
    const addedItems = payload.items.filter((it) => !it.id);
    if (addedItems.length > 0) {
      await apiRequest('/api/company/kacha-challans/batch', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          transportCharge: existingItems.length === 0 ? payload.transportCharge : 0,
          estimateValue: existingItems.length === 0 ? payload.estimateValue : null,
          estimateWeight: existingItems.length === 0 ? payload.estimateWeight : null,
          items: addedItems,
        }),
      });
    }
    await loadRows();
    showTopToast('success', `Kacha Challan ${payload.challanNumber} updated!`);
  };

  const handleDeleteGroup = async (lines) => {
    const chNo = lines[0]?.challanNumber;
    if (!await showConfirmPopup(`Delete Kacha Challan ${chNo}? (Does not affect Godown Stock.)`)) return;
    try {
      if (localMode) {
        const ids = new Set(lines.map((l) => l.id));
        const next = rows.filter((r) => !ids.has(r.id));
        setRows(next);
        saveLocalKacha(storageKey, next);
      } else {
        await apiRequest(
          `/api/company/kacha-challans/group?challanNumber=${encodeURIComponent(chNo)}&type=${subTab}`,
          { method: 'DELETE' }
        );
        const ids = new Set(lines.map((l) => l.id));
        setRows((prev) => prev.filter((r) => !ids.has(r.id)));
      }
      showTopToast('success', `Kacha Challan ${chNo} deleted!`);
    } catch (err) {
      showTopToast('error', err?.message || 'Delete failed.');
    }
  };

  const handleDeleteAll = async () => {
    const label = subTab === 'ISSUE' ? 'Issue' : 'Receive';
    if (!await showConfirmPopup(`Delete ALL Kacha ${label} Challans? This cannot be undone.`)) return;
    try {
      if (localMode) {
        const next = rows.filter((r) => String(r.type || 'ISSUE').toUpperCase() !== subTab);
        setRows(next);
        saveLocalKacha(storageKey, next);
      } else {
        await apiRequest(`/api/company/kacha-challans/clear?type=${subTab}`, { method: 'DELETE' });
        setRows((prev) => prev.filter((r) => String(r.type || 'ISSUE').toUpperCase() !== subTab));
      }
      showTopToast('success', `Cleared all Kacha ${label} Challans.`);
    } catch (err) {
      showTopToast('error', err?.message || 'Delete all failed.');
    }
  };

  const issueCount = useMemo(
    () => groupRowsByChallan(rows.filter((r) => String(r.type || 'ISSUE').toUpperCase() === 'ISSUE')).length,
    [rows]
  );
  const receiveCount = useMemo(
    () => groupRowsByChallan(rows.filter((r) => String(r.type || 'ISSUE').toUpperCase() === 'RECEIVE')).length,
    [rows]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-[4px] bg-[#01276B] text-white text-xs font-bold cursor-pointer"
            >
              ← Back
            </button>
          )}
          <div>
            <h1 className="text-[24px] font-bold text-[#223354] flex items-center gap-2">
              <FileSpreadsheet className="text-[#01276B]" size={24} />
              Kacha Challan
            </h1>
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 inline-flex items-center gap-1 mt-0.5">
              <ShieldAlert size={13} />
              Isolated tab only — NOT added to Godown Stock, Master Sheet, Running Material, or Party Balance Sheet
              {localMode && ' (saved in browser until backend jar is updated)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search kacha challan, party, item..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-56"
            />
          </div>

          <button
            type="button"
            disabled={filteredGroups.length === 0}
            onClick={() => handleExportExcel(filteredGroups.map((g) => g.lines))}
            title="Download All (Excel)"
            className="w-9 h-9 rounded-full bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            disabled={filteredGroups.length === 0}
            onClick={() => handleExportPdf(filteredGroups.map((g) => g.lines))}
            title="Download All (PDF)"
            className="w-9 h-9 rounded-full bg-[#01276B] hover:bg-[#021e54] disabled:opacity-40 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>

          {canDelete && filteredGroups.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteAll}
              className="h-[38px] px-3.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} /> Delete All
            </button>
          )}

          {canAdd && (
            <button
              type="button"
              onClick={() => {
                setEditingLines([]);
                setModalMode('create');
              }}
              className="h-[38px] px-4 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} /> Add Kacha {subTab === 'ISSUE' ? 'Issue' : 'Receive'}
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs: Issue & Receive inside Kacha Challan */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('ISSUE')}
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer transition ${
            subTab === 'ISSUE'
              ? 'bg-[#01276B] text-white shadow'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Truck size={15} />
          Issue Challan (Kacha)
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20">{issueCount}</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('RECEIVE')}
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer transition ${
            subTab === 'RECEIVE'
              ? 'bg-[#01276B] text-white shadow'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <PackagePlus size={15} />
          Receive Challan (Kacha)
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20">{receiveCount}</span>
        </button>
      </div>

      <FinancialYearDateBar
        fy={fy}
        fromDate={fromDate}
        toDate={toDate}
        fyOptions={fyOptions}
        counts={fyCounts}
        onSelectFy={(nextFy, from, to) => {
          setFy(nextFy);
          setFromDate(from);
          setToDate(to);
        }}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onReset={() => {
          setFy('ALL');
          setFromDate('');
          setToDate('');
        }}
      />

      {/* Register Table */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#01276B] text-white text-[12px] font-bold uppercase">
                <th className="px-2 py-2 w-8"></th>
                <th className="px-4 py-2">Challan No</th>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Party / Site</th>
                <th className="px-4 py-2">HSN</th>
                <th className="px-4 py-2 text-right">Items / Qty</th>
                <th className="px-4 py-2 text-right">Kata Wt / Est. Value</th>
                <th className="px-4 py-2">Vehicle / E-Way</th>
                <th className="px-4 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    Loading kacha challans...
                  </td>
                </tr>
              ) : fySections.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                    No Kacha {subTab === 'ISSUE' ? 'Issue' : 'Receive'} Challans found. Click{' '}
                    <strong>Add Kacha {subTab === 'ISSUE' ? 'Issue' : 'Receive'}</strong> to create one.
                  </td>
                </tr>
              ) : (
                fySections.map((sec) => (
                  <React.Fragment key={sec.fy}>
                    <tr className="bg-blue-50 border-t border-b border-blue-200">
                      <td colSpan={9} className="px-4 py-1.5 text-[11px] font-bold text-[#01276B] uppercase">
                        {sec.label} ({sec.items.length} challan{sec.items.length === 1 ? '' : 's'})
                      </td>
                    </tr>
                    {sec.items.map(({ key, lines }) => {
                      const first = lines[0];
                      const isOpen = expanded.has(key);
                      const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);
                      const estWt = lines.find((x) => Number(x.estimateWeight || 0) > 0)?.estimateWeight;
                      const estVal = lines.find((x) => Number(x.estimateValue || 0) > 0)?.estimateValue;
                      return (
                        <React.Fragment key={key}>
                          <tr className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                            <td className="px-2 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpanded((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(key)) next.delete(key);
                                    else next.add(key);
                                    return next;
                                  })
                                }
                                className="p-1 text-slate-600 hover:bg-slate-200 rounded cursor-pointer"
                              >
                                {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                              </button>
                            </td>
                            <td className="px-4 py-2.5 font-mono font-bold text-[#01276B]">
                              {first.challanNumber}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap">{first.challanDate}</td>
                            <td className="px-4 py-2.5">
                              <div className="font-bold text-slate-800">{first.partyName || '—'}</div>
                              {first.siteName && first.siteName !== first.partyName && (
                                <div className="text-[11px] text-slate-500">{first.siteName}</div>
                              )}
                            </td>
                            <td className="px-4 py-2.5 font-mono">{first.hsnCode || DEFAULT_HSN}</td>
                            <td className="px-4 py-2.5 text-right font-semibold">
                              {lines.length} item{lines.length === 1 ? '' : 's'} / {totalQty} pcs
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {estWt ? `${Number(estWt).toLocaleString('en-IN')} kg` : '—'}
                              {estVal ? (
                                <div className="text-[11px] text-blue-700 font-semibold">
                                  ₹{Number(estVal).toLocaleString('en-IN')}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-4 py-2.5 text-[11px]">
                              <div>{first.vehicleNo || '—'}</div>
                              {first.ewayBillNo && (
                                <div className="text-slate-500 font-mono">EWB: {first.ewayBillNo}</div>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  title="Download Excel"
                                  onClick={() => handleExportExcel(lines)}
                                  className="px-2 py-1 rounded bg-[#15803d] hover:bg-[#166534] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  xl
                                </button>
                                <button
                                  type="button"
                                  title="Download PDF"
                                  onClick={() => handleExportPdf(lines)}
                                  className="px-2 py-1 rounded bg-[#01276B] hover:bg-[#021e54] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  PDF
                                </button>
                                {canEdit && (
                                  <button
                                    type="button"
                                    title="Edit"
                                    onClick={() => {
                                      setEditingLines(lines);
                                      setModalMode('edit');
                                    }}
                                    className="p-1.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    title="Delete"
                                    onClick={() => handleDeleteGroup(lines)}
                                    className="p-1.5 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <td colSpan={9} className="px-8 py-2.5">
                                <div className="text-[11px] font-bold text-[#01276B] mb-1.5 uppercase">
                                  Items under {first.challanNumber} ({first.partyName})
                                </div>
                                <table className="w-full max-w-2xl text-xs bg-white border border-slate-200 rounded">
                                  <thead className="bg-slate-100 text-slate-700">
                                    <tr>
                                      <th className="px-3 py-1 text-left">#</th>
                                      <th className="px-3 py-1 text-left">Item</th>
                                      <th className="px-3 py-1 text-right">Qty</th>
                                      {subTab === 'RECEIVE' && <th className="px-3 py-1 text-right">Excess Qty</th>}
                                      <th className="px-3 py-1 text-right">Rate/Day</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {lines.map((l, idx) => (
                                      <tr key={l.id || idx} className="border-t border-slate-100">
                                        <td className="px-3 py-1">{idx + 1}</td>
                                        <td className="px-3 py-1 font-semibold">{l.itemName}</td>
                                        <td className="px-3 py-1 text-right font-bold">{l.quantity}</td>
                                        {subTab === 'RECEIVE' && (
                                          <td className="px-3 py-1 text-right">{l.excessQuantity ?? 0}</td>
                                        )}
                                        <td className="px-3 py-1 text-right">₹{Number(l.ratePerDay || 0).toFixed(2)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <KachaChallanModal
          mode={modalMode}
          type={subTab}
          initialLines={modalMode === 'edit' ? editingLines : []}
          allRows={rows}
          parties={parties}
          sites={sites}
          inventory={inventory}
          settings={settings}
          savedDrivers={savedDrivers}
          onRefreshData={onRefreshData}
          onQuickAddSite={onQuickAddSite}
          onQuickAddItem={onQuickAddItem}
          onClose={() => {
            setModalMode(null);
            setEditingLines([]);
          }}
          onSaveCreate={handleSaveCreate}
          onSaveEdit={handleSaveEdit}
        />
      )}
    </div>
  );
}
