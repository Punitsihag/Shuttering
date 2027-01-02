import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit2,
  FileSpreadsheet,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';

import { apiRequest } from '../../api/client';
import {
  exportBrandedExcel,
  exportBrandedPdf,
  exportDailyStockExcel,
  exportFullGodownStatusExcel,
  exportVendorsExcel,
  exportVendorsPdf,
} from '../../utils/exportUtils';
import VendorChallansPanel from './VendorChallansPanel';
import { AddItemsManuallyTab, DeleteAllQtyTab } from './GodownStockTabs';
import { hasTaskPermission } from '../../constants/taskPermissions';

function exportCsv(filename, headers, rows) {
  return exportBrandedExcel(filename, headers, rows);
}

function exportPrintPdf(title, headers, rows) {
  return exportBrandedPdf(title, headers, rows);
}

function formatDMY(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB');
}

function localIsoDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function computeDateRange(preset, customFrom, customTo) {
  const today = new Date();
  const iso = (d) => localIsoDate(d);
  const end = iso(today);

  if (preset === 'This Month') {
    return { from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to: end };
  }
  if (preset === 'Previous Month') {
    const startPrev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const endPrev = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: iso(startPrev), to: iso(endPrev) };
  }
  if (preset === 'Last 1 Month') {
    const d = new Date(today);
    d.setMonth(d.getMonth() - 1);
    return { from: iso(d), to: end };
  }
  if (preset === 'Last 3 Months') {
    const d = new Date(today);
    d.setMonth(d.getMonth() - 3);
    return { from: iso(d), to: end };
  }
  if (preset === 'Last 6 Months') {
    const d = new Date(today);
    d.setMonth(d.getMonth() - 6);
    return { from: iso(d), to: end };
  }
  if (preset === 'Last 1 Year') {
    const d = new Date(today);
    d.setFullYear(d.getFullYear() - 1);
    return { from: iso(d), to: end };
  }
  if (preset === 'FY 2026-27') return { from: '2026-04-01', to: '2027-03-31' };
  if (preset === 'FY 2025-26') return { from: '2025-04-01', to: '2026-03-31' };
  return { from: customFrom || end, to: customTo || end };
}

function ExportActionButtons({ onExcel, onPdf }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        title="Export Excel"
        aria-label="Export Excel"
        onClick={onExcel}
        className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[12px] font-bold flex items-center justify-center shadow-xs cursor-pointer"
      >
        xl
      </button>
      <button
        type="button"
        title="Export PDF"
        aria-label="Export PDF"
        onClick={onPdf}
        className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center shadow-xs cursor-pointer"
      >
        PDF
      </button>
    </div>
  );
}

/* ============================================================================
 * 1. VENDORS VIEW (/stock/vendors)
 * ==========================================================================*/
