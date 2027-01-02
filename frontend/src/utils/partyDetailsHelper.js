/**
 * Shared helpers for Party Work Orders, Agreement, Security Amount, Security Cheque,
 * and Work Order / Cheque Expiry Alerts.
 */

export function parsePartyWorkOrders(party) {
  if (!party) return [];
  let raw = party.workOrdersJson;
  if (!raw && Array.isArray(party.workOrders)) {
    raw = party.workOrders;
  }
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      arr = [];
    }
  }
  return arr
    .filter((w) => w && typeof w === 'object')
    .map((w) => ({
      woNo: String(w.woNo || '').trim(),
      startDate: String(w.startDate || '').trim(),
      expiryDate: String(w.expiryDate || '').trim(),
      tons: Number.isFinite(Number(w.tons)) && Number(w.tons) > 0 ? Number(w.tons) : 0,
    }))
    .filter((w) => w.woNo || w.startDate || w.expiryDate || w.tons > 0);
}

export function getTotalWorkOrderTons(party) {
  const list = parsePartyWorkOrders(party);
  if (list.length > 0) {
    const sum = list.reduce((acc, w) => acc + (Number.isFinite(w.tons) ? w.tons : 0), 0);
    return Math.round(sum * 1000) / 1000;
  }
  const fallback = Number(party?.totalWorkOrderTons || 0);
  return Number.isFinite(fallback) && fallback > 0 ? Math.round(fallback * 1000) / 1000 : 0;
}

export function formatTons(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num === 0) return '0';
  return Number.isInteger(num) ? String(num) : String(Math.round(num * 1000) / 1000);
}

export function formatInrAmount(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatIsoDateDisplay(iso) {
  const s = String(iso || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return s || '—';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function getDaysUntilIsoDate(iso) {
  const s = String(iso || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function describeExpiryDays(daysDiff) {
  if (daysDiff == null) return '';
  if (daysDiff < 0) {
    const abs = Math.abs(daysDiff);
    return `Expired ${abs} day${abs === 1 ? '' : 's'} ago`;
  }
  if (daysDiff === 0) return 'Expires today';
  return `Expires in ${daysDiff} day${daysDiff === 1 ? '' : 's'}`;
}

export function normalizeYesNoFlag(val) {
  const up = String(val || '').trim().toUpperCase();
  return up === 'YES' || up === 'TRUE' || up === 'Y' || up === '1' ? 'YES' : 'NO';
}

export function normalizeChequeBlankStatus(val, securityChequeVal) {
  const hasCheque = securityChequeVal === undefined ? true : normalizeYesNoFlag(securityChequeVal) === 'YES';
  if (!hasCheque) return 'NOT_GIVEN';
  const up = String(val || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (up === 'NOT_GIVEN' || up === 'NONE' || up === 'NA' || up === 'N/A' || up === 'NO_CHEQUE') {
    return 'NOT_GIVEN';
  }
  if (up === 'YES' || up === 'TRUE' || up === 'Y' || up === '1' || up === 'BLANK') {
    return 'YES';
  }
  return 'NO';
}

export function formatChequeBlankLabel(val, securityChequeVal) {
  const st = normalizeChequeBlankStatus(val, securityChequeVal);
  if (st === 'YES') return 'Blank';
  if (st === 'NOT_GIVEN') return 'No';
  return 'Filled';
}

/**
 * Collects all expired and expiring-soon (within soonDays) Work Orders and Security Cheques across parties.
 * Sorted with most overdue (expired longest) first, then soonest expiring.
 */
export function buildPartyExpiryAlerts(parties = [], soonDays = 30) {
  const alerts = [];
  (parties || []).forEach((party) => {
    if (!party) return;
    const workOrders = parsePartyWorkOrders(party);
    workOrders.forEach((wo, idx) => {
      if (!wo.expiryDate) return;
      const daysDiff = getDaysUntilIsoDate(wo.expiryDate);
      if (daysDiff == null || daysDiff > soonDays) return;
      alerts.push({
        id: `wo-${party.id}-${idx}-${wo.expiryDate}`,
        kind: 'WORK_ORDER',
        severity: daysDiff <= 0 ? 'EXPIRED' : 'EXPIRING_SOON',
        partyId: party.id,
        partyName: party.name || 'Unnamed Party',
        party,
        label: wo.woNo ? `Work Order #${idx + 1} (${wo.woNo})` : `Work Order #${idx + 1}`,
        startDate: wo.startDate,
        expiryDate: wo.expiryDate,
        tons: wo.tons,
        daysDiff,
        statusText: describeExpiryDays(daysDiff),
      });
    });

    const hasCheque = normalizeYesNoFlag(party.securityCheque) === 'YES';
    const blankStatus = normalizeChequeBlankStatus(party.securityChequeBlank, party.securityCheque);
    const chequeExp = String(party.securityChequeExpiryDate || '').trim();
    if (hasCheque && blankStatus !== 'NOT_GIVEN' && chequeExp) {
      const daysDiff = getDaysUntilIsoDate(chequeExp);
      if (daysDiff != null && daysDiff <= soonDays) {
        const isBlank = blankStatus === 'YES';
        alerts.push({
          id: `chq-${party.id}-${chequeExp}`,
          kind: 'SECURITY_CHEQUE',
          severity: daysDiff <= 0 ? 'EXPIRED' : 'EXPIRING_SOON',
          partyId: party.id,
          partyName: party.name || 'Unnamed Party',
          party,
          label: isBlank ? 'Security Cheque (Blank)' : 'Security Cheque (Filled)',
          startDate: '',
          expiryDate: chequeExp,
          tons: 0,
          daysDiff,
          statusText: describeExpiryDays(daysDiff),
        });
      }
    }
  });

  return alerts.sort((a, b) => a.daysDiff - b.daysDiff);
}
