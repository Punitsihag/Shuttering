import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowDownUp,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Mail,
  Plus,
  Printer,
} from 'lucide-react';
import { apiRequest } from '../../api/client';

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

function fyBounds(fy) {
  const [startYear] = fy.split('-');
  const y = Number(startYear);
  return { from: `${y}-04-01`, to: `${y + 1}-03-31` };
}

function exportCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPrintPdf(title, headers, rows) {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;
  const ths = headers.map((h) => `<th>${h}</th>`).join('');
  const trs = rows.map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('');
  win.document.write(`<!doctype html><html><head><title>${title}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#223354}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #d5dbe3;padding:8px;font-size:12px;text-align:left}th{background:#2c4762;color:#fff}</style>
    </head><body><h2>${title}</h2><table><thead><tr>${ths}</tr></thead><tbody>${
    trs || `<tr><td colspan="${headers.length}" style="text-align:center">No records</td></tr>`
  }</tbody></table><script>window.print();</script></body></html>`);
  win.document.close();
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
  onBack,
  onOpenIssue,
  onOpenReceive,
  onOpenPayment,
}) {
  const [tab, setTab] = useState('ALL'); // ALL | OUT | IN | BALANCE | PAYMENT
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = [];

    for (const c of challans || []) {
      if (c.challanDate !== date) continue;
      const isOut = c.type === 'ISSUE' || c.type === 'TRANSFER_OUT' || c.type === 'LOST';
      const isIn = c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_IN';
      if (tab === 'OUT' && !isOut) continue;
      if (tab === 'IN' && !isIn) continue;
      if (tab === 'PAYMENT' || tab === 'BALANCE') continue;
      out.push({
        id: `chl-${c.id}`,
        kind: c.type,
        refNo: c.challanNumber,
        party: c.partyName,
        site: c.siteName,
        item: c.itemName,
        qty: c.quantity,
        amount: c.damagedCharge || 0,
        note: c.notes || c.timeSlot || '',
      });
    }

    for (const p of payments || []) {
      if (p.paymentDate !== date) continue;
      if (tab !== 'ALL' && tab !== 'PAYMENT') continue;
      out.push({
        id: `pay-${p.id}`,
        kind: p.paymentType || 'PAYMENT',
        refNo: p.receiptNumber,
        party: p.partyName,
        site: p.siteName,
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
            party: s.partyName,
            site: s.siteName,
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
        r.refNo.toLowerCase().includes(q) ||
        r.party.toLowerCase().includes(q) ||
        r.site.toLowerCase().includes(q) ||
        String(r.item).toLowerCase().includes(q)
    );
  }, [challans, payments, sites, date, tab, search]);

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
                  You have not received any item in this account yet. Click this button to receive items.
                </p>
                <button
                  type="button"
                  onClick={onOpenReceive}
                  className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                >
                  RECEIVE ITEMS
                </button>
              </>
            ) : tab === 'PAYMENT' ? (
              <>
                <p className="text-sm text-slate-600">
                  No payment entry has been found in this account. Click this button to add payment entry.
                </p>
                <button
                  type="button"
                  onClick={onOpenPayment}
                  className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                >
                  RECEIVE PAYMENT
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">
                  You have not issued any item in this account yet. Click this button to issue items.
                </p>
                <button
                  type="button"
                  onClick={onOpenIssue}
                  className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-5 py-2.5 rounded-[4px] uppercase cursor-pointer"
                >
                  + ISSUE ITEMS
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#f9f9f9] text-[#1565c0] text-xs font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Ref No</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Site</th>
                  <th className="px-4 py-3">Details / Item</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[#223354]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-bold text-xs text-[#1976d2]">{r.kind}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-xs">{r.refNo}</td>
                    <td className="px-4 py-2.5 font-semibold">{r.party}</td>
                    <td className="px-4 py-2.5">{r.site}</td>
                    <td className="px-4 py-2.5 text-slate-600">{r.item}</td>
                    <td className="px-4 py-2.5 text-right font-bold">{r.qty}</td>
                    <td className="px-4 py-2.5 text-right font-bold">
                      {Number(r.amount) > 0 ? `₹${Number(r.amount).toLocaleString('en-IN')}` : '—'}
                    </td>
                  </tr>
                ))}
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
export function ChallanRegisterView({
  mode, // 'OUT' | 'IN'
  challans,
  sites,
  onBack,
  onAddChallan,
}) {
  const [gstFilter, setGstFilter] = useState('GST'); // GST | Non GST | All
  const [fy, setFy] = useState('2026-27');
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [page, setPage] = useState(0);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const filtered = useMemo(() => {
    const bounds = fyBounds(fy);
    return (challans || []).filter((c) => {
      const isOut = c.type === 'ISSUE' || c.type === 'TRANSFER_OUT' || c.type === 'LOST';
      const isIn = c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_IN';
      if (mode === 'OUT' && !isOut) return false;
      if (mode === 'IN' && !isIn) return false;
      if (c.challanDate && (c.challanDate < bounds.from || c.challanDate > bounds.to)) return false;
      const site = siteMap.get(c.siteId);
      const gst = isSiteGst(site);
      if (gstFilter === 'GST' && !gst) return false;
      if (gstFilter === 'Non GST' && gst) return false;
      return true;
    });
  }, [challans, siteMap, mode, gstFilter, fy]);

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const heading = mode === 'OUT' ? 'Delivery Challan Register' : 'Receiving Challan Register';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">{heading}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Challan GST Filter"
            value={gstFilter}
            onChange={(e) => { setGstFilter(e.target.value); setPage(0); }}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="GST">GST</option>
            <option value="Non GST">Non GST</option>
            <option value="All">All</option>
          </select>

          <select
            aria-label="Financial Year"
            value={fy}
            onChange={(e) => { setFy(e.target.value); setPage(0); }}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="2026-27">2026-27</option>
            <option value="2025-26">2025-26</option>
            <option value="2024-25">2024-25</option>
          </select>

          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                `${mode === 'OUT' ? 'delivery' : 'receiving'}-challans.csv`,
                ['Challan No', 'GST Type', 'Challan Date', 'Party', 'Site', 'Item', 'Qty'],
                filtered.map((c) => [
                  c.challanNumber,
                  siteGstLabel(siteMap.get(c.siteId)),
                  c.challanDate,
                  c.partyName,
                  c.siteName,
                  c.itemName,
                  c.quantity,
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
                heading,
                ['Challan No', 'GST Type', 'Challan Date', 'Party', 'Site', 'Item', 'Qty'],
                filtered.map((c) => [
                  c.challanNumber,
                  siteGstLabel(siteMap.get(c.siteId)),
                  formatDMY(c.challanDate),
                  c.partyName,
                  c.siteName,
                  c.itemName,
                  c.quantity,
                ])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>

          <button
            type="button"
            aria-label="Add Challan (Ctrl+N)"
            onClick={onAddChallan}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            ADD CHALLAN
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[46px] bg-[#f9f9f9] text-[#1565c0] text-[13px] font-bold border-b border-slate-200">
                <th className="px-4 py-2">Challan No</th>
                <th className="px-4 py-2">GST Type</th>
                <th className="px-4 py-2">Challan Date</th>
                <th className="px-4 py-2">Party</th>
                <th className="px-4 py-2">Site</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="h-[160px] text-center text-slate-500 text-sm">
                    No rows
                  </td>
                </tr>
              ) : (
                paginated.map((c) => {
                  const s = siteMap.get(c.siteId);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-[#1565c0]">
                        {c.challanNumber}
                        <div className="text-[11px] font-sans font-normal text-slate-500">
                          {c.itemName} × {c.quantity}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{siteGstLabel(s)}</td>
                      <td className="px-4 py-3 text-xs">{formatDMY(c.challanDate)}</td>
                      <td className="px-4 py-3 font-semibold">{c.partyName}</td>
                      <td className="px-4 py-3">{c.siteName}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            exportPrintPdf(
                              `Challan #${c.challanNumber} (${c.type})`,
                              ['Site', 'Party', 'Item', 'Qty', 'Vehicle', 'Time'],
                              [[c.siteName, c.partyName, c.itemName, c.quantity, c.vehicleNo || '—', c.timeSlot || '—']]
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-[#1976d2] rounded text-xs font-bold cursor-pointer"
                        >
                          <Printer size={12} /> Print
                        </button>
                      </td>
                    </tr>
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
            {filtered.length === 0
              ? '0–0 of 0'
              : `${page * rowsPerPage + 1}–${Math.min((page + 1) * rowsPerPage, filtered.length)} of ${filtered.length}`}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronLeft size={16} />
            </button>
            <button type="button" disabled={(page + 1) * rowsPerPage >= filtered.length} onClick={() => setPage((p) => p + 1)} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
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

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const filtered = useMemo(() => {
    let list = (invoices || []).filter((inv) => {
      const d = inv.billingTo || '';
      if ((range.from && d < range.from) || (range.to && d > range.to)) return false;
      const site = siteMap.get(inv.siteId);
      const isGst = Number(inv.gstPercent || 0) > 0 && isSiteGst(site);
      if (gstFilter === 'GST' && !isGst) return false;
      if (gstFilter === 'Non GST' && isGst) return false;
      return true;
    });
    if (sortMode === 'CREATE_DESC') {
      list = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else {
      list = [...list].sort((a, b) => Number(b.id) - Number(a.id));
    }
    return list;
  }, [invoices, siteMap, range, gstFilter, sortMode]);

  const totalSum = filtered.reduce((acc, inv) => acc + Number(inv.totalAmount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Invoice Register</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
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

          <button
            type="button"
            aria-label="Create Invoice (Ctrl+N)"
            onClick={onCreateInvoice}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            INVOICE
          </button>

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
                      {inv.status !== 'PAID' && (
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

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites || []) m.set(s.id, s);
    return m;
  }, [sites]);

  const filtered = useMemo(() => {
    return (payments || []).filter((p) => {
      const d = p.paymentDate || '';
      if ((range.from && d < range.from) || (range.to && d > range.to)) return false;
      const site = siteMap.get(p.siteId);
      const isHire = site?.accountType === 'HIRE_IN';
      if (payFilter === 'Received (Rent)' && isHire) return false;
      if (payFilter === 'Paid (Hire)' && !isHire) return false;
      if (payFilter === 'TDS Only' && Number(p.tdsAmount || 0) <= 0) return false;
      return true;
    });
  }, [payments, siteMap, range, payFilter]);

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

          <button
            type="button"
            aria-label="Create Payment (Ctrl+N)"
            onClick={onOpenPayment}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            PAYMENT
          </button>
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
export function PartyWiseLedgerSummaryView({ rows, onBack }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Party-Wise Ledger</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                'party-wise-ledger.csv',
                ['S.N.', 'Site Address', 'Site No', 'Party', 'Billing', 'Payment(Inc tds)', 'Balance'],
                (rows || []).map((r, i) => [i + 1, r.siteAddress, r.siteNumber || r.siteId, r.partyName, r.billing, r.paymentIncTds, r.balance])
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
                'Party-Wise Ledger',
                ['S.N.', 'Site Address', 'Site No', 'Billing', 'Payment(Inc tds)', 'Balance'],
                (rows || []).map((r, i) => [
                  i + 1,
                  `${r.siteAddress} (${r.partyName})`,
                  r.siteNumber || r.siteId,
                  `₹${Number(r.billing).toLocaleString('en-IN')}`,
                  `₹${Number(r.paymentIncTds).toLocaleString('en-IN')}`,
                  `₹${Number(r.balance).toLocaleString('en-IN')}`,
                ])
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
                <th className="px-4 py-2 text-right border-r border-white/25">Billing</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Payment(Inc tds)</th>
                <th className="px-4 py-2 text-right">Balance</th>
              </tr>
            </thead>
            {(rows || []).length > 0 && (
              <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                {rows.map((r, idx) => (
                  <tr key={r.siteId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{r.siteAddress}</div>
                      <div className="text-xs text-slate-500">{r.partyName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{r.siteNumber || r.siteId}</td>
                    <td className="px-4 py-3 text-right">₹{Number(r.billing || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right text-[#2e7d32] font-semibold">
                      ₹{Number(r.paymentIncTds || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">
                      ₹{Number(r.balance || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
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

  const grandTotal = rows.reduce((acc, r) => acc + Number(r.billing || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BlueBackButton onClick={onBack} />
          <h1 className="text-[24px] font-bold text-[#223354]">Month-Wise Billing</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
                rows.map((r, i) => [i + 1, r.partyName, r.siteName, r.siteNumber || r.siteId, r.month, `₹${Number(r.billing).toLocaleString('en-IN')}`])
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
              {rows.map((r, i) => (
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