export function VendorsView({
  user,
  vendors = [],
  parties = [],
  inventory = [],
  settings,
  logoUrl,
  onBack,
  onOpenAddVendor,
  onEditVendor,
  onDeleteVendor,
  onDeleteAllVendors,
  onToggleVendorStatus,
  onInventoryChanged,
}) {
  const canAddVendor = hasTaskPermission(user, 'VENDORS_ADD');
  const canEditVendor = hasTaskPermission(user, 'VENDORS_EDIT');
  const canDeleteVendor = hasTaskPermission(user, 'VENDORS_DELETE');
  const canManageVendors = canAddVendor || canEditVendor || canDeleteVendor || hasTaskPermission(user, 'VENDORS_MANAGE');
  const canViewVendorChallans = hasTaskPermission(user, 'VENDOR_CHALLANS_VIEW');
  const [tab, setTab] = useState(() => (canManageVendors ? 'directory' : 'PURCHASE'));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | ACTIVE | INACTIVE
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [page, setPage] = useState(0);

  const counts = useMemo(() => {
    const total = vendors.length;
    const active = vendors.filter((v) => v?.active !== false).length;
    return { total, active, inactive: total - active };
  }, [vendors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const isActive = v?.active !== false;
      if (statusFilter === 'ACTIVE' && !isActive) return false;
      if (statusFilter === 'INACTIVE' && isActive) return false;
      if (!q) return true;
      return (
        String(v.name || '').toLowerCase().includes(q) ||
        (v.phone || '').includes(q) ||
        (v.gstin || '').toLowerCase().includes(q) ||
        (v.address || '').toLowerCase().includes(q) ||
        (v.shipAddress || '').toLowerCase().includes(q) ||
        (v.shipName || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, search, statusFilter]);

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const tabs = [
    ...(canManageVendors ? [{ id: 'directory', label: `Vendors Directory (${counts.total})` }] : []),
    ...(canViewVendorChallans
      ? [
          { id: 'PURCHASE', label: 'Purchased Material' },
          { id: 'RENTAL_IN', label: 'Rental Material' },
          { id: 'RETURN_VENDOR', label: 'Issue to Vendor' },
        ]
      : []),
  ];

  const activeTab = tabs.some((t) => t.id === tab) ? tab : (tabs[0]?.id || 'directory');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-[24px] font-bold text-[#223354] leading-tight">Vendors &amp; Material Challans</h1>
            <p className="text-xs text-slate-500">
              {counts.total} Vendors (<span className="text-emerald-700 font-semibold">{counts.active} Active</span> &bull; <span className="text-rose-700 font-semibold">{counts.inactive} Inactive</span>) &bull; Bill To &amp; Ship To addresses
            </p>
          </div>
        </div>

        {activeTab === 'directory' && canManageVendors && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Download Vendors Excel (.xlsx)"
              aria-label="Download Vendors Excel"
              onClick={() => exportVendorsExcel(filtered, statusFilter)}
              className="h-[40px] px-3.5 bg-[#15803d] hover:bg-[#166534] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet size={15} />
              Excel
            </button>
            <button
              type="button"
              title="Download Vendors PDF"
              aria-label="Download Vendors PDF"
              onClick={() => exportVendorsPdf(filtered, statusFilter, logoUrl)}
              className="h-[40px] px-3.5 bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText size={15} />
              PDF
            </button>
            <input
              type="text"
              placeholder="Search (Ctrl+F)"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[4px] w-44 sm:w-52 focus:outline-none focus:border-[#2c4762]"
            />
            {onDeleteAllVendors && vendors.length > 0 && (
              <button
                type="button"
                onClick={onDeleteAllVendors}
                className="h-[40px] px-3.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={15} />
                DELETE ALL
              </button>
            )}
            {canAddVendor && onOpenAddVendor && (
              <button
                type="button"
                aria-label="Add Vendor (Ctrl+N)"
                onClick={onOpenAddVendor}
                className="h-[40px] px-4 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={16} />
                ADD VENDOR
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#0b2c59] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-[#223354] hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'directory' ? (
        <div className="space-y-3">
          {/* Status Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${counts.total})`, activeCls: 'bg-[#0b2c59] text-white' },
              { id: 'ACTIVE', label: `Active (${counts.active})`, activeCls: 'bg-emerald-600 text-white' },
              { id: 'INACTIVE', label: `Inactive (${counts.inactive})`, activeCls: 'bg-rose-600 text-white' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setStatusFilter(chip.id);
                  setPage(0);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  statusFilter === chip.id
                    ? chip.activeCls
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="h-[46px] bg-[#2c4762] text-white text-[12px] font-bold uppercase tracking-wide">
                  <th className="px-4 py-2 border-r border-white/25">VENDOR NAME</th>
                  <th className="px-4 py-2 border-r border-white/25 text-center">STATUS</th>
                  <th className="px-4 py-2 border-r border-white/25">MOBILE NUMBER</th>
                  <th className="px-4 py-2 border-r border-white/25">BILL TO ADDRESS</th>
                  <th className="px-4 py-2 border-r border-white/25">SHIP TO ADDRESS</th>
                  <th className="px-4 py-2 text-right">ACTIONS</th>
                </tr>
              </thead>
              {paginated.length > 0 ? (
                <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                  {paginated.map((v) => {
                    const isActive = v?.active !== false;
                    const billText = [v.address, v.addressLine2, v.place, v.state, v.pincode].filter(Boolean).join(', ');
                    const shipText = [v.shipAddress, v.shipAddressLine2, v.shipPlace, v.shipState, v.shipPincode].filter(Boolean).join(', ');
                    return (
                    <tr key={v.id} className={isActive ? 'hover:bg-slate-50' : 'bg-slate-50/80 text-slate-500 hover:bg-slate-100/70'}>
                      <td className="px-4 py-3">
                        <div className="font-bold">{v.name}</div>
                        {v.gstin && <div className="text-xs text-slate-500 font-mono">{v.gstin}</div>}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!onToggleVendorStatus || !canEditVendor}
                          onClick={() => onToggleVendorStatus && onToggleVendorStatus(v, !isActive)}
                          title={onToggleVendorStatus && canEditVendor ? (isActive ? 'Click to mark Inactive' : 'Click to mark Active') : (isActive ? 'Active' : 'Inactive')}
                          aria-label={`Toggle ${v.name} ${isActive ? 'Inactive' : 'Active'}`}
                          className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          } ${onToggleVendorStatus && canEditVendor ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                        >
                          <span
                            className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                              isActive ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                                isActive ? 'translate-x-3.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3">{v.phone || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{billText || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {shipText ? (
                          <div>
                            {v.shipName && <div className="font-semibold text-[#223354]">{v.shipName}</div>}
                            <div>{shipText}</div>
                            {v.shipGstin && <div className="font-mono text-[11px] text-slate-500">{v.shipGstin}</div>}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Same as Bill To</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {canEditVendor && onEditVendor && (
                          <button
                            type="button"
                            onClick={() => onEditVendor(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-[#1976d2] text-xs font-bold cursor-pointer hover:bg-blue-100"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                        )}
                        {canDeleteVendor && onDeleteVendor && (
                          <button
                            type="button"
                            onClick={() => onDeleteVendor(v.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer hover:bg-red-100"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              ) : (
                <tbody>
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                      No vendors found.
                    </td>
                  </tr>
                </tbody>
              )}
            </table>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-end gap-6 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setPage(0);
                }}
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
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="p-1 rounded disabled:opacity-30 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={(page + 1) * rowsPerPage >= filtered.length}
                onClick={() => setPage((p) => p + 1)}
                className="p-1 rounded disabled:opacity-30 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          </div>
        </div>
      ) : (
        <VendorChallansPanel
          key={activeTab}
          type={activeTab}
          user={user}
          vendors={vendors}
          parties={parties}
          inventory={inventory}
          settings={settings}
          onInventoryChanged={onInventoryChanged}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * 2. STOCK TRANSACTIONS VIEW (/stock/stock-transactions)
 * ==========================================================================*/
const DATE_PRESETS = [
  'This Month',
  'Previous Month',
  'Last 1 Month',
  'Last 3 Months',
  'Last 6 Months',
  'Last 1 Year',
  'FY 2026-27',
  'FY 2025-26',
  'Custom',
];

export function StockTransactionsView({
  stockTransactions,
  onBack,
  onOpenAddStock,
  onDeleteStockTransaction,
  onDeleteAllStockTransactions,
}) {
  const [preset, setPreset] = useState('Last 3 Months');
  const [customFrom, setCustomFrom] = useState(() => localIsoDate());
  const [customTo, setCustomTo] = useState(() => localIsoDate());

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const filtered = useMemo(() => {
    return (stockTransactions || []).filter((t) => {
      const d = t.transactionDate || '';
      return (!range.from || d >= range.from) && (!range.to || d <= range.to);
    });
  }, [stockTransactions, range]);

  const summary = useMemo(() => {
    let purchaseQty = 0;
    let purchaseCost = 0;
    let scrapQty = 0;
    let scrapCost = 0;
    for (const t of filtered) {
      const tp = (t.type || '').toUpperCase();
      if (tp === 'PURCHASE' || tp === 'HIRE_IN' || tp === 'ADJUSTMENT') {
        purchaseQty += Number(t.quantity || 0);
        purchaseCost += Number(t.totalAmount || 0);
      } else if (tp === 'SCRAP' || tp === 'HIRE_RETURN') {
        scrapQty += Number(t.quantity || 0);
        scrapCost += Number(t.totalAmount || 0);
      }
    }
    return { purchaseQty, purchaseCost, scrapQty, scrapCost };
  }, [filtered]);

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[24px] font-bold text-[#223354]">Stock Transactions</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ExportActionButtons
            onExcel={() =>
              exportCsv(
                'stock-transactions.csv',
                ['Item', 'Type', 'Quantity', 'Total Cost', 'Transaction Date', 'Entry Date'],
                filtered.map((t) => [t.itemName, t.type, t.quantity, t.totalAmount, t.transactionDate, t.createdAt])
              )
            }
            onPdf={() =>
              exportPrintPdf(
                `Stock Transactions (${formatDMY(range.from)} - ${formatDMY(range.to)})`,
                ['Item', 'Type', 'Quantity', 'Total Cost', 'Transaction Date', 'Entry Date'],
                filtered.map((t) => [
                  t.itemName,
                  t.type,
                  t.quantity,
                  `₹${Number(t.totalAmount || 0).toLocaleString('en-IN')}`,
                  formatDMY(t.transactionDate),
                  formatDMY(t.createdAt),
                ])
              )
            }
          />

          <div className="flex flex-col items-end">
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white focus:outline-none focus:border-[#2c4762]"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>

          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
              />
            </div>
          )}

          <button
            type="button"
            aria-label="Add Stock (Ctrl+N)"
            onClick={onOpenAddStock}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            ADD STOCK
          </button>
          {onDeleteAllStockTransactions && stockTransactions.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAllStockTransactions}
              className="h-[40px] px-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={15} />
              DELETE ALL
            </button>
          )}
        </div>
      </div>

      {/* 4 Pastel Gradient KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#fff3e0] to-[#ffe0b2] border border-[#ffcc80]">
          <div className="text-[11px] font-bold uppercase text-[#e65100] tracking-wide">PURCHASE QTY</div>
          <div className="text-2xl font-extrabold text-[#e65100] mt-1">{summary.purchaseQty}</div>
        </div>
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#fffde7] to-[#fff9c4] border border-[#fff176]">
          <div className="text-[11px] font-bold uppercase text-[#f57f17] tracking-wide">PURCHASE COST</div>
          <div className="text-2xl font-extrabold text-[#f57f17] mt-1">
            ₹{summary.purchaseCost.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#f3e5f5] to-[#e1bee7] border border-[#ce93d8]">
          <div className="text-[11px] font-bold uppercase text-[#6a1b9a] tracking-wide">SCRAP QTY</div>
          <div className="text-2xl font-extrabold text-[#6a1b9a] mt-1">{summary.scrapQty}</div>
        </div>
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#ede7f6] to-[#d1c4e9] border border-[#b39ddb]">
          <div className="text-[11px] font-bold uppercase text-[#4527a0] tracking-wide">SCRAP COST</div>
          <div className="text-2xl font-extrabold text-[#4527a0] mt-1">
            ₹{summary.scrapCost.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[12px] font-bold uppercase tracking-wide">
                <th className="px-4 py-2 border-r border-white/25">ITEM</th>
                <th className="px-4 py-2 text-right border-r border-white/25">QUANTITY</th>
                <th className="px-4 py-2 border-r border-white/25">TRANSACTION DATE</th>
                <th className="px-4 py-2 border-r border-white/25">ENTRY DATE</th>
                <th className="px-4 py-2 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                    No transactions in this date range.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold">{t.itemName}</div>
                      <div className="text-xs text-slate-500">
                        {t.type} • {t.vendorName} {t.billNo ? `• ${t.billNo}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{t.quantity}</td>
                    <td className="px-4 py-3 text-xs">{formatDMY(t.transactionDate)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDMY(t.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        aria-label="Delete transaction"
                        onClick={() => onDeleteStockTransaction(t.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer hover:bg-red-100"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. GODOWN STOCK STATUS VIEW (/stock/item-category)
 * ==========================================================================*/
export function GodownStockView({
  user,
  categories,
  inventory,
  onBack,
  onOpenDailySheet,
  onOpenProduction,
  onInventoryChanged,
  onOpenAddStock,
  onOpenAddCategory,
  onEditCategory,
  onDeleteCategory,
  onOpenAddSizes,
  onEditItem,
  onDeleteItem,
  onDeleteAllItems,
  onViewHistory,
}) {
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'delete-qty' | 'add-manual'
  const [search, setSearch] = useState('');
  const [expandAll, setExpandAll] = useState(true);
  const [collapsedCats, setCollapsedCats] = useState({});
  const canAddItems = hasTaskPermission(user, 'INVENTORY_ADD');
  const canEditItems = hasTaskPermission(user, 'INVENTORY_EDIT');

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map();

    for (const c of categories || []) {
      map.set(c.name.toLowerCase(), { category: c, items: [] });
    }
    for (const item of inventory || []) {
      const key = (item.category || 'Uncategorized').toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          category: { id: null, name: item.category || 'Uncategorized' },
          items: [],
        });
      }
      map.get(key).items.push(item);
    }

    const list = [];
    for (const g of map.values()) {
      const matchingItems = !q
        ? g.items
        : g.items.filter(
            (i) =>
              i.itemName.toLowerCase().includes(q) ||
              (i.category || '').toLowerCase().includes(q)
          );
      if (!q || g.category.name.toLowerCase().includes(q) || matchingItems.length > 0) {
        list.push({ category: g.category, items: q && !g.category.name.toLowerCase().includes(q) ? matchingItems : g.items });
      }
    }
    return list;
  }, [categories, inventory, search]);

  const toggleExpandAll = (checked) => {
    setExpandAll(checked);
    const next = {};
    if (!checked) {
      for (const g of groups) next[g.category.name] = true;
    }
    setCollapsedCats(next);
  };

  const toggleCategory = (catName) => {
    setCollapsedCats((prev) => ({ ...prev, [catName]: !prev[catName] }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[24px] font-bold text-[#223354]">Godown Stock Status</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenDailySheet && (
            <button
              type="button"
              onClick={onOpenDailySheet}
              className="h-[38px] px-3.5 bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              Daily Sheet (Excel)
            </button>
          )}
          {onOpenProduction && (
            <button
              type="button"
              onClick={onOpenProduction}
              className="h-[38px] px-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              Production
            </button>
          )}
          <ExportActionButtons
            onExcel={async () => {
              const pad = (n) => String(n).padStart(2, '0');
              const d = new Date();
              const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
              try {
                const dailySheet = await apiRequest(`/api/company/godown-daily?date=${encodeURIComponent(today)}`);
                if (dailySheet && Array.isArray(dailySheet.sections) && dailySheet.sections.length > 0) {
                  await exportDailyStockExcel(dailySheet, today, inventory || []);
                  return;
                }
              } catch {
                // Fallback to full godown status workbook when daily sheet is unavailable/restricted
              }
              await exportFullGodownStatusExcel(inventory || [], today);
            }}
            onPdf={() => {
              const list = inventory || [];
              const totAvail = list.reduce((s, i) => s + Number(i.availableQty || 0), 0);
              const totRun = list.reduce((s, i) => s + Number(i.issuedQty || 0), 0);
              const totHired = list.reduce((s, i) => s + Number(i.hiredQty || 0), 0);
              const totLost = list.reduce((s, i) => s + Number(i.lostQty || 0), 0);
              const totSold = list.reduce((s, i) => s + Number(i.soldQty || 0), 0);
              const totAll = totAvail + totRun + totLost;
              return exportPrintPdf(
                'Godown Stock & Running Material Status',
                ['Category', 'Item Name', 'Total Stock', 'Godown Available', 'Running Material', 'Hired', 'Lost', 'Sold'],
                [
                  ...list.map((i) => [
                    i.category,
                    i.itemName,
                    Number(i.availableQty || 0) + Number(i.issuedQty || 0) + Number(i.lostQty || 0),
                    Number(i.availableQty || 0),
                    Number(i.issuedQty || 0),
                    Number(i.hiredQty || 0),
                    Number(i.lostQty || 0),
                    Number(i.soldQty || 0),
                  ]),
                  ['TOTAL', 'GODOWN + RUNNING MATERIAL', totAll, totAvail, totRun, totHired, totLost, totSold],
                ]
              );
            }}
          />

          {activeTab === 'items' && (
            <>
              <input
                type="text"
                placeholder="Search (Ctrl+F)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[4px] w-44 sm:w-52 focus:outline-none focus:border-[#2c4762]"
              />

              {onDeleteAllItems && (
                <button
                  type="button"
                  disabled={(inventory || []).length === 0}
                  onClick={onDeleteAllItems}
                  className="h-[40px] px-3.5 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete All
                </button>
              )}

              {canAddItems && onOpenAddStock && (
                <button
                  type="button"
                  onClick={() => onOpenAddStock('')}
                  className="h-[40px] px-4 bg-[#1976d2] hover:bg-[#1565c0] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={15} />
                  QUANTITY
                </button>
              )}

              {canAddItems && onOpenAddCategory && (
                <button
                  type="button"
                  aria-label="Add category (Ctrl+N)"
                  onClick={onOpenAddCategory}
                  className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={15} />
                  ADD
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Godown Stock Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('items')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'items'
              ? 'bg-[#0b2c59] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-[#223354] hover:bg-slate-50'
          }`}
        >
          All Stock Items ({(inventory || []).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('delete-qty')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'delete-qty'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
          }`}
        >
          Delete All Qty (Qty Only)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('add-manual')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'add-manual'
              ? 'bg-[#2ea043] text-white shadow-sm'
              : 'bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50'
          }`}
        >
          + Add Items Manually
        </button>
      </div>

      {activeTab === 'delete-qty' && (
        <DeleteAllQtyTab
          user={user}
          inventory={inventory}
          onInventoryChanged={onInventoryChanged}
        />
      )}

      {activeTab === 'add-manual' && (
        <AddItemsManuallyTab
          user={user}
          categories={categories}
          inventory={inventory}
          onInventoryChanged={onInventoryChanged}
        />
      )}

      {activeTab === 'items' && (
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[12px] font-bold uppercase tracking-wide">
                <th className="px-4 py-2 border-r border-white/25">ITEM NAME</th>
                <th className="px-4 py-2 text-right border-r border-white/25">TOTAL</th>
                <th className="px-4 py-2 text-right border-r border-white/25">AVAILABLE</th>
                <th className="px-4 py-2 text-right border-r border-white/25">ISSUED</th>
                <th className="px-4 py-2 text-right border-r border-white/25">HIRED</th>
                <th className="px-4 py-2 text-right border-r border-white/25">LOST</th>
                <th className="px-4 py-2 text-right border-r border-white/25">SOLD</th>
                <th className="px-4 py-2 text-right">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expandAll}
                      onChange={(e) => toggleExpandAll(e.target.checked)}
                      className="w-4 h-4 accent-[#1976d2]"
                    />
                    <span>EXPAND ALL</span>
                  </label>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {groups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 text-sm">
                    No categories or stock items added yet. Click &quot;+ ADD&quot; to create a category.
                  </td>
                </tr>
              ) : (
                groups.map(({ category, items }) => {
                  const isCollapsed = Boolean(collapsedCats[category.name]);
                  return (
                    <React.Fragment key={category.name}>
                      {/* Category Accordion Parent Row */}
                      <tr className="bg-slate-50/80 font-bold">
                        <td className="px-4 py-2.5 text-[#223354]" colSpan={7}>
                          {category.name}
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            ({items.length} sizes)
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                          {category.id && canEditItems && onEditCategory && (
                            <button
                              type="button"
                              title="Edit Category"
                              aria-label="Edit Category"
                              onClick={() => onEditCategory(category)}
                              className="w-7 h-7 rounded-full bg-[#1976d2] text-white inline-flex items-center justify-center cursor-pointer hover:bg-[#1565c0]"
                            >
                              <Edit2 size={13} />
                            </button>
                          )}
                          {canAddItems && onOpenAddSizes && (
                            <button
                              type="button"
                              title={`Add a new size under ${category.name}`}
                              aria-label={`Add a new size under ${category.name}`}
                              onClick={() => onOpenAddSizes(category)}
                              className="w-7 h-7 rounded-full bg-[#2ea043] text-white inline-flex items-center justify-center cursor-pointer hover:bg-[#27893a]"
                            >
                              <Plus size={14} />
                            </button>
                          )}
                          {category.id && onDeleteCategory && (
                            <button
                              type="button"
                              title="Delete Category"
                              aria-label="Delete Category"
                              onClick={() => onDeleteCategory(category.id)}
                              className="w-7 h-7 rounded-full bg-red-600 text-white inline-flex items-center justify-center cursor-pointer hover:bg-red-700"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            title={isCollapsed ? 'Expand' : 'Collapse'}
                            onClick={() => toggleCategory(category.name)}
                            className="w-7 h-7 rounded-full bg-[#1976d2]/15 text-[#1976d2] inline-flex items-center justify-center cursor-pointer"
                          >
                            {isCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                          </button>
                        </td>
                      </tr>

                      {/* Child Size Rows */}
                      {!isCollapsed &&
                        items.map((item) => {
                          const total = item.availableQty + item.issuedQty + item.lostQty;
                          return (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="pl-8 pr-4 py-2.5">
                                <span className="font-semibold">{item.itemName}</span>
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-mono">
                                  #{item.id}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-semibold">{total}</td>
                              <td className="px-4 py-2.5 text-right font-bold text-[#2e7d32]">{item.availableQty}</td>
                              <td className="px-4 py-2.5 text-right font-semibold">{item.issuedQty}</td>
                              <td className="px-4 py-2.5 text-right text-indigo-700">{item.hiredQty}</td>
                              <td className="px-4 py-2.5 text-right text-red-600">{item.lostQty}</td>
                              <td className="px-4 py-2.5 text-right text-slate-500">{item.soldQty || 0}</td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  title="View Rental History"
                                  aria-label="View Rental History"
                                  onClick={() => onViewHistory(item)}
                                  className="w-7 h-7 rounded border border-blue-200 text-[#1976d2] inline-flex items-center justify-center cursor-pointer hover:bg-blue-50"
                                >
                                  <Clock size={13} />
                                </button>
                                {canAddItems && onOpenAddStock && (
                                  <button
                                    type="button"
                                    title="Add Stock (Purchase / Opening / Adjustment)"
                                    aria-label="Add Stock (Purchase / Opening / Adjustment)"
                                    onClick={() => onOpenAddStock(item.id)}
                                    className="w-7 h-7 rounded border border-green-300 text-[#2ea043] inline-flex items-center justify-center cursor-pointer hover:bg-green-50"
                                  >
                                    <Plus size={14} />
                                  </button>
                                )}
                                {canEditItems && onEditItem && (
                                  <button
                                    type="button"
                                    title="Edit Item"
                                    aria-label="Edit Item"
                                    onClick={() => onEditItem(item)}
                                    className="w-7 h-7 rounded border border-slate-300 text-[#2c4762] inline-flex items-center justify-center cursor-pointer hover:bg-slate-100"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                )}
                                {onDeleteItem && (
                                  <button
                                    type="button"
                                    title="Delete Item"
                                    aria-label="Delete Item"
                                    onClick={() => onDeleteItem(item.id)}
                                    className="w-7 h-7 rounded border border-red-200 text-red-600 inline-flex items-center justify-center cursor-pointer hover:bg-red-50"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. ITEM HISTORY SUB-PAGE (/stock/items/history/<id>)
 * ==========================================================================*/
export function ItemHistoryView({
  historyData,
  onBack,
  onOpenAddStock,
  onDeleteStockTx,
}) {
  const [preset, setPreset] = useState('Last 3 Months');
  const range = useMemo(() => computeDateRange(preset), [preset]);
  const item = historyData?.item;

  const filteredRows = useMemo(() => {
    const list = historyData?.rows || [];
    return list.filter((r) => {
      const d = (r.dateTime || '').slice(0, 10);
      return (!range.from || d >= range.from) && (!range.to || d <= range.to);
    });
  }, [historyData, range]);

  if (!item) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[24px] font-bold text-[#223354]">Item History - {item.itemName}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ExportActionButtons
            onExcel={() =>
              exportCsv(
                `item-history-${item.id}.csv`,
                ['Transaction', 'Date Time', 'Out', 'In', 'Lost'],
                filteredRows.map((r) => [r.label, r.dateTime, r.outQty, r.inQty, r.lostQty])
              )
            }
            onPdf={() =>
              exportPrintPdf(
                `Item History - ${item.itemName}`,
                ['Transaction', 'Date Time', 'Out', 'In', 'Lost'],
                filteredRows.map((r) => [r.label, new Date(r.dateTime).toLocaleString('en-IN'), r.outQty, r.inQty, r.lostQty])
              )
            }
          />
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            {DATE_PRESETS.filter((p) => p !== 'Custom').map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onOpenAddStock(item.id)}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            ADD STOCK
          </button>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#e8f5e9] to-[#c8e6c9] border border-[#a5d6a7]">
          <div className="text-[11px] font-bold uppercase text-[#1b5e20]">AVAILABLE (AS OF TODAY)</div>
          <div className="text-2xl font-extrabold text-[#1b5e20] mt-1">{item.availableQty}</div>
        </div>
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#e3f2fd] to-[#bbdefb] border border-[#90caf9]">
          <div className="text-[11px] font-bold uppercase text-[#0d47a1]">ISSUED (AS OF TODAY)</div>
          <div className="text-2xl font-extrabold text-[#0d47a1] mt-1">{item.issuedQty}</div>
        </div>
        <div className="rounded-[6px] p-4 bg-gradient-to-br from-[#f3e5f5] to-[#e1bee7] border border-[#ce93d8]">
          <div className="text-[11px] font-bold uppercase text-[#4a148c]">HIRED (AS OF TODAY)</div>
          <div className="text-2xl font-extrabold text-[#4a148c] mt-1">{item.hiredQty}</div>
        </div>
      </div>

      {/* Subheader + 3 Pill Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold text-[#223354]">
          Transactions ({formatDMY(range.from)} - {formatDMY(range.to)})
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-800">
            LOST {historyData?.lostCount ?? 0}
          </span>
          <span className="px-3 py-1 rounded-full bg-green-100 text-green-800">
            PURCHASE {historyData?.purchaseCount ?? 0}
          </span>
          <span className="px-3 py-1 rounded-full bg-slate-200 text-slate-700">
            SCRAP {historyData?.scrapCount ?? 0}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="h-[44px] bg-[#2c4762] text-white text-[12px] font-bold uppercase tracking-wide">
              <th className="px-4 py-2 border-r border-white/25">TRANSACTION</th>
              <th className="px-4 py-2 border-r border-white/25">DATE TIME</th>
              <th className="px-4 py-2 text-right border-r border-white/25">OUT</th>
              <th className="px-4 py-2 text-right border-r border-white/25">IN</th>
              <th className="px-4 py-2 text-right border-r border-white/25">LOST</th>
              <th className="px-4 py-2 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                  No transactions in this range.
                </td>
              </tr>
            ) : (
              filteredRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold">{r.label}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    {new Date(r.dateTime).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-amber-700">{r.outQty}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-green-700">{r.inQty}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-red-600">{r.lostQty}</td>
                  <td className="px-4 py-2.5 text-right">
                    {r.sourceType === 'STOCK' ? (
                      <button
                        type="button"
                        onClick={() => onDeleteStockTx(r.rawId)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        title="Delete Stock Entry"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. PARTY WISE PENDING ITEMS (/charts/sites-stock-summary)
 * ==========================================================================*/
export function SitesStockSummaryView({ rows, onBack }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter(
      (r) =>
        r.siteName.toLowerCase().includes(q) ||
        r.partyName.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q)
    );
  }, [rows, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[24px] font-bold text-[#223354]">Party Wise Pending Items</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ExportActionButtons
            onExcel={() => {
              const totIssued = filtered.reduce((s, r) => s + Number(r.issuedQty || 0), 0);
              const totRecv = filtered.reduce((s, r) => s + Number(r.receivedQty || 0), 0);
              const totLost = filtered.reduce((s, r) => s + Number(r.lostQty || 0), 0);
              const totBal = filtered.reduce((s, r) => s + Number(r.balanceQty || 0), 0);
              const totWt = Math.round(filtered.reduce((s, r) => s + Number(r.totalWeightKg || 0), 0) * 100) / 100;
              const totVal = Math.round(filtered.reduce((s, r) => s + Number(r.totalValue || 0), 0) * 100) / 100;
              exportCsv(
                'party-wise-pending-items.csv',
                ['S.N.', 'Site (ID)', 'Item', 'Issued (PCS)', 'Received (PCS)', 'Lost (PCS)', 'Balance (PCS)', 'Weight (KG)', 'Value (₹)'],
                [
                  ...filtered.map((r, i) => [
                    i + 1,
                    `(${r.siteNumber || r.siteId}) ${r.siteName} - ${r.partyName}`,
                    r.itemName,
                    r.issuedQty,
                    r.receivedQty,
                    r.lostQty,
                    r.balanceQty,
                    r.totalWeightKg,
                    r.totalValue,
                  ]),
                  ['', 'TOTAL (PCS / KG)', '', totIssued, totRecv, totLost, totBal, totWt, totVal],
                ]
              );
            }}
            onPdf={() => {
              const totIssued = filtered.reduce((s, r) => s + Number(r.issuedQty || 0), 0);
              const totRecv = filtered.reduce((s, r) => s + Number(r.receivedQty || 0), 0);
              const totLost = filtered.reduce((s, r) => s + Number(r.lostQty || 0), 0);
              const totBal = filtered.reduce((s, r) => s + Number(r.balanceQty || 0), 0);
              const totWt = Math.round(filtered.reduce((s, r) => s + Number(r.totalWeightKg || 0), 0) * 100) / 100;
              const totVal = Math.round(filtered.reduce((s, r) => s + Number(r.totalValue || 0), 0) * 100) / 100;
              exportPrintPdf(
                `Party Wise Pending Items (Total Qty: ${totBal.toLocaleString('en-IN')} PCS | Total Wt: ${totWt.toLocaleString('en-IN')} KG)`,
                ['S.N.', 'Site (ID)', 'Item', 'Issued (PCS)', 'Received (PCS)', 'Lost (PCS)', 'Balance (PCS)', 'Weight (KG)', 'Value'],
                [
                  ...filtered.map((r, i) => [
                    i + 1,
                    `(${r.siteNumber || r.siteId}) ${r.siteName} - ${r.partyName}`,
                    r.itemName,
                    r.issuedQty,
                    r.receivedQty,
                    r.lostQty,
                    r.balanceQty,
                    `${r.totalWeightKg} kg`,
                    `₹${Number(r.totalValue || 0).toLocaleString('en-IN')}`,
                  ]),
                  ['', 'TOTAL (PCS / KG)', '', totIssued, totRecv, totLost, totBal, `${totWt.toLocaleString('en-IN')} kg`, `₹${totVal.toLocaleString('en-IN')}`],
                ]
              );
            }}
          />
          <input
            type="text"
            placeholder="Search (Ctrl+F)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#2c4762]"
          />
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">S.N.</th>
                <th className="px-4 py-2 border-r border-white/25">Site (ID)</th>
                <th className="px-4 py-2 border-r border-white/25">Item</th>
                <th className="px-4 py-2 border-r border-white/25">Issued</th>
                <th className="px-4 py-2 border-r border-white/25">Received</th>
                <th className="px-4 py-2 border-r border-white/25">Lost</th>
                <th className="px-4 py-2 border-r border-white/25">Balance</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Weight</th>
                <th className="px-4 py-2 text-right">Value</th>
              </tr>
            </thead>
            {filtered.length > 0 && (
              <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                {filtered.map((r, i) => (
                  <tr key={`${r.siteId}-${r.itemName}-${i}`} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold">
                        ({r.siteNumber || r.siteId}) {r.siteName}
                      </div>
                      <div className="text-xs text-slate-500">{r.partyName}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.itemName}</td>
                    <td className="px-4 py-3">{r.issuedQty}</td>
                    <td className="px-4 py-3">{r.receivedQty}</td>
                    <td className="px-4 py-3 text-red-600">{r.lostQty}</td>
                    <td className="px-4 py-3 font-bold text-[#1565c0]">{r.balanceQty}</td>
                    <td className="px-4 py-3 text-right">{r.totalWeightKg} kg</td>
                    <td className="px-4 py-3 text-right font-bold">
                      ₹{Number(r.totalValue || 0).toLocaleString('en-IN')}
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
