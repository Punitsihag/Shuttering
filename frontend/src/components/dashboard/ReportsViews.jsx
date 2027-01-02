import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit2,
  Mail,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { formatLookupAddress } from '../../utils/gstinHelper';
import { compareChallanNumberDesc } from '../../utils/challanExport';
import GstinLookupInput from './GstinLookupInput';
import DuplicateChallanNoticeModal, { isDuplicateChallanEntry } from './DuplicateChallanNoticeModal';
import SearchableItemSelect from './SearchableItemSelect';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { useDriverDirectory } from '../../utils/driverDirectory';
import FinancialYearDateBar from './FinancialYearDateBar';
import { showConfirmPopup, showDataPopup, showTopToast } from './TopToast';
import {
  countByFinancialYear,
  getFinancialYearForDate,
  getFinancialYearOptions,
  getFinancialYearRange,
  getFyLabelForDate,
  matchesFyAndDateRange,
} from '../../utils/financialYear';

const DATE_PRESETS = [
  'This Month', 'Previous Month', 'Last 1 Month', 'Last 3 Months',
  'Last 6 Months', 'Last 1 Year', 'FY 2026-27', 'FY 2025-26', 'Custom',
];

function localIsoDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function sixMonthsAgoStart() {
  const d = new Date();
  d.setMonth(d.getMonth() - 6);
  d.setDate(1);
  return localIsoDate(d);
}

function formatDMY(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB');
}

