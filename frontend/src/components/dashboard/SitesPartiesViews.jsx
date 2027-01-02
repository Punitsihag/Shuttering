import React, { useMemo, useState } from 'react';
import { exportBrandedPdf, exportPartiesExcel, exportPartiesPdf } from '../../utils/exportUtils';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  MapPin,
  Plus,
  Search,
  Settings,
  Table2,
  Trash2,
} from 'lucide-react';

const DEFAULT_QUOTATION_MESSAGE =
  'Enclosed is our most competitive quotation for load-tested scaffolding components on hire. Transparent rates + GST, guaranteed availability, and pre-dispatch quality verification. Kindly confirm tenure and quantities so we can block the material.';

function evalFormula(formula, rowValues) {
  if (!formula || !formula.trim()) return '';
  try {
    let expr = formula.trim();
    // Replace c1, c2, ... with numeric rowValues[0], rowValues[1], ...
    expr = expr.replace(/c(\d+)/gi, (_, idxStr) => {
      const idx = parseInt(idxStr, 10) - 1;
      const val = parseFloat(rowValues[idx]);
      return Number.isFinite(val) ? String(val) : '0';
    });
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) return '';
    // Safe arithmetic evaluation via Function after strict character whitelist
    const result = new Function(`return (${expr})`)();
    return Number.isFinite(result) ? Number(result.toFixed(2)) : '';
  } catch {
    return '';
  }
}

/* ============================================================================
 * 1. SITES VIEW (Sites Alt+F2 — /dashboard/current-account)
 * ==========================================================================*/
