// Indian Financial Year helper: 1 April (start) to 31 March (end)

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toIsoDateOnly(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function getFinancialYearForDate(rawDate) {
  const iso = toIsoDateOnly(rawDate);
  if (!iso) return '';
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month)) return '';
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function getFinancialYearForMonth(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}/.test(String(monthStr))) return '';
  return getFinancialYearForDate(`${String(monthStr).slice(0, 7)}-01`);
}

export function getCurrentFinancialYear(today = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const iso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  return getFinancialYearForDate(iso);
}

export function getFinancialYearRange(fy) {
  if (!fy || fy === 'ALL') {
    return {
      fy: 'ALL',
      from: '',
      to: '',
      label: 'All Years',
      shortLabel: 'All',
      displayRange: 'All Dates',
    };
  }
  const m = String(fy).match(/^(\d{4})-(\d{2})$/);
  if (!m) {
    return {
      fy: String(fy),
      from: '',
      to: '',
      label: `FY ${fy}`,
      shortLabel: String(fy),
      displayRange: '',
    };
  }
  const startYear = Number(m[1]);
  const endYear = startYear + 1;
  return {
    fy: `${startYear}-${String(endYear % 100).padStart(2, '0')}`,
    from: `${startYear}-04-01`,
    to: `${endYear}-03-31`,
    label: `FY ${startYear}-${String(endYear % 100).padStart(2, '0')}`,
    shortLabel: `${startYear}-${String(endYear % 100).padStart(2, '0')}`,
    displayRange: `01 Apr ${startYear} – 31 Mar ${endYear}`,
  };
}

export function formatShortDMY(iso) {
  const clean = toIsoDateOnly(iso);
  if (!clean) return '—';
  const y = Number(clean.slice(0, 4));
  const m = Number(clean.slice(5, 7));
  const d = Number(clean.slice(8, 10));
  if (!y || !m || !d) return clean;
  return `${String(d).padStart(2, '0')} ${MONTH_SHORT[m - 1] || ''} ${y}`;
}

export function getFyLabelForDate(rawDate) {
  const fy = getFinancialYearForDate(rawDate);
  return fy ? `FY ${fy}` : '';
}

export function getFinancialYearOptions(records = [], getDate = (r) => r?.challanDate) {
  const set = new Set();
  const currentFy = getCurrentFinancialYear();
  const curStart = Number(currentFy.slice(0, 4));
  // Always provide previous, current, and next FY for planning convenience
  set.add(`${curStart + 1}-${String((curStart + 2) % 100).padStart(2, '0')}`);
  set.add(currentFy);
  set.add(`${curStart - 1}-${String(curStart % 100).padStart(2, '0')}`);

  for (const r of records || []) {
    const fy = getFinancialYearForDate(getDate(r));
    if (fy) set.add(fy);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function countByFinancialYear(records = [], getDate = (r) => r?.challanDate) {
  const counts = { ALL: 0 };
  for (const r of records || []) {
    counts.ALL += 1;
    const fy = getFinancialYearForDate(getDate(r));
    if (fy) counts[fy] = (counts[fy] || 0) + 1;
  }
  return counts;
}

export function matchesFyAndDateRange(rawDate, { fy = 'ALL', fromDate = '', toDate = '' } = {}) {
  const iso = toIsoDateOnly(rawDate);
  if (fy && fy !== 'ALL') {
    const bounds = getFinancialYearRange(fy);
    if (!iso) return false;
    if (bounds.from && iso < bounds.from) return false;
    if (bounds.to && iso > bounds.to) return false;
  }
  if (fromDate) {
    if (!iso || iso < fromDate) return false;
  }
  if (toDate) {
    if (!iso || iso > toDate) return false;
  }
  return true;
}

export function groupItemsByFinancialYear(items = [], getDate = (item) => item?.challanDate) {
  const buckets = new Map();
  for (const item of items || []) {
    const fy = getFinancialYearForDate(getDate(item)) || 'UNDATED';
    if (!buckets.has(fy)) buckets.set(fy, []);
    buckets.get(fy).push(item);
  }
  const keys = Array.from(buckets.keys()).sort((a, b) => {
    if (a === 'UNDATED') return 1;
    if (b === 'UNDATED') return -1;
    return b.localeCompare(a);
  });
  return keys.map((fy) => {
    if (fy === 'UNDATED') {
      return {
        fy,
        label: 'Undated',
        displayRange: 'No Date Recorded',
        items: buckets.get(fy),
      };
    }
    const info = getFinancialYearRange(fy);
    return {
      fy,
      label: info.label,
      displayRange: info.displayRange,
      items: buckets.get(fy),
    };
  });
}

export function formatActivePeriodSubtitle({ fy = 'ALL', fromDate = '', toDate = '' } = {}) {
  if (fromDate || toDate) {
    const fyTag = fy && fy !== 'ALL' ? `FY ${fy} • ` : '';
    const fromTxt = fromDate ? formatShortDMY(fromDate) : 'Start';
    const toTxt = toDate ? formatShortDMY(toDate) : 'Latest';
    return `${fyTag}${fromTxt} to ${toTxt}`;
  }
  if (fy && fy !== 'ALL') {
    const info = getFinancialYearRange(fy);
    return `${info.label} (${info.displayRange})`;
  }
  return 'All Financial Years (1 Apr – 31 Mar)';
}
