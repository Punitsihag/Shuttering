import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';

export default function AdminCompaniesView({
  companies,
  loading,
  taskCatalog,
  onInspectCompany,
  onToggleStatus,
  onChangePlan,
  onOpenPermissions,
  onDeleteCompany,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (companies || []).filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (planFilter !== 'ALL' && c.planType !== planFilter) return false;
      if (!q) return true;
      return (
        c.companyName.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.gstin || '').toLowerCase().includes(q)
      );
    });
  }, [companies, search, statusFilter, planFilter]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteCompany(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Registered Companies ({filtered.length})
            </h2>
            <p className="text-xs text-slate-500">
              Control account status, subscription plan, and per-task access rights
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search company, owner, email, GSTIN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0f172a]"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            <select
              aria-label="Filter by plan"
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0f172a]"
            >
              <option value="ALL">All Plans</option>
              <option value="FREE_TRIAL">FREE_TRIAL</option>
              <option value="USAGE_BASED">USAGE_BASED</option>
              <option value="ONE_TIME_RENEWAL">ONE_TIME_RENEWAL</option>
            </select>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-10 text-center text-slate-500 text-xs">Loading companies...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs">
            {(companies || []).length === 0
              ? 'No shuttering companies registered yet. New companies can sign up at /signup.'
              : 'No companies match your current search/filter criteria.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-3 border-b border-slate-200">Company &amp; Owner</th>
                  <th className="px-3 py-3 border-b border-slate-200">Contact &amp; Location</th>
                  <th className="px-3 py-3 border-b border-slate-200">Usage</th>
                  <th className="px-3 py-3 border-b border-slate-200">Plan</th>
                  <th className="px-3 py-3 border-b border-slate-200">Task Access</th>
                  <th className="px-3 py-3 border-b border-slate-200">Status</th>
                  <th className="px-3 py-3 border-b border-slate-200 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const total = taskCatalog.length;
                  const allowedCount = taskCatalog.filter((t) =>
                    c.permissions ? Boolean(c.permissions[t.key]) : true
                  ).length;
                  const pct = total > 0 ? Math.round((allowedCount / total) * 100) : 100;

                  return (
                    <tr
                      key={c.id}
                      onClick={() => onInspectCompany?.(c.id)}
                      className="hover:bg-slate-50/90 transition cursor-pointer"
                    >
                      <td className="px-3 py-3">
                        <div className="font-bold text-[#1e3a8a] hover:underline">{c.companyName}</div>
                        <div className="text-[11px] text-slate-500">{c.ownerName}</div>
                        {c.gstin && (
                          <div className="font-mono text-[10px] text-slate-500 mt-0.5">{c.gstin}</div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-xs font-medium text-[#0f172a]">{c.email}</div>
                        <div className="text-[11px] text-slate-500">
                          {[c.phone, [c.city, c.state].filter(Boolean).join(', ')].filter(Boolean).join(' • ')}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] text-slate-600 whitespace-nowrap">
                        <div>Sites: <strong className="text-[#0f172a]">{c.siteCount}</strong></div>
                        <div>Stock: <strong className="text-[#0f172a]">{c.inventoryCount}</strong> | Bills: <strong className="text-[#0f172a]">{c.invoiceCount}</strong></div>
                      </td>
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Plan for ${c.companyName}`}
                          value={c.planType}
                          onChange={(e) => onChangePlan(c.id, e.target.value)}
                          className="px-2 py-1 border border-slate-300 rounded-md text-[11px] font-semibold bg-white text-[#0f172a]"
                        >
                          <option value="FREE_TRIAL">FREE_TRIAL</option>
                          <option value="USAGE_BASED">USAGE_BASED</option>
                          <option value="ONE_TIME_RENEWAL">ONE_TIME_RENEWAL</option>
                        </select>
                      </td>
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onOpenPermissions(c)}
                          className="inline-flex flex-col items-start gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-[#1e3a8a] hover:bg-indigo-100 transition cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap">
                            <ShieldCheck size={13} />
                            {allowedCount}/{total} Tasks
                          </span>
                          <span className="w-16 h-1 bg-indigo-200 rounded-full overflow-hidden">
                            <span
                              className="block h-full bg-[#1e3a8a]"
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              c.status === 'ACTIVE' ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                          {c.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right space-x-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onInspectCompany?.(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 text-[#0f172a] hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                        >
                          <Eye size={12} />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleStatus(c)}
                          className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer ${
                            c.status === 'ACTIVE'
                              ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          }`}
                        >
                          {c.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-50 text-red-700 hover:bg-red-100 text-[11px] font-bold cursor-pointer"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Safe In-App Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle size={18} />
                <h3 className="text-sm font-bold">Delete Company Account</h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 text-xs sm:text-sm text-slate-600 space-y-2">
              <p>
                Are you sure you want to permanently delete{' '}
                <strong className="text-[#0f172a]">{deleteTarget.companyName}</strong>?
              </p>
              <p className="text-xs text-red-600">
                This removes all associated sites, inventory, challans, invoices, payments, and staff logins.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