export function SitesView({
  sites,
  siteTab,
  setSiteTab,
  siteSearch,
  setSiteSearch,
  siteSearchRef,
  onOpenNewSite,
  onEditSite,
  onDeleteSite,
  onDeleteAllSites,
  onQuickAction,
  onChangeStatus,
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(100);
  const [page, setPage] = useState(0);

  // Filter popover state
  const [draftFilter, setDraftFilter] = useState({
    sortBy: 'UPDATE_DATE',
    paymentActivity: 'ALL',
    issueActivity: 'ALL',
    minDue: '',
    minItems: '',
  });
  const [appliedFilter, setAppliedFilter] = useState({
    sortBy: 'UPDATE_DATE',
    paymentActivity: 'ALL',
    issueActivity: 'ALL',
    minDue: '',
    minItems: '',
  });

  const tabSites = useMemo(() => {
    const now = Date.now();
    const daysMs = (d) => d * 86400000;
    const thresholdDays = (code) =>
      ({ '15D': 15, '30D': 30, '45D': 45, '2M': 60, '3M': 90 }[code] || 0);

    let list = sites.filter((s) => s.status === siteTab);

    const q = siteSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.siteName.toLowerCase().includes(q) ||
          s.partyName.toLowerCase().includes(q) ||
          String(s.siteNumber || s.id).includes(q)
      );
    }

    if (appliedFilter.paymentActivity !== 'ALL') {
      const minGap = daysMs(thresholdDays(appliedFilter.paymentActivity));
      list = list.filter((s) => {
        if (!s.lastPaymentAt) return true;
        return now - new Date(s.lastPaymentAt).getTime() >= minGap;
      });
    }

    if (appliedFilter.issueActivity !== 'ALL') {
      const minGap = daysMs(thresholdDays(appliedFilter.issueActivity));
      list = list.filter((s) => {
        const ts = s.lastActivityAt || s.updatedAt;
        if (!ts) return true;
        return now - new Date(ts).getTime() >= minGap;
      });
    }

    if (appliedFilter.minDue !== '' && Number(appliedFilter.minDue) > 0) {
      list = list.filter((s) => Number(s.balanceDue || 0) >= Number(appliedFilter.minDue));
    }

    if (appliedFilter.minItems !== '' && Number(appliedFilter.minItems) > 0) {
      list = list.filter((s) => Number(s.pendingQty || 0) >= Number(appliedFilter.minItems));
    }

    list = [...list].sort((a, b) => {
      if (appliedFilter.sortBy === 'SITE_NUMBER') {
        return Number(a.siteNumber || a.id || 0) - Number(b.siteNumber || b.id || 0);
      }
      if (appliedFilter.sortBy === 'CUSTOMER_NAME') {
        return String(a.partyName || '').localeCompare(String(b.partyName || ''), undefined, { numeric: true, sensitivity: 'base' });
      }
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    });

    return list;
  }, [sites, siteTab, siteSearch, appliedFilter]);

  const totalDue = tabSites.reduce((sum, s) => sum + Number(s.balanceDue || 0), 0);
  const headingLabel =
    siteTab === 'CURRENT'
      ? `${tabSites.length} Open Sites`
      : siteTab === 'CLOSED'
      ? `${tabSites.length} Closed Sites`
      : `${tabSites.length} Defaulter Sites`;

  const paginated = tabSites.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const handleExportPdf = () => {
    const totalPcs = tabSites.reduce((sum, s) => sum + Number(s.pendingQty || 0), 0);
    const totalWt = Math.round(tabSites.reduce((sum, s) => sum + Number(s.pendingWeightKg || 0), 0) * 100) / 100;
    exportBrandedPdf(
      `${headingLabel} — Total Due: ₹${totalDue.toLocaleString('en-IN')} | Total Qty: ${totalPcs.toLocaleString('en-IN')} PCS | Total Wt: ${totalWt.toLocaleString('en-IN')} KG`,
      ['(Site No) Site Address', 'Updated', 'Type', 'Total Due', 'Qty (PCS)', 'Weight (KG)'],
      [
        ...tabSites.map((s) => [
          `(${s.siteNumber || s.id}) ${s.siteName} - ${s.partyName}`,
          s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('en-IN') : '',
          s.rentalType || '',
          `₹${Number(s.balanceDue || 0).toLocaleString('en-IN')}`,
          Number(s.pendingQty || 0),
          Number(s.pendingWeightKg || 0).toFixed(2),
        ]),
        [
          'TOTAL (PCS / KG)',
          '',
          '',
          `₹${totalDue.toLocaleString('en-IN')}`,
          totalPcs,
          `${totalWt.toLocaleString('en-IN')} kg`,
        ],
      ]
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled
            aria-label="Back"
            className="w-9 h-9 rounded-full bg-black/12 text-black/26 flex items-center justify-center cursor-default"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="flex items-baseline flex-wrap gap-1.5">
            <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">{headingLabel}</h1>
            <span className="text-[14px] font-normal pl-[4.5px]" style={{ color: 'crimson' }}>
              Total Due: ₹{totalDue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative">
          <button
            type="button"
            title="Filter & Sort Sites"
            aria-label="Filter Sites"
            onClick={() => setFilterOpen((p) => !p)}
            className="w-[34px] h-[34px] rounded-full bg-black text-white flex items-center justify-center p-2 cursor-pointer hover:bg-neutral-800"
          >
            <Filter size={16} />
          </button>
          {siteTab === 'CURRENT' && (
            <button
              type="button"
              title="Export Accounts PDF"
              aria-label="Export PDF"
              onClick={handleExportPdf}
              className="w-[34px] h-[34px] rounded-full bg-[#1976d2] text-white flex items-center justify-center p-2 cursor-pointer hover:bg-[#1565c0]"
            >
              <FileText size={16} />
            </button>
          )}

          <input
            ref={siteSearchRef}
            type="text"
            placeholder="Search (Ctrl+F)"
            value={siteSearch}
            onChange={(e) => {
              setSiteSearch(e.target.value);
              setPage(0);
            }}
            className="px-[14px] py-[8.5px] text-[15px] bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#314d67]"
          />

          {onDeleteAllSites && (
            <button
              type="button"
              disabled={(sites || []).length === 0}
              onClick={onDeleteAllSites}
              className="h-[41.5px] px-4 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 font-bold text-[13px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 size={15} />
              DELETE ALL
            </button>
          )}

          {onOpenNewSite && (
            <button
              type="button"
              aria-label="Add Site (Ctrl+N)"
              onClick={onOpenNewSite}
              className="w-[180px] h-[41.5px] bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-[14px] px-[20px] py-[8px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={16} />
              ADD NEW SITE
            </button>
          )}

          {/* Filter Popover */}
          {filterOpen && (
            <div className="absolute right-0 top-12 z-40 w-[92vw] max-w-[700px] bg-white rounded-md shadow-2xl border border-slate-200 p-5 text-[#223354]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="font-bold text-sm mb-2">Sort by</div>
                  {[
                    { value: 'UPDATE_DATE', label: 'Update Date (Default)' },
                    { value: 'SITE_NUMBER', label: 'Site(Account) Number' },
                    { value: 'CUSTOMER_NAME', label: 'Customer Name' },
                  ].map((opt) => (
                    <label key={opt.value} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="radio"
                        name="sortBy"
                        checked={draftFilter.sortBy === opt.value}
                        onChange={() => setDraftFilter((f) => ({ ...f, sortBy: opt.value }))}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <div className="font-bold text-sm mb-2">Filter by Payment Activity</div>
                  {[
                    { value: 'ALL', label: 'All (Default)' },
                    { value: '15D', label: 'No payment in last 15 days' },
                    { value: '30D', label: 'No payment in last 30 days' },
                    { value: '45D', label: 'No Payment in Last 45 days' },
                    { value: '2M', label: 'No payment in last 2 Months' },
                    { value: '3M', label: 'No Payment in Last 3 Months' },
                  ].map((opt) => (
                    <label key={opt.value} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentActivity"
                        checked={draftFilter.paymentActivity === opt.value}
                        onChange={() => setDraftFilter((f) => ({ ...f, paymentActivity: opt.value }))}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <div className="font-bold text-sm mb-2">Filter by Issue/Receive Activity</div>
                  {[
                    { value: 'ALL', label: 'All Accounts (Default)' },
                    { value: '15D', label: 'No activity in last 15 days' },
                    { value: '30D', label: 'No activity in last 30 days' },
                    { value: '45D', label: 'No activity in last 45 days' },
                    { value: '2M', label: 'No activity in last 2 Months' },
                    { value: '3M', label: 'No activity in last 3 Months' },
                  ].map((opt) => (
                    <label key={opt.value} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="radio"
                        name="issueActivity"
                        checked={draftFilter.issueActivity === opt.value}
                        onChange={() => setDraftFilter((f) => ({ ...f, issueActivity: opt.value }))}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <hr className="my-3 border-slate-200" />
              <div>
                <label className="block text-xs font-semibold mb-1">Minimum Due Amount (INR)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={draftFilter.minDue}
                  onChange={(e) => setDraftFilter((f) => ({ ...f, minDue: e.target.value }))}
                  placeholder="0"
                  className="w-56 px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>

              <hr className="my-3 border-slate-200" />
              <div>
                <label className="block text-xs font-semibold mb-1">Minimum balance items</label>
                <input
                  type="number"
                  min={0}
                  max={15000000}
                  value={draftFilter.minItems}
                  onChange={(e) => setDraftFilter((f) => ({ ...f, minItems: e.target.value }))}
                  placeholder="0"
                  className="w-56 px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>

              <hr className="my-3 border-slate-200" />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="px-4 py-1.5 rounded bg-[#ff1943] text-white text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const reset = {
                        sortBy: 'UPDATE_DATE',
                        paymentActivity: 'ALL',
                        issueActivity: 'ALL',
                        minDue: '',
                        minItems: '',
                      };
                      setDraftFilter(reset);
                      setAppliedFilter(reset);
                      setFilterOpen(false);
                    }}
                    className="px-4 py-1.5 rounded bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedFilter(draftFilter);
                      setPage(0);
                      setFilterOpen(false);
                    }}
                    className="px-4 py-1.5 rounded bg-[#37a239] text-white text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tab Bar + DataGrid */}
      <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden shadow-xs">
        <div className="bg-[#314d67] h-[48px] flex items-center">
          {['CURRENT', 'CLOSED', 'DEFAULTER'].map((t) => {
            const active = siteTab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setSiteTab(t);
                  setPage(0);
                }}
                className={`h-[48px] min-w-[90px] px-4 text-[14px] font-semibold uppercase tracking-wide border-b-2 transition cursor-pointer ${
                  active
                    ? 'text-white opacity-100 border-[#FF9800]'
                    : 'text-white opacity-60 hover:opacity-85 border-transparent'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[56px] bg-[#f9f9f9] text-[#1565c0] text-[14px] font-semibold border-b border-black/8">
                <th className="px-[10px]">(Site No)Site Address</th>
                <th className="px-[10px]">Updated</th>
                <th className="px-[10px]">Type</th>
                <th className="px-[10px]">Total Due</th>
                <th className="px-[10px]">Pcs</th>
                <th className="px-[10px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 text-sm">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="h-[180px] text-center text-slate-500 text-sm">
                    No rows
                  </td>
                </tr>
              ) : (
                paginated.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-[10px] py-3">
                      <div className="font-bold text-[#223354]">
                        ({s.siteNumber || s.id}) {s.siteName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.partyName} {s.addressLine2 ? `• ${s.addressLine2}` : ''}
                      </div>
                    </td>
                    <td className="px-[10px] py-3 text-xs text-slate-600">
                      {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="px-[10px] py-3 text-xs text-[#223354]">
                      <div>{s.rentalType}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.accountType === 'HIRE_IN' ? 'Hire In' : 'Rent Out'} • {s.gstMode}
                      </div>
                    </td>
                    <td className="px-[10px] py-3 font-bold" style={{ color: Number(s.balanceDue) > 0 ? 'crimson' : '#2e7d32' }}>
                      ₹{Number(s.balanceDue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-[10px] py-3 font-semibold text-[#223354]">
                      {s.pendingQty || 0}
                    </td>
                    <td className="px-[10px] py-3 text-right space-x-1 whitespace-nowrap">
                      {onQuickAction && (
                        <>
                          <button
                            type="button"
                            onClick={() => onQuickAction(s.id, 'challan-issue')}
                            className="px-2 py-1 rounded bg-blue-50 text-[#1565c0] text-xs font-bold cursor-pointer hover:bg-blue-100"
                          >
                            Issue
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAction(s.id, 'challan-receive')}
                            className="px-2 py-1 rounded bg-green-50 text-[#2e7d32] text-xs font-bold cursor-pointer hover:bg-green-100"
                          >
                            Receive
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAction(s.id, 'invoice')}
                            className="px-2 py-1 rounded bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer hover:bg-amber-100"
                          >
                            Bill
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAction(s.id, 'payment')}
                            className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer hover:bg-emerald-100"
                          >
                            Pay
                          </button>
                        </>
                      )}
                      {onChangeStatus ? (
                        <select
                          value={s.status}
                          onChange={(e) => onChangeStatus(s.id, e.target.value)}
                          className="px-1.5 py-1 border border-slate-300 rounded text-xs bg-white"
                        >
                          <option value="CURRENT">Current</option>
                          <option value="CLOSED">Closed</option>
                          <option value="DEFAULTER">Defaulter</option>
                        </select>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {s.status}
                        </span>
                      )}
                      {onEditSite && (
                        <button
                          type="button"
                          title="Edit Site"
                          onClick={() => onEditSite(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-[#0d2c54] text-xs font-bold cursor-pointer hover:bg-slate-200"
                        >
                          <Edit2 size={12} /> Edit
                        </button>
                      )}
                      {onDeleteSite && (
                        <button
                          type="button"
                          title="Delete Site"
                          onClick={() => onDeleteSite(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer hover:bg-red-100"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* DataGrid Pagination Footer */}
        <div className="px-4 py-2.5 border-t border-black/8 flex items-center justify-end gap-6 text-xs text-slate-600">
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
            {tabSites.length === 0
              ? '0–0 of 0'
              : `${page * rowsPerPage + 1}–${Math.min((page + 1) * rowsPerPage, tabSites.length)} of ${tabSites.length}`}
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
              disabled={(page + 1) * rowsPerPage >= tabSites.length}
              onClick={() => setPage((p) => p + 1)}
              className="p-1 rounded disabled:opacity-30 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. PARTIES VIEW (Parties Alt+F3 — /management/customers)
 * ==========================================================================*/
function resolvePartyStatusValue(p) {
  const raw = String(p?.status || '').trim().toUpperCase();
  if (raw === 'INTERNAL_BRANCH' || raw === 'INACTIVE' || raw === 'ACTIVE') return raw;
  return p?.active === false ? 'INACTIVE' : 'ACTIVE';
}

export function PartiesView({
  parties = [],
  sites = [],
  logoUrl,
  onBack,
  onOpenAddParty,
  onEditParty,
  onDeleteParty,
  onDeleteAllParties,
  onTogglePartyStatus,
  onAddSiteForParty,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | ACTIVE | INACTIVE | INTERNAL_BRANCH
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [page, setPage] = useState(0);
  const [expandedPartyIds, setExpandedPartyIds] = useState({});

  const sitesByParty = useMemo(() => {
    const byId = new Map();
    const byName = new Map();
    (sites || []).forEach((s) => {
      if (s?.partyId != null) {
        const k = String(s.partyId);
        if (!byId.has(k)) byId.set(k, []);
        byId.get(k).push(s);
      } else if (s?.partyName) {
        const nk = String(s.partyName).trim().toLowerCase();
        if (!byName.has(nk)) byName.set(nk, []);
        byName.get(nk).push(s);
      }
    });
    return (p) => {
      const list = [];
      const seen = new Set();
      const pushList = (arr) => {
        (arr || []).forEach((s) => {
          const key = s?.id != null ? `id:${s.id}` : `n:${s?.siteName || ''}:${s?.addressLine2 || ''}`;
          if (seen.has(key)) return;
          seen.add(key);
          list.push(s);
        });
      };
      if (p?.id != null) pushList(byId.get(String(p.id)));
      const nk = String(p?.name || '').trim().toLowerCase();
      if (nk) pushList(byName.get(nk));
      return list;
    };
  }, [sites]);

  const counts = useMemo(() => {
    const total = parties.length;
    let active = 0;
    let inactive = 0;
    let internalBranch = 0;
    parties.forEach((p) => {
      const st = resolvePartyStatusValue(p);
      if (st === 'INTERNAL_BRANCH') internalBranch += 1;
      else if (st === 'INACTIVE') inactive += 1;
      else active += 1;
    });
    return { total, active, inactive, internalBranch };
  }, [parties]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parties.filter((p) => {
      const st = resolvePartyStatusValue(p);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!q) return true;
      const partySites = sitesByParty(p);
      const siteText = partySites.map((s) => `${s.siteName || ''} ${s.addressLine2 || ''}`).join(' ').toLowerCase();
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        (p.gstin || '').toLowerCase().includes(q) ||
        (p.billingAddress || p.address || '').toLowerCase().includes(q) ||
        siteText.includes(q)
      );
    });
  }, [parties, search, statusFilter, sitesByParty]);

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const toggleExpand = (id) => {
    setExpandedPartyIds((prev) => ({ ...prev, [id]: !prev[id] }));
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
          <div>
            <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">
              {counts.total} Parties
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs font-semibold">
              <span className="text-emerald-700">{counts.active} Active</span>
              <span className="text-slate-300">&bull;</span>
              <span className="text-rose-700">{counts.inactive} Inactive</span>
              <span className="text-slate-300">&bull;</span>
              <span className="text-indigo-700">{counts.internalBranch} Internal Branch</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            title="Download Parties Excel (.xlsx)"
            aria-label="Download Parties Excel"
            onClick={() => exportPartiesExcel(filtered, statusFilter, sites)}
            className="h-[40px] px-3.5 bg-[#15803d] hover:bg-[#166534] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={15} />
            Excel
          </button>
          <button
            type="button"
            title="Download Parties PDF"
            aria-label="Download Parties PDF"
            onClick={() => exportPartiesPdf(filtered, statusFilter, logoUrl, sites)}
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
            className="px-[14px] py-[8.5px] text-[15px] bg-white border border-slate-300 rounded-[4px] w-44 sm:w-52 focus:outline-none focus:border-[#314d67]"
          />
          {onDeleteAllParties && (
            <button
              type="button"
              disabled={(parties || []).length === 0}
              onClick={onDeleteAllParties}
              className="h-[41.5px] px-3.5 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 font-bold text-[13px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 size={15} />
              DELETE ALL
            </button>
          )}
          {onOpenAddParty && (
            <button
              type="button"
              aria-label="Add Party (Ctrl+N)"
              onClick={onOpenAddParty}
              className="h-[41.5px] bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-[14px] px-[18px] py-[8px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={16} />
              ADD PARTY
            </button>
          )}
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'ALL', label: `All (${counts.total})`, activeCls: 'bg-[#0b2c59] text-white' },
          { id: 'ACTIVE', label: `Active (${counts.active})`, activeCls: 'bg-emerald-600 text-white' },
          { id: 'INACTIVE', label: `Inactive (${counts.inactive})`, activeCls: 'bg-rose-600 text-white' },
          { id: 'INTERNAL_BRANCH', label: `Internal Branch (${counts.internalBranch})`, activeCls: 'bg-indigo-600 text-white' },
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

      <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[52px] bg-[#314d67] text-white text-[13px] font-semibold">
                <th className="px-3 py-2 border-r border-[#cccccc]/40 text-center w-[70px]">SR. NO.</th>
                <th className="px-4 py-2 border-r border-[#cccccc]/40">Party Name</th>
                <th className="px-3 py-2 border-r border-[#cccccc]/40 text-center w-[155px]">Status</th>
                <th className="px-4 py-2 border-r border-[#cccccc]/40">Billing Address</th>
                <th className="px-4 py-2 border-r border-[#cccccc]/40">Site Addresses</th>
                {(onEditParty || onDeleteParty || onAddSiteForParty) && <th className="px-4 py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {paginated.length > 0 ? paginated.map((p, idx) => {
                const srNo = page * rowsPerPage + idx + 1;
                const status = resolvePartyStatusValue(p);
                const isInactive = status === 'INACTIVE';
                const partySites = sitesByParty(p);
                const isExpanded = Boolean(expandedPartyIds[p.id]);
                const selectCls =
                  status === 'INTERNAL_BRANCH'
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : isInactive
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                return (
                <tr key={p.id} className={!isInactive ? 'hover:bg-slate-50' : 'bg-slate-50/80 text-slate-500 hover:bg-slate-100/70'}>
                  <td className="px-3 py-3 text-center font-mono text-xs font-bold">
                    {srNo}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      {p.gstRegistrationType === 'UNREGISTERED'
                        ? 'Unregistered (URP)'
                        : p.gstin || 'Registered'}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center whitespace-nowrap">
                    {onTogglePartyStatus ? (
                      <select
                        aria-label={`Status for ${p.name}`}
                        value={status}
                        onChange={(e) => onTogglePartyStatus(p, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer focus:outline-none ${selectCls}`}
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="INTERNAL_BRANCH">Internal Branch</option>
                      </select>
                    ) : (
                      <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${selectCls}`}>
                        {status === 'INTERNAL_BRANCH' ? 'Internal Branch' : isInactive ? 'Inactive' : 'Active'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {[p.billingAddress || p.address, p.billingAddressLine2, p.place, p.state, p.pincode]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 min-w-[200px]">
                    {partySites.length === 0 ? (
                      <span className="text-slate-400">No site added yet</span>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5 min-w-0">
                            <MapPin size={13} className="text-blue-600 shrink-0 mt-0.5" />
                            <span className="font-medium break-words">
                              {[partySites[0].siteName || partySites[0].address, partySites[0].addressLine2]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          </div>
                          {partySites.length > 1 && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] hover:bg-blue-100 cursor-pointer"
                            >
                              {isExpanded ? 'Hide' : `+${partySites.length - 1} more`}
                              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                            </button>
                          )}
                        </div>
                        {isExpanded && partySites.slice(1).map((s, si) => (
                          <div key={s.id || si} className="flex items-start gap-1.5 pl-0.5 pt-1 border-t border-slate-100">
                            <MapPin size={12} className="text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-slate-600 break-words">
                              {[s.siteName || s.address, s.addressLine2].filter(Boolean).join(', ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  {(onEditParty || onDeleteParty || onAddSiteForParty) && (
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {onAddSiteForParty && (
                        <button
                          type="button"
                          onClick={() => onAddSiteForParty(p)}
                          title="Add another site address for this party"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-bold cursor-pointer hover:bg-emerald-100"
                        >
                          <Plus size={13} /> Site
                        </button>
                      )}
                      {onEditParty && (
                        <button
                          type="button"
                          onClick={() => onEditParty(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-[#1976d2] text-xs font-bold cursor-pointer hover:bg-blue-100"
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                      )}
                      {onDeleteParty && (
                        <button
                          type="button"
                          onClick={() => onDeleteParty(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer hover:bg-red-100"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </td>
                  )}
                </tr>
                );
              }) : (
                <tr>
                  <td colSpan={onEditParty || onDeleteParty || onAddSiteForParty ? 6 : 5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No parties found.
                  </td>
                </tr>
              )}
            </tbody>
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
  );
}

/* ============================================================================
 * 3. QUOTATIONS VIEW (+ Table Configurations + New Quotation Builder)
 * ==========================================================================*/
export function QuotationsView({
  quotations,
  tableConfigs,
  subMode, // 'list' | 'new' | 'configs'
  setSubMode,
  onBackToSites,
  onOpenCreateConfig,
  onDeleteConfig,
  onSaveQuotation,
  onCloneQuotation,
  onConvertAgreement,
  onDeleteQuotation,
}) {
  const [search, setSearch] = useState('');

  // New Quotation Form State
  const [qForm, setQForm] = useState({
    partyGstin: '',
    partyName: '',
    partyAddress: '',
    quotationDate: new Date().toISOString().slice(0, 10),
    quotationMessage: DEFAULT_QUOTATION_MESSAGE,
    labels: Array.from({ length: 8 }, () => ({ label: '', value: '' })),
    tables: [
      { configId: '', rows: [] },
      { configId: '', rows: [] },
      { configId: '', rows: [] },
    ],
    showGrandSum: true,
    bankAccountDetails: '',
    upiId: '',
    terms: '',
  });

  const filteredQuotations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return quotations;
    return quotations.filter(
      (item) =>
        item.quotationNumber.toLowerCase().includes(q) ||
        item.partyName.toLowerCase().includes(q)
    );
  }, [quotations, search]);

  const parsedConfigCols = (cfgId) => {
    const cfg = tableConfigs.find((c) => String(c.id) === String(cfgId));
    if (!cfg) return [];
    try {
      return JSON.parse(cfg.columnsJson);
    } catch {
      return [];
    }
  };

  const selectTableType = (slotIdx, cfgId) => {
    const cols = parsedConfigCols(cfgId);
    const initialRow = cols.map(() => '');
    setQForm((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) =>
        i === slotIdx ? { configId: cfgId, rows: cfgId ? [initialRow] : [] } : t
      ),
    }));
  };

  const addTableRow = (slotIdx) => {
    const cols = parsedConfigCols(qForm.tables[slotIdx].configId);
    setQForm((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) =>
        i === slotIdx ? { ...t, rows: [...t.rows, cols.map(() => '')] } : t
      ),
    }));
  };

  const updateTableCell = (slotIdx, rowIdx, colIdx, val) => {
    const cols = parsedConfigCols(qForm.tables[slotIdx].configId);
    setQForm((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) => {
        if (i !== slotIdx) return t;
        const nextRows = t.rows.map((r, rI) => {
          if (rI !== rowIdx) return r;
          const updated = r.map((cell, cI) => (cI === colIdx ? val : cell));
          // Re-evaluate last column formula if defined
          const lastIdx = cols.length - 1;
          if (lastIdx >= 0 && cols[lastIdx]?.formula) {
            updated[lastIdx] = String(evalFormula(cols[lastIdx].formula, updated));
          }
          return updated;
        });
        return { ...t, rows: nextRows };
      }),
    }));
  };

  const grandSum = useMemo(() => {
    let total = 0;
    for (const slot of qForm.tables) {
      if (!slot.configId) continue;
      for (const row of slot.rows) {
        const lastVal = parseFloat(row[row.length - 1]);
        if (Number.isFinite(lastVal)) total += lastVal;
      }
    }
    return Number(total.toFixed(2));
  }, [qForm.tables]);

  if (subMode === 'configs') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSubMode('list')}
              className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-[25px] font-bold text-[#223354]">Manage Table Configurations</h1>
          </div>

          <button
            type="button"
            onClick={onOpenCreateConfig}
            className="h-[41.5px] bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-[14px] px-5 rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            Add Configuration
          </button>
        </div>

        <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[40.4px] bg-[#314d67] text-white text-[13px] font-bold">
                <th className="px-4 py-2">Table Type Name</th>
                <th className="px-4 py-2">Columns</th>
                <th className="px-4 py-2">Column Definitions</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {tableConfigs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-[#223354]/70">
                    No table configurations yet. Click &quot;Add Configuration&quot; to create one.
                  </td>
                </tr>
              ) : (
                tableConfigs.map((cfg) => {
                  let cols = [];
                  try { cols = JSON.parse(cfg.columnsJson); } catch { cols = []; }
                  return (
                    <tr key={cfg.id}>
                      <td className="px-4 py-3 font-bold text-[#223354]">{cfg.tableTypeName}</td>
                      <td className="px-4 py-3">{cfg.columnCount} Columns</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {cols.map((c, i) => `${c.header} (${c.type}${c.formula ? ` = ${c.formula}` : ''})`).join(' | ')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteConfig(cfg.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (subMode === 'new') {
    const canSave = qForm.partyName.trim().length > 0;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubMode('list')}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">New Quotation</h1>
            <p className="text-xs text-slate-500">Create a new quotation</p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!canSave) return;
            await onSaveQuotation({
              partyGstin: qForm.partyGstin,
              partyName: qForm.partyName,
              partyAddress: qForm.partyAddress,
              quotationDate: qForm.quotationDate,
              quotationMessage: qForm.quotationMessage,
              labelsJson: JSON.stringify(qForm.labels.filter((l) => l.label || l.value)),
              tablesJson: JSON.stringify(qForm.tables),
              showGrandSum: qForm.showGrandSum,
              bankAccountDetails: qForm.bankAccountDetails,
              upiId: qForm.upiId,
              terms: qForm.terms,
              itemSummary: tableConfigs.find((c) => String(c.id) === String(qForm.tables[0]?.configId))?.tableTypeName || 'Custom Quotation',
              estimatedMonthlyTotal: grandSum,
            });
            setSubMode('list');
          }}
          className="bg-white rounded-[4px] border border-black/8 p-6 space-y-5 text-sm text-[#223354]"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Party GSTIN</label>
              <input
                type="text"
                value={qForm.partyGstin}
                onChange={(e) => setQForm({ ...qForm, partyGstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Party Name *</label>
              <input
                type="text"
                required
                value={qForm.partyName}
                onChange={(e) => setQForm({ ...qForm, partyName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Party Address</label>
              <input
                type="text"
                value={qForm.partyAddress}
                onChange={(e) => setQForm({ ...qForm, partyAddress: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Quotation Date *</label>
              <input
                type="date"
                required
                value={qForm.quotationDate}
                onChange={(e) => setQForm({ ...qForm, quotationDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
          </div>

          <hr className="border-slate-200" />

          <div>
            <label className="block text-xs font-semibold mb-1">Quotation message</label>
            <textarea
              rows={3}
              value={qForm.quotationMessage}
              onChange={(e) => setQForm({ ...qForm, quotationMessage: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>

          <hr className="border-slate-200" />

          <div>
            <p className="text-xs text-slate-600 mb-3">
              You can use these 8 label-value pairs to add any info you want. Example: label: Site Address, value: Govt School Hostel, Bellandur, Bengaluru
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {qForm.labels.map((pair, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder={idx === 0 ? 'Enter label...' : `Label ${idx + 1}`}
                    value={pair.label}
                    onChange={(e) =>
                      setQForm((prev) => ({
                        ...prev,
                        labels: prev.labels.map((p, i) => (i === idx ? { ...p, label: e.target.value } : p)),
                      }))
                    }
                    className="px-3 py-2 border border-slate-300 rounded text-xs"
                  />
                  <input
                    type="text"
                    placeholder={`Value ${idx + 1}`}
                    value={pair.value}
                    onChange={(e) =>
                      setQForm((prev) => ({
                        ...prev,
                        labels: prev.labels.map((p, i) => (i === idx ? { ...p, value: e.target.value } : p)),
                      }))
                    }
                    className="px-3 py-2 border border-slate-300 rounded text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* 3 Configurable Table Slots */}
          <div className="space-y-5">
            {qForm.tables.map((slot, slotIdx) => {
              const cols = parsedConfigCols(slot.configId);
              return (
                <div key={slotIdx} className="p-4 rounded border border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="font-bold text-sm text-[#223354]">
                    {slotIdx === 0 ? 'Configure Table 1' : `Configure Table ${slotIdx + 1} (Optional)`}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={slot.configId}
                      onChange={(e) => selectTableType(slotIdx, e.target.value)}
                      className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="">
                        {tableConfigs.length === 0 ? 'Select a table type' : 'Select Quotation Table Type...'}
                      </option>
                      {tableConfigs.map((cfg) => (
                        <option key={cfg.id} value={cfg.id}>{cfg.tableTypeName}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onOpenCreateConfig}
                      className="h-[40.5px] bg-[#2e7d32] hover:bg-[#1b5e20] text-white font-bold text-xs px-4 rounded-[4px] cursor-pointer"
                    >
                      Create New Type
                    </button>
                    <button
                      type="button"
                      title="Manage Table Configurations"
                      onClick={() => setSubMode('configs')}
                      className="h-[40.5px] w-[40.5px] border border-slate-300 bg-white rounded-[4px] flex items-center justify-center text-[#314d67] cursor-pointer hover:bg-slate-100"
                    >
                      <Settings size={17} />
                    </button>
                  </div>

                  {cols.length > 0 && (
                    <div className="space-y-2">
                      <div className="overflow-x-auto bg-white rounded border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-[#314d67] text-white">
                            <tr>
                              {cols.map((c, cIdx) => (
                                <th key={cIdx} className="p-2">{c.header}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {slot.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-t border-slate-200">
                                {cols.map((c, cIdx) => (
                                  <td key={cIdx} className="p-1.5">
                                    <input
                                      type={c.type === 'Text' ? 'text' : 'number'}
                                      step="any"
                                      value={row[cIdx] ?? ''}
                                      readOnly={cIdx === cols.length - 1 && Boolean(c.formula)}
                                      onChange={(e) => updateTableCell(slotIdx, rIdx, cIdx, e.target.value)}
                                      className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <button
                        type="button"
                        onClick={() => addTableRow(slotIdx)}
                        className="text-xs font-bold text-[#1976d2] hover:underline cursor-pointer"
                      >
                        + Add Row
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={qForm.showGrandSum}
                onChange={(e) => setQForm({ ...qForm, showGrandSum: e.target.checked })}
                className="w-4 h-4 accent-[#314d67]"
              />
              <span className="font-medium">Show Grand Sum</span>
            </label>
            {qForm.showGrandSum && (
              <div className="text-base font-bold text-[#223354]">
                Grand Sum: ₹{grandSum.toLocaleString('en-IN')}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Bank Account Details</label>
              <textarea
                rows={3}
                value={qForm.bankAccountDetails}
                onChange={(e) => setQForm({ ...qForm, bankAccountDetails: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">UPI ID</label>
              <input
                type="text"
                value={qForm.upiId}
                onChange={(e) => setQForm({ ...qForm, upiId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Terms &amp; Conditions</label>
            <textarea
              rows={3}
              value={qForm.terms}
              onChange={(e) => setQForm({ ...qForm, terms: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={!canSave}
              className={`h-[48.25px] px-6 rounded-[4px] text-[15px] font-bold transition ${
                canSave
                  ? 'bg-[#2e7d32] hover:bg-[#1b5e20] text-white cursor-pointer'
                  : 'bg-[#223354]/5 text-[#223354]/50 cursor-not-allowed'
              }`}
            >
              SAVE
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Quotations List View
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToSites}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">Quotations</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search quotations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-[8.5px] text-[15px] bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#314d67]"
            />
          </div>

          <button
            type="button"
            onClick={() => setSubMode('configs')}
            className="h-[42.1px] px-5 rounded-[4px] border border-[#314d67]/50 text-[#314d67] hover:bg-slate-50 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Table2 size={16} />
            Manage Configurations
          </button>

          <button
            type="button"
            onClick={() => setSubMode('new')}
            className="w-[180px] h-[41.5px] bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-[14px] px-[20px] py-[8px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus size={16} />
            QUOTATION
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[40.4px] bg-[#314d67] text-white text-[13px] font-bold">
                <th className="px-4 py-2">Quotation Number</th>
                <th className="px-4 py-2">Party Name</th>
                <th className="px-4 py-2">Quotation Date</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filteredQuotations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#223354]/70 text-sm">
                    No quotations found
                  </td>
                </tr>
              ) : (
                filteredQuotations.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold">{q.quotationNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{q.partyName}</div>
                      {q.partyGstin && <div className="text-xs text-slate-500">{q.partyGstin}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs">{q.quotationDate}</td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onCloneQuotation(q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <Copy size={12} /> Clone
                      </button>
                      {!q.convertedToAgreement && (
                        <button
                          type="button"
                          onClick={() => onConvertAgreement(q.id)}
                          className="px-2.5 py-1 rounded bg-green-100 text-[#2e7d32] text-xs font-bold cursor-pointer"
                        >
                          Convert to Agreement
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteQuotation(q.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 size={12} />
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
 * 4. AGREEMENTS VIEW (/management/agreements)
 * ==========================================================================*/
export function AgreementsView({
  agreements,
  onBack,
  onOpenNewAgreement,
  onDeleteAgreement,
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return agreements;
    return agreements.filter(
      (a) =>
        a.agreementNumber.toLowerCase().includes(q) ||
        (a.title || '').toLowerCase().includes(q) ||
        a.partyName.toLowerCase().includes(q)
    );
  }, [agreements, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">
            {filtered.length} Agreements
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            placeholder="Search (Ctrl+F)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-[14px] py-[8.5px] text-[15px] bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#314d67]"
          />
          <button
            type="button"
            onClick={onOpenNewAgreement}
            className="w-[180px] h-[41.5px] bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-[14px] px-[20px] py-[8px] rounded-[4px] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus size={16} />
            AGREEMENT
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[40.4px] bg-[#314d67] text-white text-[13px] font-bold">
                <th className="px-4 py-2">Agreement No</th>
                <th className="px-4 py-2">Title</th>
                <th className="px-4 py-2">Party</th>
                <th className="px-4 py-2">Update Date</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#223354]/70 text-sm">
                    No agreements found
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold">{a.agreementNumber}</td>
                    <td className="px-4 py-3 font-semibold">{a.title || a.siteName}</td>
                    <td className="px-4 py-3">{a.partyName}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {a.updatedAt ? new Date(a.updatedAt).toLocaleDateString('en-IN') : a.startDate}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteAgreement(a.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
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