function computeDateRange(preset, customFrom, customTo) {
  const today = new Date();
  const end = localIsoDate(today);
  if (preset === 'This Month') return { from: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: end };
  if (preset === 'Previous Month') {
    return {
      from: localIsoDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      to: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  if (preset === 'Last 1 Month') { const d = new Date(today); d.setMonth(d.getMonth() - 1); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 3 Months') { const d = new Date(today); d.setMonth(d.getMonth() - 3); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 6 Months') { const d = new Date(today); d.setMonth(d.getMonth() - 6); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 1 Year') { const d = new Date(today); d.setFullYear(d.getFullYear() - 1); return { from: localIsoDate(d), to: end }; }
  if (preset === 'FY 2026-27') return { from: '2026-04-01', to: '2027-03-31' };
  if (preset === 'FY 2025-26') return { from: '2025-04-01', to: '2026-03-31' };
  return { from: customFrom || end, to: customTo || end };
}

import { exportBrandedExcel, exportBrandedPdf } from '../../utils/exportUtils';
import { exportChallanExcel, exportChallanPdf } from '../../utils/challanExport';

function exportCsv(filename, headers, rows) {
  return exportBrandedExcel(filename, headers, rows);
}

function exportPrintPdf(title, headers, rows) {
  return exportBrandedPdf(title, headers, rows);
}

function BlueBackButton({ onClick }) {
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={onClick}
      className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
    >
      <ArrowLeft size={18} />
    </button>
  );
}

function siteGstLabel(site) {
  if (!site) return 'Non GST';
  if (site.gstMode === 'SGST_CGST') return 'SGST + CGST';
  if (site.gstMode === 'IGST') return 'IGST';
  return 'Non GST';
}

function isSiteGst(site) {
  return Boolean(site && site.gstMode && site.gstMode !== 'NO_GST');
}

/* ============================================================================
 * 1. DAILY REGISTER (Alt+D — /slips/by-date/DATE)
 * ==========================================================================*/
export function DailyRegisterReportView({
  date,
  onDateChange,
  challans,
  payments,
  sites,
  inventory = [],
  onBack,
  onOpenIssue,
  onOpenReceive,
  onOpenPayment,
}) {
  const [tab, setTab] = useState('ALL'); // ALL | OUT | IN | BALANCE | PAYMENT
  const [search, setSearch] = useState('');
  const [expandedRows, setExpandedRows] = useState(() => new Set());

  const toggleRow = (id) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const invMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory || []) m.set(i.id, i);
    return m;
  }, [inventory]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = [];

    const chlGroups = new Map();
    for (const c of challans || []) {
      if (c.challanDate !== date) continue;
      const isOut = c.type === 'ISSUE' || c.type === 'TRANSFER_OUT' || c.type === 'LOST';
      const isIn = c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_IN';
      if (tab === 'OUT' && !isOut) continue;
      if (tab === 'IN' && !isIn) continue;
      if (tab === 'PAYMENT' || tab === 'BALANCE') continue;
      const key = `${c.challanNumber || c.id}::${c.siteId || ''}::${c.type || ''}`;
      if (!chlGroups.has(key)) {
        chlGroups.set(key, {
          id: `chl-${key}`,
          kind: c.type,
          refNo: c.challanNumber || '',
          party: c.partyName || '',
          site: c.siteName || '',
          qty: 0,
          totalWt: 0,
          amount: 0,
          items: [],
          note: c.notes || c.timeSlot || '',
        });
      }
      const g = chlGroups.get(key);
      const qty = Number(c.quantity || 0);
      const wtPerPc = Number(invMap.get(c.inventoryItemId)?.unitWeightKg || 0);
      const lineWt = Math.round(qty * wtPerPc * 100) / 100;
      g.qty += qty;
      g.totalWt = Math.round((g.totalWt + lineWt) * 100) / 100;
      g.amount += Number(c.damagedCharge || 0);
      g.items.push({ id: c.id, itemName: c.itemName, qty, wtPerPc, lineWt });
    }
    const sortedChl = Array.from(chlGroups.values()).sort((a, b) =>
      compareChallanNumberDesc(a.refNo, b.refNo)
    );
    for (const g of sortedChl) {
      g.item = g.items.map((it) => `${it.itemName} (${it.qty} pcs)`).join(', ');
      out.push(g);
    }

    for (const p of payments || []) {
      if (p.paymentDate !== date) continue;
      if (tab !== 'ALL' && tab !== 'PAYMENT') continue;
      out.push({
        id: `pay-${p.id}`,
        kind: p.paymentType || 'PAYMENT',
        refNo: p.receiptNumber || '',
        party: p.partyName || '',
        site: p.siteName || '',
        item: `${p.paymentMode}${p.referenceNo ? ` (${p.referenceNo})` : ''}`,
        qty: '-',
        amount: Number(p.amount || 0) + Number(p.tdsAmount || 0),
        note: p.notes || '',
      });
    }

    if (tab === 'BALANCE') {
      for (const s of sites || []) {
        if ((s.pendingQty || 0) > 0) {
          out.push({
            id: `bal-${s.id}`,
            kind: 'BALANCE',
            refNo: `(${s.siteNumber || s.id})`,
            party: s.partyName || '',
            site: s.siteName || '',
            item: 'Pending Material',
            qty: s.pendingQty,
            amount: s.balanceDue,
            note: `${s.pendingWeightKg || 0} kg`,
          });
        }
      }
    }

    if (!q) return out;
    return out.filter(
      (r) =>
        String(r.refNo || '').toLowerCase().includes(q) ||
        String(r.party || '').toLowerCase().includes(q) ||
        String(r.site || '').toLowerCase().includes(q) ||
        String(r.item || '').toLowerCase().includes(q)
    );
  }, [challans, payments, sites, invMap, date, tab, search]);

  const hasAnyBalance = (sites || []).some((s) => (s.pendingQty || 0) > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Daily Register</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            placeholder="Search (Ctrl+F)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#2c4762]"
          />
          <input
            type="date"
            aria-label="Daily Register Date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          />
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        {/* Dark Navy Tabs with Orange Active Underline */}
        <div className="bg-[#2c4762] flex items-center overflow-x-auto">
          {['ALL', 'OUT', 'IN', 'BALANCE', 'PAYMENT'].map((t) => {
            const disabled = t === 'BALANCE' && !hasAnyBalance;
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                disabled={disabled}
                onClick={() => setTab(t)}
                className={`px-6 py-3 text-xs font-bold tracking-wide border-b-2 transition ${
                  active
                    ? 'text-white border-[#ff9800] opacity-100 cursor-pointer'
                    : disabled
                    ? 'text-white/35 border-transparent cursor-not-allowed'
                    : 'text-white/75 hover:text-white border-transparent cursor-pointer'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-4">
            {tab === 'IN' ? (
              <>
                <p className="text-sm text-slate-600">
                  {onOpenReceive ? 'You have not received any item in this account yet. Click this button to receive items.' : 'No receiving entries found for this date.'}
                </p>
                {onOpenReceive && (
                  <button
                    type="button"
                    onClick={onOpenReceive}
                    className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                  >
                    RECEIVE ITEMS
                  </button>
                )}
              </>
            ) : tab === 'PAYMENT' ? (
              <>
                <p className="text-sm text-slate-600">
                  {onOpenPayment ? 'No payment entry has been found in this account. Click this button to add payment entry.' : 'No payment entries found for this date.'}
                </p>
                {onOpenPayment && (
                  <button
                    type="button"
                    onClick={onOpenPayment}
                    className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                  >
                    RECEIVE PAYMENT
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">
                  {onOpenIssue ? 'You have not issued any item in this account yet. Click this button to issue items.' : 'No issue entries found for this date.'}
                </p>
                {onOpenIssue && (
                  <button
                    type="button"
                    onClick={onOpenIssue}
                    className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                  >
                    + ISSUE ITEMS
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#f9f9f9] text-[#1565c0] text-xs font-bold border-b border-slate-200">
                <tr>
                  <th className="px-2 py-3 w-8"></th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Ref No</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Site</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[#223354]">
                {rows.map((r) => {
                  const hasItems = Array.isArray(r.items) && r.items.length > 0;
                  const isOpen = hasItems && expandedRows.has(r.id);
                  return (
                    <React.Fragment key={r.id}>
                      <tr
                        onClick={() => hasItems && toggleRow(r.id)}
                        className={`align-middle transition-colors ${hasItems ? 'hover:bg-blue-50/50 cursor-pointer' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-2 py-2.5 text-[#0d2c54]">
                          {hasItems && (
                            <button
                              type="button"
                              aria-label={isOpen ? 'Collapse items' : 'Expand items'}
                              className="p-0.5 rounded hover:bg-slate-200/70 cursor-pointer"
                            >
                              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-xs text-[#1976d2] whitespace-nowrap">{r.kind}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-xs whitespace-nowrap">{r.refNo}</td>
                        <td className="px-4 py-2.5 font-semibold">{r.party}</td>
                        <td className="px-4 py-2.5">{r.site}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {hasItems ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0d2c54]">
                              {r.items.length} {r.items.length === 1 ? 'item' : 'items'} — click chevron
                            </span>
                          ) : (
                            r.item
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="font-bold">{r.qty}</div>
                          {Number(r.totalWt || 0) > 0 && (
                            <div className="text-[11px] text-slate-500">{Number(r.totalWt).toLocaleString('en-IN')} kg</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold whitespace-nowrap">
                          {Number(r.amount) > 0 ? `₹${Number(r.amount).toLocaleString('en-IN')}` : '—'}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={8} className="px-4 py-2">
                            <div className="ml-6 pl-3 border-l-2 border-[#1976d2]/40 overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                    <th className="py-1 pr-2 text-left w-7">#</th>
                                    <th className="py-1 pr-2 text-left">Item Name</th>
                                    <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                    <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                    <th className="py-1 pl-2 text-right">Total Wt (KG)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {r.items.map((it, idx) => (
                                    <tr key={it.id}>
                                      <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                      <td className="py-1 pr-2 font-semibold text-[#0d2c54]">{it.itemName}</td>
                                      <td className="py-1 px-2 text-right font-bold tabular-nums">{it.qty}</td>
                                      <td className="py-1 px-2 text-right text-slate-600 tabular-nums">{it.wtPerPc > 0 ? it.wtPerPc.toFixed(2) : '—'}</td>
                                      <td className="py-1 pl-2 text-right text-slate-700 tabular-nums">{it.lineWt > 0 ? it.lineWt.toLocaleString('en-IN') : '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2 & 3. DELIVERY / RECEIVING CHALLAN REGISTERS (/more/all-challans/OUT|IN)
 * ==========================================================================*/
function suggestNextPartyChallanNo(targetType, allChallans = [], settings = null) {
  const isRec = String(targetType || '').toUpperCase() === 'RECEIVE';
  const raw = String(isRec ? (settings?.receivingPrefix || '') : (settings?.challanPrefix || '')).trim();
  const prefix = isRec
    ? (!raw || raw.toUpperCase() === 'RC' ? 'RH-' : raw)
    : (!raw || raw.toUpperCase() === 'DC' ? 'IH-' : raw);
  const existing = new Set((allChallans || []).map((c) => String(c?.challanNumber || '').trim()).filter(Boolean));
  let seq = 1;
  while (seq < 100000) {
    const cand = `${prefix}${String(seq).padStart(3, '0')}`;
    if (!existing.has(cand)) return cand;
    seq += 1;
  }
  return `${prefix}001`;
}

function TransferChallanModal({ lines, allChallans = [], settings = null, onClose, onConfirmTransfer }) {
  const first = lines[0] || {};
  const srcType = String(first.type || '').toUpperCase();
  const tgtType = srcType === 'ISSUE' ? 'RECEIVE' : 'ISSUE';
  const srcLabel = srcType === 'ISSUE' ? 'Issue Challan (IH)' : 'Receive Challan (RH)';
  const tgtLabel = tgtType === 'RECEIVE' ? 'Receive Challan (RH)' : 'Issue Challan (IH)';
  const totalQty = lines.reduce((s, ln) => s + Number(ln.quantity || 0), 0);

  const [newChallanNumber, setNewChallanNumber] = useState(() =>
    suggestNextPartyChallanNo(tgtType, allChallans, settings)
  );
  const [transferring, setTransferring] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (transferring) return;
    const cleanNo = newChallanNumber.trim();
    if (!cleanNo) {
      showTopToast('warning', 'Please enter the new Challan Number.');
      return;
    }
    setTransferring(true);
    try {
      const ok = await onConfirmTransfer({
        sourceChallanNumber: first.challanNumber,
        siteId: first.siteId,
        sourceType: srcType,
        targetType: tgtType,
        newChallanNumber: cleanNo,
      });
      if (ok !== false) onClose();
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-[#0b2c59] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ArrowLeftRight size={17} />
            Transfer Full Challan ({srcType} &rarr; {tgtType})
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-600">Current Challan:</span>
              <span className="font-mono font-extrabold text-[#0b2c59]">{first.challanNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-600">Party:</span>
              <span className="font-bold text-slate-900">{first.partyName || first.siteName || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-600">Items / Qty:</span>
              <span className="font-bold text-slate-900">{lines.length} item(s) &bull; {totalQty} PCS</span>
            </div>
            <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold text-[10px]">{srcLabel}</span>
              <ArrowLeftRight size={14} className="text-[#1261d4]" />
              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${tgtType === 'RECEIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {tgtLabel}
              </span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#0b2c59] mb-1">
              New {tgtLabel} No. *
            </label>
            <input
              type="text"
              required
              value={newChallanNumber}
              onChange={(e) => setNewChallanNumber(e.target.value)}
              placeholder={tgtType === 'RECEIVE' ? 'RH-001' : 'IH-001'}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-sm text-[#0b2c59] focus:outline-none focus:border-[#1261d4]"
            />
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-900 leading-relaxed">
            This full challan (all <strong>{lines.length} item line(s)</strong>) will be <strong>removed from {srcLabel}</strong> and <strong>added to {tgtLabel}</strong>. Godown Stock, Running Material &amp; Master Sheet will update automatically.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={transferring}
              onClick={onClose}
              className="px-4 py-2 rounded border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={transferring}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-[#1261d4] hover:bg-[#0e4ead] text-white text-xs font-bold uppercase cursor-pointer disabled:opacity-60"
            >
              <ArrowLeftRight size={14} />
              {transferring ? 'TRANSFERRING...' : `TRANSFER TO ${tgtType}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditChallanModal({ lines, allChallans = [], inventory = [], onClose, onSaveLine, onAddLines, onDeleteLine, onRequestTransfer }) {
  const first = lines[0] || {};
  const isIssue = String(first.type || '').toUpperCase() === 'ISSUE';
  const isReceive = String(first.type || '').toUpperCase() === 'RECEIVE';
  const canTransferType = onRequestTransfer && (isIssue || isReceive);
  const lineIds = useMemo(() => new Set(lines.map((l) => l.id)), [lines]);
  const firstEstVal = lines.find((x) => x.estimateValue != null && Number(x.estimateValue) > 0)?.estimateValue ?? '';
  const firstEstWt = lines.find((x) => x.estimateWeight != null && Number(x.estimateWeight) > 0)?.estimateWeight ?? '';
  const firstTransport = lines.find((x) => Number(x.transportCharge || 0) > 0)?.transportCharge ?? (first.transportCharge ?? '');
  const [header, setHeader] = useState({
    challanNumber: first.challanNumber || '',
    challanDate: first.challanDate || '',
    hsnCode: '730890',
    transportCharge: firstTransport,
    estimateValue: firstEstVal,
    estimateWeight: firstEstWt,
    vehicleNo: first.vehicleNo || '',
    transporterName: first.transporterName || '',
    driverMobile: first.driverMobile || '',
    ewayBillNo: first.ewayBillNo || '',
    placeOfSupplyName: first.placeOfSupplyName || '',
    placeOfSupplyAddress: first.placeOfSupplyAddress || '',
    placeOfSupplyStateCode: first.placeOfSupplyStateCode || '',
    placeOfSupplyGstin: first.placeOfSupplyGstin || '',
    notes: first.notes || '',
  });
  const [itemRows, setItemRows] = useState(() =>
    lines.map((l) => ({
      id: l.id,
      inventoryItemId: l.inventoryItemId,
      itemName: l.itemName,
      quantity: l.quantity,
      ratePerDay: l.ratePerDay ?? 0,
      transportCharge: l.transportCharge ?? 0,
      isNew: false,
    }))
  );
  const [draftItemId, setDraftItemId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftRate, setDraftRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [dupMatch, setDupMatch] = useState(null);
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory([allChallans]);

  const handleAddNewLine = () => {
    const inv = (inventory || []).find((i) => String(i.id) === String(draftItemId));
    if (!inv || Number(draftQty) <= 0) return;
    setItemRows((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}-${Math.random()}`,
        inventoryItemId: inv.id,
        itemName: inv.itemName,
        quantity: Number(draftQty),
        ratePerDay: Number(draftRate || 0),
        transportCharge: 0,
        isNew: true,
      },
    ]);
    setDraftItemId('');
    setDraftQty('');
    setDraftRate('');
  };

  const checkDuplicate = () => {
    if (saving) return null;
    return isDuplicateChallanEntry(allChallans, header.challanNumber, header.challanDate, {
      excludeIds: lineIds,
      matchType: first.type,
    });
  };

  const performSave = async () => {
    let allRows = [...itemRows];
    if (draftItemId && Number(draftQty) > 0) {
      const inv = (inventory || []).find((i) => String(i.id) === String(draftItemId));
      if (inv) {
        allRows.push({
          id: `new-${Date.now()}-${Math.random()}`,
          inventoryItemId: inv.id,
          itemName: inv.itemName,
          quantity: Number(draftQty),
          ratePerDay: Number(draftRate || 0),
          transportCharge: 0,
          isNew: true,
        });
      }
    }
    const existingRows = allRows.filter((r) => !r.isNew);
    const newRows = allRows.filter((r) => r.isNew);
    if (allRows.length === 0) {
      alert('Please keep or add at least one item.');
      return;
    }

    setSaving(true);
    try {
      const estValNum = header.estimateValue !== '' ? Number(header.estimateValue) : null;
      const estWtNum = header.estimateWeight !== '' ? Number(header.estimateWeight) : null;
      const finalChallanNo = header.challanNumber.trim() || first.challanNumber;
      const finalDate = header.challanDate || first.challanDate;
      const finalHsn = header.hsnCode.trim() || '730890';
      const finalTransport = header.transportCharge === '' ? 0 : Number(header.transportCharge);

      for (let i = 0; i < existingRows.length; i += 1) {
        const row = existingRows[i];
        await onSaveLine(row.id, {
          challanNumber: finalChallanNo,
          challanDate: finalDate,
          hsnCode: finalHsn,
          transportCharge: i === 0 ? finalTransport : 0,
          estimateValue: estValNum,
          estimateWeight: estWtNum,
          vehicleNo: header.vehicleNo,
          transporterName: header.transporterName,
          driverMobile: header.driverMobile,
          ewayBillNo: header.ewayBillNo,
          placeOfSupplyName: header.placeOfSupplyName,
          placeOfSupplyAddress: header.placeOfSupplyAddress,
          placeOfSupplyStateCode: header.placeOfSupplyStateCode,
          placeOfSupplyGstin: header.placeOfSupplyGstin,
          notes: header.notes,
          quantity: Number(row.quantity),
          ratePerDay: Number(row.ratePerDay || 0),
        });
      }

      if (newRows.length > 0 && onAddLines) {
        await onAddLines({
          siteId: Number(first.siteId),
          type: first.type || (isIssue ? 'ISSUE' : 'RECEIVE'),
          challanNumber: finalChallanNo,
          challanDate: finalDate,
          hsnCode: finalHsn,
          transportCharge: existingRows.length === 0 ? finalTransport : 0,
          estimateValue: estValNum,
          estimateWeight: estWtNum,
          vehicleNo: header.vehicleNo,
          transporterName: header.transporterName,
          driverMobile: header.driverMobile,
          ewayBillNo: header.ewayBillNo,
          placeOfSupplyName: header.placeOfSupplyName,
          placeOfSupplyAddress: header.placeOfSupplyAddress,
          placeOfSupplyStateCode: header.placeOfSupplyStateCode,
          placeOfSupplyGstin: header.placeOfSupplyGstin,
          timeSlot: first.timeSlot || 'Morning',
          notes: header.notes,
          items: newRows.map((r) => ({
            inventoryItemId: r.inventoryItemId,
            quantity: Number(r.quantity),
            excessQuantity: 0,
            ratePerDay: Number(r.ratePerDay || 0),
            totalCost: 0,
          })),
        });
      }

      if (header.vehicleNo && header.vehicleNo.trim()) {
        saveDriver({
          vehicleNo: header.vehicleNo,
          driverName: header.transporterName,
          driverMobile: header.driverMobile,
        });
      }
      setDupMatch(null);
      showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', `Challan ${header.challanNumber || ''} has been updated successfully.`);
      onClose();
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT SAVED', `${err?.message || 'Failed to update challan.'}${code}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const match = checkDuplicate();
    if (match) {
      setDupMatch(match);
      return;
    }
    await performSave();
  };

  const handleRemoveLine = async (row) => {
    if (row.isNew) {
      setItemRows((prev) => prev.filter((r) => r.id !== row.id));
      return;
    }
    if (!await showConfirmPopup('Delete this item line from the challan and restore its stock?')) return;
    try {
      await onDeleteLine(row.id);
      const next = itemRows.filter((r) => r.id !== row.id);
      if (next.length === 0) onClose();
      else setItemRows(next);
    } catch (err) {
      alert(err.message || 'Failed to delete item line.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-[#0b2c59] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-bold">
            Edit {isIssue ? 'Delivery Challan' : 'Receiving Challan'} — {first.challanNumber}
          </h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-sm text-[#223354]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">Challan No.</label>
              <input
                type="text"
                required
                value={header.challanNumber}
                onChange={(e) => setHeader({ ...header, challanNumber: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold text-[#0d2c54] bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                Date
                {getFinancialYearForDate(header.challanDate) && (
                  <span
                    title={getFinancialYearRange(getFinancialYearForDate(header.challanDate)).displayRange}
                    className="ml-1.5 px-1.5 py-0.2 rounded bg-blue-100 text-[#0b2c59] text-[9.5px] font-extrabold"
                  >
                    FY {getFinancialYearForDate(header.challanDate)}
                  </span>
                )}
              </label>
              <input
                type="date"
                value={header.challanDate}
                onChange={(e) => setHeader({ ...header, challanDate: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">HSN Code</label>
              <input
                type="text"
                value={header.hsnCode}
                onChange={(e) => setHeader({ ...header, hsnCode: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">Cartage (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={header.transportCharge}
                onChange={(e) => setHeader({ ...header, transportCharge: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                Estimate Value (₹)
                {(isIssue || isReceive) && <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={(isIssue || isReceive) ? 'Auto from Kata Wt × 82.6' : 'Manual value'}
                value={header.estimateValue}
                onChange={(e) => setHeader({ ...header, estimateValue: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">Kata Parchi Weight (KG)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Manual Kata weight"
                value={header.estimateWeight}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isIssue || isReceive) {
                    let nextEst = header.estimateValue;
                    if (val === '') {
                      nextEst = '';
                    } else {
                      const wt = Number(val);
                      if (Number.isFinite(wt) && wt >= 0) {
                        nextEst = String(Math.round(wt * 82.6 * 100) / 100);
                      }
                    }
                    setHeader({ ...header, estimateWeight: val, estimateValue: nextEst });
                  } else {
                    setHeader({ ...header, estimateWeight: val });
                  }
                }}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-blue-50/50 border border-blue-200 rounded-lg p-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">Place of Supply — Name</label>
              <input
                type="text"
                value={header.placeOfSupplyName}
                onChange={(e) => setHeader({ ...header, placeOfSupplyName: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">Place of Supply — Address</label>
              <input
                type="text"
                value={header.placeOfSupplyAddress}
                onChange={(e) => setHeader({ ...header, placeOfSupplyAddress: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">POS State Code</label>
              <input
                type="text"
                value={header.placeOfSupplyStateCode}
                onChange={(e) => setHeader({ ...header, placeOfSupplyStateCode: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-12">
              <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">POS GSTIN (auto-fills Name, Address &amp; State Code + checks GSTIN)</label>
              <GstinLookupInput
                compact
                buttonLabel="Fetch GST"
                value={header.placeOfSupplyGstin}
                placeholder="Optional 15-char GSTIN"
                onChange={(clean, decoded) =>
                  setHeader((prev) => ({
                    ...prev,
                    placeOfSupplyGstin: clean,
                    placeOfSupplyStateCode: decoded.stateCode || prev.placeOfSupplyStateCode,
                  }))
                }
                onResolved={(res) => {
                  const fullAddr = formatLookupAddress(res);
                  setHeader((prev) => ({
                    ...prev,
                    placeOfSupplyGstin: res.gstin || prev.placeOfSupplyGstin,
                    placeOfSupplyName: res.name || prev.placeOfSupplyName,
                    placeOfSupplyAddress: fullAddr || prev.placeOfSupplyAddress,
                    placeOfSupplyStateCode: res.stateCode || prev.placeOfSupplyStateCode,
                  }));
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Vehicle No.</label>
              <VehicleNoAutocomplete
                value={header.vehicleNo}
                onChange={(val) => setHeader((prev) => ({ ...prev, vehicleNo: val }))}
                drivers={savedDrivers}
                onSelectDriver={(d) =>
                  setHeader((prev) => ({
                    ...prev,
                    vehicleNo: d.vehicleNo || prev.vehicleNo,
                    transporterName: d.driverName || prev.transporterName,
                    driverMobile: d.driverMobile || prev.driverMobile,
                  }))
                }
                onExactMatch={(d) =>
                  setHeader((prev) => ({
                    ...prev,
                    transporterName: prev.transporterName || d.driverName || '',
                    driverMobile: prev.driverMobile || d.driverMobile || '',
                  }))
                }
                placeholder="Vehicle No. (type e.g. CH)"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Driver Name</label>
              <input
                type="text"
                value={header.transporterName}
                onChange={(e) => setHeader({ ...header, transporterName: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Driver Mobile</label>
              <input
                type="text"
                value={header.driverMobile}
                onChange={(e) => setHeader({ ...header, driverMobile: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
              />
            </div>
            {(isIssue || isReceive) && (
              <div>
                <label className="block text-xs font-semibold mb-1">E-Way Bill No.</label>
                <input
                  type="text"
                  value={header.ewayBillNo}
                  onChange={(e) => setHeader({ ...header, ewayBillNo: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
            )}
          </div>

          {/* Add Forgotten Item Builder */}
          {onAddLines && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 space-y-2">
              <div className="text-[11px] font-bold text-emerald-900 uppercase">+ Add Forgotten Item to This Challan</div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold mb-1">Choose Item</label>
                  <SearchableItemSelect
                    items={inventory}
                    value={draftItemId}
                    onChange={setDraftItemId}
                    placeholder="Search item... (e.g. 24)"
                    inputClassName="rounded py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold mb-1">Qty (PCS)</label>
                  <input
                    type="number"
                    min="1"
                    value={draftQty}
                    onChange={(e) => setDraftQty(e.target.value)}
                    placeholder="Qty"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">Rate / Day (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draftRate}
                    onChange={(e) => setDraftRate(e.target.value)}
                    placeholder="Rate"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddNewLine}
                    disabled={!draftItemId || Number(draftQty) <= 0}
                    className="w-full h-[32px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white rounded font-bold text-xs cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-[#0d2c54] font-bold">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2 w-28">Qty</th>
                  <th className="px-3 py-2 w-28">Rate / Day (₹)</th>
                  <th className="px-3 py-2 w-20 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemRows.map((row, idx) => (
                  <tr key={row.id} className={row.isNew ? 'bg-emerald-50/40' : ''}>
                    <td className="px-3 py-2 font-semibold">
                      {row.itemName}
                      {row.isNew && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9.5px] font-bold">
                          NEW
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        required
                        value={row.quantity}
                        onChange={(e) => {
                          const next = [...itemRows];
                          next[idx] = { ...next[idx], quantity: e.target.value };
                          setItemRows(next);
                        }}
                        className="w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.ratePerDay}
                        onChange={(e) => {
                          const next = [...itemRows];
                          next[idx] = { ...next[idx], ratePerDay: e.target.value };
                          setItemRows(next);
                        }}
                        className="w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(row)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        title="Delete item line"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div>
              {canTransferType && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    onClose();
                    onRequestTransfer(lines);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <ArrowLeftRight size={13} />
                  {isIssue ? 'Transfer to Receive (RH)' : 'Transfer to Issue (IH)'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded bg-[#1261d4] hover:bg-[#0e4ead] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'SAVING...' : 'SAVE CHANGES'}
              </button>
            </div>
          </div>
        </form>
      </div>
      <DuplicateChallanNoticeModal
        open={Boolean(dupMatch)}
        challanNumber={header.challanNumber.trim()}
        challanDate={header.challanDate}
        existingLabel={dupMatch?.partyName || dupMatch?.siteName || '—'}
        entityKind="Party"
        confirmLabel="I want to add this challan"
        submitting={saving}
        onCancel={() => setDupMatch(null)}
        onConfirm={performSave}
      />
    </div>
  );
}

export function ChallanRegisterView({
  mode, // 'OUT' | 'IN'
  challans,
  sites,
  parties,
  inventory,
  settings,
  user,
  onBack,
  onAddChallan,
  onUpdateChallanLine,
  onAddChallanLines,
  onDeleteChallanLine,
  onDeleteChallanGroup,
  onDeleteAllChallans,
  onTransferChallanType,
}) {
  const [gstFilter, setGstFilter] = useState('All'); // GST | Non GST | All
  const [fy, setFy] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [page, setPage] = useState(0);
  const [editingLines, setEditingLines] = useState(null);
  const [transferLines, setTransferLines] = useState(null);
  const [expandedChallans, setExpandedChallans] = useState(() => new Set());
  const [collapsedYears, setCollapsedYears] = useState(() => new Set());

  const toggleYear = (fyKey) => {
    setCollapsedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fyKey)) next.delete(fyKey);
      else next.add(fyKey);
      return next;
    });
  };

  const toggleChallan = (key) => {
    setExpandedChallans((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const partyMap = useMemo(() => {
    const m = new Map();
    for (const p of parties || []) {
      if (p.name) m.set(String(p.name).trim().toLowerCase(), p);
    }
    return m;
  }, [parties]);

  const inventoryMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory || []) m.set(i.id, i);
    return m;
  }, [inventory]);

  const modeFiltered = useMemo(() => {
    return (challans || []).filter((c) => {
      const isOut = c.type === 'ISSUE' || c.type === 'TRANSFER_OUT' || c.type === 'LOST';
      const isIn = c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_IN';
      if (mode === 'OUT' && !isOut) return false;
      if (mode === 'IN' && !isIn) return false;
      const site = siteMap.get(c.siteId);
      const gst = isSiteGst(site);
      if (gstFilter === 'GST' && !gst) return false;
      if (gstFilter === 'Non GST' && gst) return false;
      return true;
    });
  }, [challans, siteMap, mode, gstFilter]);

  const allModeGroups = useMemo(() => {
    const map = new Map();
    for (const c of modeFiltered) {
      const key = `${c.challanNumber || c.id}::${c.siteId}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    }
    return Array.from(map.values());
  }, [modeFiltered]);

  const fyOptions = useMemo(
    () => getFinancialYearOptions(allModeGroups, (lines) => lines[0]?.challanDate),
    [allModeGroups]
  );

  const fyCounts = useMemo(
    () => countByFinancialYear(allModeGroups, (lines) => lines[0]?.challanDate),
    [allModeGroups]
  );

  const filtered = useMemo(() => {
    return modeFiltered.filter((c) => matchesFyAndDateRange(c.challanDate, { fy, fromDate, toDate }));
  }, [modeFiltered, fy, fromDate, toDate]);

  // Group multi-item challan rows by challanNumber so one challan prints/exports as a single sheet, sorted by FY then descending!
  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map();
    for (const c of filtered) {
      const key = `${c.challanNumber || c.id}::${c.siteId}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    }
    const groups = Array.from(map.values());
    const matched = q
      ? groups.filter((lines) =>
          lines.some((c) =>
            `${c.challanNumber || ''} ${c.partyName || ''} ${c.siteName || ''} ${c.itemName || ''} ${c.vehicleNo || ''} ${c.challanDate || ''} ${c.hsnCode || ''}`
              .toLowerCase()
              .includes(q)
          )
        )
      : groups;
    return matched.sort((a, b) => {
      const fyA = getFinancialYearForDate(a[0]?.challanDate) || '0000-00';
      const fyB = getFinancialYearForDate(b[0]?.challanDate) || '0000-00';
      if (fyA !== fyB) return fyB.localeCompare(fyA);
      return compareChallanNumberDesc(a[0]?.challanNumber, b[0]?.challanNumber);
    });
  }, [filtered, search]);

  const paginated = grouped.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const heading = mode === 'OUT' ? 'Delivery Challan Register' : 'Receiving Challan Register';
  const exportCtx = { mode, siteMap, partyMap, inventoryMap, settings, user };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">{heading}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              placeholder="Search challan, party, site, item..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-56"
            />
          </div>

          {paginated.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const pageKeys = paginated.map((lines) => `${lines[0].challanNumber}-${lines[0].siteId}`);
                const allOpen = pageKeys.every((k) => expandedChallans.has(k));
                setExpandedChallans((prev) => {
                  const next = new Set(prev);
                  if (allOpen) pageKeys.forEach((k) => next.delete(k));
                  else pageKeys.forEach((k) => next.add(k));
                  return next;
                });
              }}
              className="px-3 py-2 rounded-[4px] bg-[#01276B]/10 hover:bg-[#01276B]/20 text-[#01276B] text-xs font-bold cursor-pointer"
            >
              {paginated.every((lines) => expandedChallans.has(`${lines[0].challanNumber}-${lines[0].siteId}`)) ? 'Collapse All' : 'Expand All'}
            </button>
          )}

          <select
            aria-label="Challan GST Filter"
            value={gstFilter}
            onChange={(e) => { setGstFilter(e.target.value); setPage(0); }}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="All">All</option>
            <option value="GST">GST</option>
            <option value="Non GST">Non GST</option>
          </select>

          <button
            type="button"
            title="Export All Challans (Excel .xlsx)"
            aria-label="Export Excel"
            disabled={grouped.length === 0}
            onClick={() => exportChallanExcel(grouped, exportCtx)}
            className="w-9 h-9 rounded-full bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            title="Export All Challans (PDF)"
            aria-label="Export PDF"
            disabled={grouped.length === 0}
            onClick={() => exportChallanPdf(grouped, exportCtx)}
            className="w-9 h-9 rounded-full bg-[#01276B] hover:bg-[#021e54] disabled:opacity-40 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>

          {onDeleteAllChallans && (
            <button
              type="button"
              disabled={grouped.length === 0}
              onClick={onDeleteAllChallans}
              className="h-[40px] px-4 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={15} />
              Delete All
            </button>
          )}

          {onAddChallan && (
            <button
              type="button"
              aria-label="Add Challan (Ctrl+N)"
              onClick={onAddChallan}
              className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              ADD CHALLAN
            </button>
          )}
        </div>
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
          setPage(0);
        }}
        onFromDateChange={(val) => {
          setFromDate(val);
          setPage(0);
        }}
        onToDateChange={(val) => {
          setToDate(val);
          setPage(0);
        }}
        onReset={() => {
          setFy('ALL');
          setFromDate('');
          setToDate('');
          setPage(0);
        }}
      />

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[46px] bg-[#01276B] text-white text-[12px] font-bold uppercase">
                <th className="px-2 py-2 w-8"></th>
                <th className="px-4 py-2">Challan No</th>
                <th className="px-4 py-2">GST Type</th>
                <th className="px-4 py-2">Challan Date</th>
                <th className="px-4 py-2">Party</th>
                <th className="px-4 py-2">Site</th>
                <th className="px-4 py-2 text-right">Total Qty</th>
                <th className="px-4 py-2 text-right">Est. Val / Kata Wt</th>
                <th className="px-4 py-2 text-right">Actions &amp; Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="h-[160px] text-center text-slate-500 text-sm">
                    No challans found for the selected year/date range.
                  </td>
                </tr>
              ) : (
                paginated.map((lines, idx) => {
                  const c = lines[0];
                  const rowKey = `${c.challanNumber}-${c.siteId}`;
                  const isOpen = expandedChallans.has(rowKey);
                  const rowFy = getFinancialYearForDate(c.challanDate) || 'UNDATED';
                  const prevFy = idx > 0 ? (getFinancialYearForDate(paginated[idx - 1][0]?.challanDate) || 'UNDATED') : null;
                  const showFyHeader = rowFy !== prevFy;
                  const isYearCollapsed = collapsedYears.has(rowFy);
                  const fyInfo = rowFy === 'UNDATED' ? { label: 'Undated', displayRange: 'No Date Recorded' } : getFinancialYearRange(rowFy);
                  const fyGroupCount = grouped.filter((g) => (getFinancialYearForDate(g[0]?.challanDate) || 'UNDATED') === rowFy).length;
                  const s = siteMap.get(c.siteId);
                  const totalQty = lines.reduce((sum, x) => sum + Number(x.quantity || 0), 0);
                  const totalWt = Math.round(
                    lines.reduce((sum, x) => sum + Number(x.quantity || 0) * Number(inventoryMap.get(x.inventoryItemId)?.unitWeightKg || 0), 0) * 100
                  ) / 100;
                  const estVal = lines.find((x) => x.estimateValue != null && Number(x.estimateValue) > 0)?.estimateValue;
                  const estWt = lines.find((x) => x.estimateWeight != null && Number(x.estimateWeight) > 0)?.estimateWeight;
                  return (
                    <React.Fragment key={rowKey}>
                      {showFyHeader && (
                        <tr
                          onClick={() => toggleYear(rowFy)}
                          className="bg-blue-50 hover:bg-blue-100/80 border-y border-blue-200 cursor-pointer transition-colors"
                        >
                          <td colSpan={9} className="px-3 py-2 text-[11px] font-extrabold text-[#0b2c59] uppercase tracking-wide">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={isYearCollapsed ? `Expand ${fyInfo.label}` : `Collapse ${fyInfo.label}`}
                                  className="p-0.5 rounded hover:bg-blue-200/70 text-[#0b2c59] cursor-pointer"
                                >
                                  {isYearCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                </button>
                                <span className="px-2 py-0.5 rounded bg-[#0b2c59] text-white text-[10px]">{fyInfo.label}</span>
                                <span>{fyInfo.displayRange}</span>
                                <span className="font-semibold normal-case text-blue-700">({fyGroupCount} {fyGroupCount === 1 ? 'challan' : 'challans'})</span>
                              </span>
                              <span className="text-[10px] font-semibold normal-case text-blue-600">
                                {isYearCollapsed ? 'Click to expand' : 'Click to collapse'}
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                      {!isYearCollapsed && (
                      <>
                      <tr
                        onClick={() => toggleChallan(rowKey)}
                        className="bg-slate-50/75 hover:bg-blue-50/60 cursor-pointer transition-colors"
                      >
                        <td className="px-2 py-2.5 text-[#01276B] align-middle">
                          <button
                            type="button"
                            aria-label={isOpen ? 'Collapse items' : 'Expand items'}
                            className="p-0.5 rounded hover:bg-slate-200/70 cursor-pointer"
                          >
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#01276B] align-top">
                          {c.challanNumber}
                          <div className="text-[10px] font-sans font-semibold text-slate-500 mt-0.5">
                            {lines.length} {lines.length === 1 ? 'item' : 'items'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold align-top">{siteGstLabel(s)}</td>
                        <td className="px-4 py-2.5 text-xs whitespace-nowrap align-top">
                          <div>{formatDMY(c.challanDate)}</div>
                          {getFyLabelForDate(c.challanDate) && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-[#0b2c59] text-[9.5px] font-bold">
                              {getFyLabelForDate(c.challanDate)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-[#01276B] align-top">{c.partyName}</td>
                        <td className="px-4 py-2.5 text-slate-700 align-top">{c.siteName}</td>
                        <td className="px-4 py-2.5 text-right align-top whitespace-nowrap">
                          <div className="font-bold text-[#01276B]">{totalQty} PCS</div>
                          {totalWt > 0 && (
                            <div className="text-[11px] text-slate-500">{totalWt.toLocaleString('en-IN')} KG</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap align-top">
                          <div>{estVal ? `₹${Number(estVal).toLocaleString('en-IN')}` : '—'}</div>
                          <div className="text-slate-500">{estWt ? `${estWt} KG` : '—'}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5 align-top" onClick={(e) => e.stopPropagation()}>
                          {onTransferChallanType && (c.type === 'ISSUE' || c.type === 'RECEIVE') && (
                            <button
                              type="button"
                              title={c.type === 'ISSUE' ? 'Transfer full challan to Receive (RH)' : 'Transfer full challan to Issue (IH)'}
                              onClick={() => setTransferLines(lines)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold cursor-pointer"
                            >
                              <ArrowLeftRight size={12} /> {c.type === 'ISSUE' ? 'To Receive' : 'To Issue'}
                            </button>
                          )}
                          {onUpdateChallanLine && (
                            <button
                              type="button"
                              onClick={() => setEditingLines(lines)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-[#0d2c54] border border-slate-300 rounded text-xs font-bold cursor-pointer"
                            >
                              <Edit2 size={12} /> Edit
                            </button>
                          )}
                          {onDeleteChallanGroup && (
                            <button
                              type="button"
                              onClick={() => onDeleteChallanGroup(c.challanNumber, c.siteId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded text-xs font-bold cursor-pointer"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => exportChallanExcel(lines, exportCtx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-xs font-bold cursor-pointer"
                          >
                            Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => exportChallanPdf(lines, exportCtx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 rounded text-xs font-bold cursor-pointer"
                          >
                            <Printer size={12} /> PDF
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-white">
                          <td colSpan={9} className="px-4 pb-2.5 pt-1">
                            <div className="ml-6 pl-3 border-l-2 border-[#01276B]/30 overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-100">
                                    <th className="py-1 pr-2 text-left w-8">#</th>
                                    <th className="py-1 pr-2 text-left">Item Name</th>
                                    <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                    <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                    <th className="py-1 px-2 text-right">Total Wt (KG)</th>
                                    <th className="py-1 pl-2 text-right">Rate/Day (₹)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {lines.map((ln, idx) => {
                                    const wtPerPc = Number(inventoryMap.get(ln.inventoryItemId)?.unitWeightKg || 0);
                                    const lineWt = Math.round(Number(ln.quantity || 0) * wtPerPc * 100) / 100;
                                    return (
                                      <tr key={ln.id}>
                                        <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                        <td className="py-1 pr-2 font-semibold text-slate-800">{ln.itemName}</td>
                                        <td className="py-1 px-2 text-right font-bold text-[#01276B]">{ln.quantity}</td>
                                        <td className="py-1 px-2 text-right text-slate-600">{wtPerPc > 0 ? wtPerPc.toFixed(2) : '—'}</td>
                                        <td className="py-1 px-2 text-right text-slate-700">{lineWt > 0 ? lineWt.toLocaleString('en-IN') : '—'}</td>
                                        <td className="py-1 pl-2 text-right text-slate-600">{Number(ln.ratePerDay || 0) > 0 ? `₹${Number(ln.ratePerDay).toFixed(2)}` : '—'}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                      </>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-end gap-6 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(0); }}
              className="border border-slate-300 rounded px-1.5 py-0.5 bg-white"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <span>
            {grouped.length === 0
              ? '0–0 of 0'
              : `${page * rowsPerPage + 1}–${Math.min((page + 1) * rowsPerPage, grouped.length)} of ${grouped.length}`}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronLeft size={16} />
            </button>
            <button type="button" disabled={(page + 1) * rowsPerPage >= grouped.length} onClick={() => setPage((p) => p + 1)} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {editingLines && (
        <EditChallanModal
          lines={editingLines}
          allChallans={challans}
          inventory={inventory}
          onClose={() => setEditingLines(null)}
          onSaveLine={onUpdateChallanLine}
          onAddLines={onAddChallanLines}
          onDeleteLine={onDeleteChallanLine}
          onRequestTransfer={onTransferChallanType ? (ln) => setTransferLines(ln) : undefined}
        />
      )}

      {transferLines && onTransferChallanType && (
        <TransferChallanModal
          lines={transferLines}
          allChallans={challans}
          settings={settings}
          onClose={() => setTransferLines(null)}
          onConfirmTransfer={onTransferChallanType}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * 4. INVOICE REGISTER (/reports/all-bills)
 * ==========================================================================*/
export function InvoiceRegisterView({
  invoices,
  sites,
  onBack,
  onCreateInvoice,
  onPayInvoice,
}) {
  const [sortOpen, setSortOpen] = useState(false);
  const [sortMode, setSortMode] = useState('INV_DESC'); // INV_DESC | CREATE_DESC
  const [gstFilter, setGstFilter] = useState('GST'); // GST | Non GST | All
  const [preset, setPreset] = useState('Last 3 Months');
  const [customFrom, setCustomFrom] = useState(localIsoDate);
  const [customTo, setCustomTo] = useState(localIsoDate);
  const [search, setSearch] = useState('');

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = (invoices || []).filter((inv) => {
      const d = inv.billingTo || '';
      if ((range.from && d < range.from) || (range.to && d > range.to)) return false;
      const site = siteMap.get(inv.siteId);
      const isGst = Number(inv.gstPercent || 0) > 0 && isSiteGst(site);
      if (gstFilter === 'GST' && !isGst) return false;
      if (gstFilter === 'Non GST' && isGst) return false;
      if (q) {
        const hay = `${inv.invoiceNumber || ''} ${inv.partyName || ''} ${inv.siteName || ''} ${inv.billingFrom || ''} ${inv.billingTo || ''} ${inv.status || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortMode === 'CREATE_DESC') {
      list = [...list].sort((a, b) => {
        const cmp = String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        if (cmp !== 0) return cmp;
        return Number(b.id) - Number(a.id);
      });
    } else {
      list = [...list].sort((a, b) => {
        const invCmp = String(b.invoiceNumber || '').localeCompare(String(a.invoiceNumber || ''), undefined, { numeric: true, sensitivity: 'base' });
        return invCmp !== 0 ? invCmp : Number(b.id) - Number(a.id);
      });
    }
    return list;
  }, [invoices, siteMap, range, gstFilter, sortMode, search]);

  const totalSum = filtered.reduce((acc, inv) => acc + Number(inv.totalAmount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Invoice Register</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, party, site..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-52"
            />
          </div>
          <button
            type="button"
            title="Sort Options"
            aria-label="Sort Options"
            onClick={() => setSortOpen((p) => !p)}
            className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowDownUp size={15} />
          </button>
          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                'invoice-register.csv',
                ['Month', 'Inv. No', 'Inv. Date', 'Created On', 'Party Name', 'Site', 'From', 'To', 'Total'],
                filtered.map((i) => [
                  i.billingTo?.slice(0, 7),
                  i.invoiceNumber,
                  i.billingTo,
                  i.createdAt?.slice(0, 10),
                  i.partyName,
                  i.siteName,
                  i.billingFrom,
                  i.billingTo,
                  i.totalAmount,
                ])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() =>
              exportPrintPdf(
                'Invoice Register',
                ['Inv. No', 'Date', 'Party Name', 'Site', 'Period', 'Total', 'Status'],
                filtered.map((i) => [
                  i.invoiceNumber,
                  formatDMY(i.billingTo),
                  i.partyName,
                  i.siteName,
                  `${formatDMY(i.billingFrom)} – ${formatDMY(i.billingTo)}`,
                  `₹${Number(i.totalAmount || 0).toLocaleString('en-IN')}`,
                  i.status,
                ])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>
          <button
            type="button"
            title="Actions"
            disabled={filtered.length === 0}
            className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 disabled:opacity-45 flex items-center justify-center"
          >
            <Mail size={15} />
          </button>
          <button
            type="button"
            title="Download Invoices Zip"
            onClick={() =>
              exportCsv(
                'all-invoices-bundle.csv',
                ['Invoice No', 'Party', 'Site', 'From', 'To', 'Base', 'GST %', 'Total', 'Paid', 'Status'],
                filtered.map((i) => [i.invoiceNumber, i.partyName, i.siteName, i.billingFrom, i.billingTo, i.baseAmount, i.gstPercent, i.totalAmount, i.paidAmount, i.status])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white flex items-center justify-center cursor-pointer"
          >
            <Archive size={15} />
          </button>

          <select
            aria-label="Invoice GST Filter"
            value={gstFilter}
            onChange={(e) => setGstFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="GST">GST</option>
            <option value="Non GST">Non GST</option>
            <option value="All">All</option>
          </select>

          <div className="flex flex-col items-end">
            <select
              aria-label="Date Range"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>

          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
            </div>
          )}

          {onCreateInvoice && (
            <button
              type="button"
              aria-label="Create Invoice (Ctrl+N)"
              onClick={onCreateInvoice}
              className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              INVOICE
            </button>
          )}

          {sortOpen && (
            <div className="absolute right-44 top-12 z-30 bg-white rounded shadow-xl border border-slate-200 p-3.5 w-60 text-xs space-y-2">
              <div className="font-bold text-[#223354]">Sort Options</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={sortMode === 'INV_DESC'} onChange={() => setSortMode('INV_DESC')} />
                <span>Invoice No (Newest First)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={sortMode === 'CREATE_DESC'} onChange={() => setSortMode('CREATE_DESC')} />
                <span>Create Date (Newest First)</span>
              </label>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setSortOpen(false)}
                  className="px-3 py-1 bg-[#2c4762] text-white rounded font-bold cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[12px] font-bold">
                <th className="px-3 py-2 border-r border-white/25">Month</th>
                <th className="px-3 py-2 border-r border-white/25">Inv. No</th>
                <th className="px-3 py-2 border-r border-white/25">Inv. Date</th>
                <th className="px-3 py-2 border-r border-white/25">Created On</th>
                <th className="px-3 py-2 border-r border-white/25">Party Name</th>
                <th className="px-3 py-2 border-r border-white/25">Site</th>
                <th className="px-3 py-2 border-r border-white/25">From – To</th>
                <th className="px-3 py-2 text-right border-r border-white/25">Total</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filtered.map((inv) => {
                const monthLabel = inv.billingTo
                  ? new Date(inv.billingTo).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }).toUpperCase()
                  : '';
                return (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-xs font-semibold">{monthLabel}</td>
                    <td className="px-3 py-2.5 font-mono font-bold">{inv.invoiceNumber}</td>
                    <td className="px-3 py-2.5 text-xs">{formatDMY(inv.billingTo)}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{formatDMY(inv.createdAt)}</td>
                    <td className="px-3 py-2.5 font-semibold">{inv.partyName}</td>
                    <td className="px-3 py-2.5">{inv.siteName}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {formatDMY(inv.billingFrom)} – {formatDMY(inv.billingTo)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold">
                      {Number(inv.totalAmount || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      {onPayInvoice && inv.status !== 'PAID' && (
                        <button
                          type="button"
                          onClick={() => onPayInvoice(inv.siteId)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-[#2ea043] text-white rounded text-xs font-bold cursor-pointer"
                        >
                          <CreditCard size={12} /> Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          exportPrintPdf(
                            `Invoice #${inv.invoiceNumber} — ${inv.partyName}`,
                            ['Site', 'Period', 'Base', 'GST %', 'Total', 'Status'],
                            [[inv.siteName, `${formatDMY(inv.billingFrom)} - ${formatDMY(inv.billingTo)}`, inv.baseAmount, `${inv.gstPercent}%`, inv.totalAmount, inv.status]]
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-[#1976d2] rounded text-xs font-bold cursor-pointer"
                      >
                        <Printer size={12} /> Print
                      </button>
                    </td>
                  </tr>
                );
              })}

              {/* Summary Row matching live empty & populated state */}
              <tr className="bg-slate-50 font-bold text-[#223354]">
                <td className="px-3 py-2.5"></td>
                <td className="px-3 py-2.5 text-xs uppercase">SUM</td>
                <td className="px-3 py-2.5" colSpan={5}></td>
                <td className="px-3 py-2.5 text-right">{totalSum.toFixed(2)}</td>
                <td className="px-3 py-2.5"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. PAYMENT REGISTER (/reports/payment-history)
 * ==========================================================================*/
export function PaymentRegisterView({
  payments,
  sites,
  onBack,
  onOpenPayment,
}) {
  const [payFilter, setPayFilter] = useState('Received (Rent)'); // Received (Rent) | Paid (Hire) | TDS Only
  const [preset, setPreset] = useState('Last 3 Months');
  const [customFrom, setCustomFrom] = useState(localIsoDate);
  const [customTo, setCustomTo] = useState(localIsoDate);
  const [search, setSearch] = useState('');

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (payments || []).filter((p) => {
      const d = p.paymentDate || '';
      if ((range.from && d < range.from) || (range.to && d > range.to)) return false;
      const site = siteMap.get(p.siteId);
      const isHire = site?.accountType === 'HIRE_IN';
      if (payFilter === 'Received (Rent)' && isHire) return false;
      if (payFilter === 'Paid (Hire)' && !isHire) return false;
      if (payFilter === 'TDS Only' && Number(p.tdsAmount || 0) <= 0) return false;
      if (q) {
        const hay = `${p.partyName || ''} ${p.siteName || ''} ${p.receiptNumber || ''} ${p.referenceNo || ''} ${p.paymentMode || ''} ${p.paymentDate || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, siteMap, range, payFilter, search]);

  const sumAmount = filtered.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const sumTds = filtered.reduce((acc, p) => acc + Number(p.tdsAmount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Payment Register</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, site, receipt, ref..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-56"
            />
          </div>

          <select
            aria-label="Payments"
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="Received (Rent)">Received (Rent)</option>
            <option value="Paid (Hire)">Paid (Hire)</option>
            <option value="TDS Only">TDS Only</option>
          </select>

          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                'payment-register.csv',
                ['Party Name', 'Site (Address)', 'Payment Date', 'Entry Date', 'Amount', 'TDS'],
                filtered.map((p) => [p.partyName, p.siteName, p.paymentDate, p.createdAt?.slice(0, 10), p.amount, p.tdsAmount])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() =>
              exportPrintPdf(
                'Payment Register',
                ['Party Name', 'Site (Address)', 'Payment Date', 'Amount', 'TDS', 'Ref'],
                filtered.map((p) => [p.partyName, p.siteName, formatDMY(p.paymentDate), `₹${Number(p.amount).toLocaleString('en-IN')}`, `₹${Number(p.tdsAmount).toLocaleString('en-IN')}`, p.referenceNo || '—'])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>

          <div className="flex flex-col items-end">
            <select
              aria-label="Date Range"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>

          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
            </div>
          )}

          {onOpenPayment && (
            <button
              type="button"
              aria-label="Create Payment (Ctrl+N)"
              onClick={onOpenPayment}
              className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              PAYMENT
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[12px] font-bold uppercase">
                <th className="px-4 py-2 border-r border-white/25">PARTY NAME</th>
                <th className="px-4 py-2 border-r border-white/25">SITE (ADDRESS)</th>
                <th className="px-4 py-2 border-r border-white/25">PAYMENT DATE</th>
                <th className="px-4 py-2 border-r border-white/25">ENTRY DATE</th>
                <th className="px-4 py-2 text-right border-r border-white/25">AMOUNT</th>
                <th className="px-4 py-2 text-right border-r border-white/25">TDS</th>
                <th className="px-4 py-2 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold">
                    {p.partyName}
                    <div className="text-xs font-normal text-slate-500">{p.receiptNumber} • {p.paymentType || 'Received'}</div>
                  </td>
                  <td className="px-4 py-3">{p.siteName}</td>
                  <td className="px-4 py-3 text-xs">{formatDMY(p.paymentDate)}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDMY(p.createdAt)}</td>
                  <td className="px-4 py-3 text-right font-bold text-[#2e7d32]">
                    ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {Number(p.tdsAmount || 0) > 0 ? `₹${Number(p.tdsAmount).toLocaleString('en-IN')}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        exportPrintPdf(
                          `Payment Receipt #${p.receiptNumber}`,
                          ['Party', 'Site', 'Date', 'Mode', 'Ref', 'Amount', 'TDS'],
                          [[p.partyName, p.siteName, formatDMY(p.paymentDate), p.paymentMode, p.referenceNo || '—', `₹${p.amount}`, `₹${p.tdsAmount}`]]
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-[#1976d2] rounded text-xs font-bold cursor-pointer"
                    >
                      <Printer size={12} /> Receipt
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold text-[#223354]">
                <td className="px-4 py-2.5 text-xs uppercase">SUM</td>
                <td className="px-4 py-2.5" colSpan={3}></td>
                <td className="px-4 py-2.5 text-right">₹{sumAmount.toLocaleString('en-IN')}</td>
                <td className="px-4 py-2.5 text-right">
                  {sumTds > 0 ? `₹${sumTds.toLocaleString('en-IN')}` : '-'}
                </td>
                <td className="px-4 py-2.5"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. PARTY-WISE LEDGER (/charts/ledger-summary)
 * ==========================================================================*/
export function PartyWiseLedgerSummaryView({ rows, sites = [], onBack }) {
  const [search, setSearch] = useState('');

  const siteMap = useMemo(() => {
    const map = new Map();
    (sites || []).forEach((s) => map.set(String(s.id), s));
    return map;
  }, [sites]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (rows || []).map((r) => {
      const s = siteMap.get(String(r.siteId));
      return {
        ...r,
        pendingQty: Number(r.pendingQty ?? s?.pendingQty ?? 0),
        pendingWeightKg: Number(r.pendingWeightKg ?? s?.pendingWeightKg ?? 0),
      };
    });
    if (!q) return list;
    return list.filter((r) =>
      `${r.partyName || ''} ${r.siteAddress || ''} ${r.siteNumber || ''} ${r.siteId || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [rows, siteMap, search]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        qty: acc.qty + Number(r.pendingQty || 0),
        wt: acc.wt + Number(r.pendingWeightKg || 0),
        billing: acc.billing + Number(r.billing || 0),
        payment: acc.payment + Number(r.paymentIncTds || 0),
        balance: acc.balance + Number(r.balance || 0),
      }),
      { qty: 0, wt: 0, billing: 0, payment: 0, balance: 0 }
    );
  }, [filteredRows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Party-Wise Ledger</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, site, site no..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-56"
            />
          </div>
          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                'party-wise-ledger.csv',
                ['S.N.', 'Site Address', 'Site No', 'Party', 'Qty (PCS)', 'Weight (KG)', 'Billing', 'Payment(Inc tds)', 'Balance'],
                [
                  ...filteredRows.map((r, i) => [
                    i + 1,
                    r.siteAddress,
                    r.siteNumber || r.siteId,
                    r.partyName,
                    Number(r.pendingQty || 0),
                    Number(Number(r.pendingWeightKg || 0).toFixed(2)),
                    r.billing,
                    r.paymentIncTds,
                    r.balance,
                  ]),
                  [
                    '',
                    'TOTAL (PCS / KG)',
                    '',
                    '',
                    totals.qty,
                    Number(totals.wt.toFixed(2)),
                    totals.billing,
                    totals.payment,
                    totals.balance,
                  ],
                ]
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() =>
              exportPrintPdf(
                `Party-Wise Ledger — Total Qty: ${totals.qty.toLocaleString('en-IN')} PCS | Total Wt: ${totals.wt.toFixed(2)} KG`,
                ['S.N.', 'Site Address', 'Site No', 'Qty (PCS)', 'Weight (KG)', 'Billing', 'Payment(Inc tds)', 'Balance'],
                [
                  ...filteredRows.map((r, i) => [
                    i + 1,
                    `${r.siteAddress} (${r.partyName})`,
                    r.siteNumber || r.siteId,
                    Number(r.pendingQty || 0).toLocaleString('en-IN'),
                    Number(r.pendingWeightKg || 0).toFixed(2),
                    `₹${Number(r.billing).toLocaleString('en-IN')}`,
                    `₹${Number(r.paymentIncTds).toLocaleString('en-IN')}`,
                    `₹${Number(r.balance).toLocaleString('en-IN')}`,
                  ]),
                  [
                    '',
                    'TOTAL (PCS / KG)',
                    '',
                    totals.qty.toLocaleString('en-IN'),
                    totals.wt.toFixed(2),
                    `₹${totals.billing.toLocaleString('en-IN')}`,
                    `₹${totals.payment.toLocaleString('en-IN')}`,
                    `₹${totals.balance.toLocaleString('en-IN')}`,
                  ],
                ]
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">S.N.</th>
                <th className="px-4 py-2 border-r border-white/25">Site Address</th>
                <th className="px-4 py-2 border-r border-white/25">Site No</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Qty (PCS)</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Weight (KG)</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Billing</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Payment(Inc tds)</th>
                <th className="px-4 py-2 text-right">Balance</th>
              </tr>
            </thead>
            {filteredRows.length > 0 && (
              <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                {filteredRows.map((r, idx) => (
                  <tr key={r.siteId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{r.siteAddress}</div>
                      <div className="text-xs text-slate-500">{r.partyName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{r.siteNumber || r.siteId}</td>
                    <td className="px-4 py-3 text-right font-semibold">{Number(r.pendingQty || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right">{Number(r.pendingWeightKg || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">₹{Number(r.billing || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right text-[#2e7d32] font-semibold">
                      ₹{Number(r.paymentIncTds || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">
                      ₹{Number(r.balance || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
                <tr className="bg-blue-50 font-bold text-[#01276B] border-t-2 border-[#2c4762]">
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3">TOTAL (PCS / KG)</td>
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3 text-right">{totals.qty.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right">{totals.wt.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₹{totals.billing.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right text-[#2e7d32]">₹{totals.payment.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right text-red-600">₹{totals.balance.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. MONTH-WISE BILLING (/charts/billing-summary)
 * ==========================================================================*/
export function MonthWiseBillingView({ onBack }) {
  const [showSum, setShowSum] = useState(true);
  const [preset, setPreset] = useState('Last 6 Months');
  const [customFrom, setCustomFrom] = useState(localIsoDate);
  const [customTo, setCustomTo] = useState(localIsoDate);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/company/reports/billing-summary?from=${range.from}&to=${range.to}`)
      .then((res) => {
        if (!cancelled) setRows(res || []);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => { cancelled = true; };
  }, [range.from, range.to]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.partyName || ''} ${r.siteName || ''} ${r.siteNumber || ''} ${r.siteId || ''} ${r.month || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const grandTotal = filteredRows.reduce((acc, r) => acc + Number(r.billing || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Month-Wise Billing</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, site, month..."
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white w-52"
            />
          </div>

          <label className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#223354] cursor-pointer">
            <input
              type="checkbox"
              checked={showSum}
              onChange={(e) => setShowSum(e.target.checked)}
              className="w-4 h-4 accent-[#1976d2]"
            />
            <span>Sum</span>
          </label>

          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() =>
              exportPrintPdf(
                `Month-Wise Billing (${formatDMY(range.from)} - ${formatDMY(range.to)})`,
                ['S.N.', 'Party Name', 'Site', 'Site ID', 'Month', 'Billing'],
                filteredRows.map((r, i) => [i + 1, r.partyName, r.siteName, r.siteNumber || r.siteId, r.month, `₹${Number(r.billing).toLocaleString('en-IN')}`])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>

          <div className="flex flex-col items-end">
            <select
              aria-label="Date Range"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>

          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">S.N.</th>
                <th className="px-4 py-2 border-r border-white/25">Party Name</th>
                <th className="px-4 py-2 border-r border-white/25">Site</th>
                <th className="px-4 py-2 border-r border-white/25">Site ID</th>
                <th className="px-4 py-2 border-r border-white/25">Month</th>
                <th className="px-4 py-2 text-right">Billing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filteredRows.map((r, i) => (
                <tr key={`${r.siteId}-${r.month}`} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold">{i + 1}</td>
                  <td className="px-4 py-3 font-bold">{r.partyName}</td>
                  <td className="px-4 py-3">{r.siteName}</td>
                  <td className="px-4 py-3 font-mono">{r.siteNumber || r.siteId}</td>
                  <td className="px-4 py-3">{r.month}</td>
                  <td className="px-4 py-3 text-right font-bold">₹{Number(r.billing).toLocaleString('en-IN')}</td>
                </tr>
              ))}
              {showSum && (
                <tr className="bg-slate-50 font-bold text-[#223354]">
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3">Grand Total</td>
                  <td className="px-4 py-3" colSpan={3}></td>
                  <td className="px-4 py-3 text-right">₹{grandTotal.toLocaleString('en-IN')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. MONTH-WISE BILLS/PAYMENT (/charts/bills-payment-chart)
 * ==========================================================================*/
export function MonthWiseBillsPaymentChartView({ onBack }) {
  const [preset, setPreset] = useState('FY 2026-27');
  const [customFrom, setCustomFrom] = useState(localIsoDate);
  const [customTo, setCustomTo] = useState(localIsoDate);
  const [data, setData] = useState(null);

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/company/reports/bills-payment-chart?from=${range.from}&to=${range.to}`)
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setData(null); });
    return () => { cancelled = true; };
  }, [range.from, range.to]);

  const months = data?.months || [];
  const maxVal = Math.max(
    0,
    ...months.map((m) => Math.max(Number(m.invoices || 0), Number(m.discount || 0), Number(m.payment || 0)))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Month-Wise Bills/Payment</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-col items-end">
            <select
              aria-label="Date Range"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>
          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
            </div>
          )}
        </div>
      </div>

      {/* 4-column Navy KPI Table */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-4 bg-[#2c4762] text-white text-xs font-bold">
          <div className="px-4 py-2.5 border-r border-white/25">Invoices Sum</div>
          <div className="px-4 py-2.5 border-r border-white/25">Payment Sum</div>
          <div className="px-4 py-2.5 border-r border-white/25">Invoices − Payments (in date range)</div>
          <div className="px-4 py-2.5">Total Discount Given</div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 text-sm font-bold text-[#223354] bg-white">
          <div className="px-4 py-3 border-r border-slate-200">₹{Number(data?.invoicesSum || 0).toLocaleString('en-IN')}</div>
          <div className="px-4 py-3 border-r border-slate-200">₹{Number(data?.paymentSum || 0).toLocaleString('en-IN')}</div>
          <div className="px-4 py-3 border-r border-slate-200">₹{Number(data?.netDiff || 0).toLocaleString('en-IN')}</div>
          <div className="px-4 py-3">₹{Number(data?.totalDiscount || 0).toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Green Info Banner */}
      <div className="px-4 py-2.5 rounded-[4px] bg-[#edf7ed] border border-[#c8e6c9] text-[#1e4620] text-xs font-medium">
        Create an invoice for every bill so this report stays accurate.
      </div>

      {/* Grouped Bar Chart Only */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6">
        <div className="flex items-center justify-center gap-6 text-xs font-semibold text-[#223354] mb-6">
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#ff9800] inline-block rounded-xs" /> Invoices</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#4caf50] inline-block rounded-xs" /> Discount</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#9c27b0] inline-block rounded-xs" /> Payment</span>
        </div>

        <div className="flex gap-3">
          <div className="w-20 flex flex-col justify-between text-[11px] text-slate-500 text-right pr-2 h-64 pb-6">
            {maxVal === 0 ? (
              <><span>1.000000</span><span>0.500000</span><span>0.000000</span></>
            ) : (
              <><span>₹{Math.round(maxVal).toLocaleString('en-IN')}</span><span>₹{Math.round(maxVal / 2).toLocaleString('en-IN')}</span><span>0</span></>
            )}
          </div>
          <div className="flex-1 h-64 border-l border-b border-slate-300 flex items-end gap-2 px-3 pb-1 overflow-x-auto">
            {months.map((m) => (
              <div key={m.label} className="flex-1 min-w-[54px] flex flex-col items-center h-full justify-end">
                <div className="flex items-end justify-center gap-1 w-full h-52">
                  <div
                    title={`Invoices: ₹${m.invoices}`}
                    className="w-3 sm:w-4 bg-[#ff9800] rounded-t-xs transition-all"
                    style={{ height: maxVal > 0 && Number(m.invoices) > 0 ? `${Math.max(4, (Number(m.invoices) / maxVal) * 100)}%` : '2px' }}
                  />
                  <div
                    title={`Discount: ₹${m.discount}`}
                    className="w-3 sm:w-4 bg-[#4caf50] rounded-t-xs transition-all"
                    style={{ height: maxVal > 0 && Number(m.discount) > 0 ? `${Math.max(4, (Number(m.discount) / maxVal) * 100)}%` : '2px' }}
                  />
                  <div
                    title={`Payment: ₹${m.payment}`}
                    className="w-3 sm:w-4 bg-[#9c27b0] rounded-t-xs transition-all"
                    style={{ height: maxVal > 0 && Number(m.payment) > 0 ? `${Math.max(4, (Number(m.payment) / maxVal) * 100)}%` : '2px' }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-600 mt-1.5 whitespace-nowrap">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. ESTIMATED MONTHLY RENT CHART (/charts/billing-chart)
 * ==========================================================================*/
export function EstimatedRentChartView({ onBack, onOpenBillsPaymentChart }) {
  const [startDate, setStartDate] = useState(sixMonthsAgoStart);
  const [endDate, setEndDate] = useState(localIsoDate);
  const [applied, setApplied] = useState({ from: sixMonthsAgoStart(), to: localIsoDate() });
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/company/reports/estimated-rent-chart?from=${applied.from}&to=${applied.to}`)
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setData(null); });
    return () => { cancelled = true; };
  }, [applied.from, applied.to]);

  const months = data?.months || [];
  const maxVal = Math.max(
    0,
    ...months.map((m) =>
      Math.max(Number(m.rent || 0), Number(m.consumable || 0), Number(m.discount || 0), Number(m.lost || 0), Number(m.payment || 0))
    )
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Estimated Monthly Rent Chart</h1>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-[4px] text-sm bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-[4px] text-sm bg-white"
            />
          </div>
          <button
            type="button"
            onClick={() => setApplied({ from: startDate, to: endDate })}
            className="h-[36px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] cursor-pointer"
          >
            VIEW
          </button>
        </div>
      </div>

      {/* 6-column Navy KPI Table */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-6 bg-[#2c4762] text-white text-xs font-bold">
          <div className="px-3 py-2.5 border-r border-white/25">Total Rent(A)</div>
          <div className="px-3 py-2.5 border-r border-white/25">Total Consumable(B)</div>
          <div className="px-3 py-2.5 border-r border-white/25">Total Lost Items(C)</div>
          <div className="px-3 py-2.5 border-r border-white/25">Total(A+B+C)</div>
          <div className="px-3 py-2.5 border-r border-white/25">Payment Received(D)</div>
          <div className="px-3 py-2.5">Difference</div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-6 text-sm font-bold text-[#223354] bg-white">
          <div className="px-3 py-3 border-r border-slate-200">₹{Number(data?.totalRent || 0).toLocaleString('en-IN')}</div>
          <div className="px-3 py-3 border-r border-slate-200">₹{Number(data?.totalConsumable || 0).toLocaleString('en-IN')}</div>
          <div className="px-3 py-3 border-r border-slate-200">₹{Number(data?.totalLost || 0).toLocaleString('en-IN')}</div>
          <div className="px-3 py-3 border-r border-slate-200">₹{Number(data?.totalAll || 0).toLocaleString('en-IN')}</div>
          <div className="px-3 py-3 border-r border-slate-200">₹{Number(data?.paymentReceived || 0).toLocaleString('en-IN')}</div>
          <div className="px-3 py-3">₹{Number(data?.difference || 0).toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Deprecation + Note Banners */}
      <div className="space-y-1 text-xs">
        <div className="text-[#e65100] font-semibold">
          Deprecated: This report will be removed soon. Please use{' '}
          <button type="button" onClick={onOpenBillsPaymentChart} className="underline font-bold cursor-pointer">
            Month-Wise Bills/Payment
          </button>{' '}
          instead.
        </div>
        <div className="text-red-600 font-medium">
          Note: Plot area based bills are not included in this report.
        </div>
      </div>

      {/* 5-series Grouped Bar Chart */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6">
        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-[#223354] mb-6">
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#ff9800] inline-block rounded-xs" /> Rent</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#2196f3] inline-block rounded-xs" /> Consumable</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#4caf50] inline-block rounded-xs" /> Discount</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#f44336] inline-block rounded-xs" /> Lost</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3 bg-[#9c27b0] inline-block rounded-xs" /> Payment</span>
        </div>

        <div className="flex gap-3">
          <div className="w-20 flex flex-col justify-between text-[11px] text-slate-500 text-right pr-2 h-64 pb-6">
            {maxVal === 0 ? (
              <><span>1.000000</span><span>0.500000</span><span>0.000000</span></>
            ) : (
              <><span>₹{Math.round(maxVal).toLocaleString('en-IN')}</span><span>₹{Math.round(maxVal / 2).toLocaleString('en-IN')}</span><span>0</span></>
            )}
          </div>
          <div className="flex-1 h-64 border-l border-b border-slate-300 flex items-end gap-2 px-3 pb-1 overflow-x-auto">
            {months.map((m) => (
              <div key={m.label} className="flex-1 min-w-[60px] flex flex-col items-center h-full justify-end">
                <div className="flex items-end justify-center gap-0.5 w-full h-52">
                  {[
                    { v: m.rent, c: '#ff9800', label: 'Rent' },
                    { v: m.consumable, c: '#2196f3', label: 'Consumable' },
                    { v: m.discount, c: '#4caf50', label: 'Discount' },
                    { v: m.lost, c: '#f44336', label: 'Lost' },
                    { v: m.payment, c: '#9c27b0', label: 'Payment' },
                  ].map((bar) => (
                    <div
                      key={bar.label}
                      title={`${bar.label}: ₹${bar.v}`}
                      className="w-2.5 sm:w-3 rounded-t-xs transition-all"
                      style={{
                        backgroundColor: bar.c,
                        height: maxVal > 0 && Number(bar.v) > 0 ? `${Math.max(4, (Number(bar.v) / maxVal) * 100)}%` : '2px',
                      }}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-slate-600 mt-1.5 whitespace-nowrap">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
