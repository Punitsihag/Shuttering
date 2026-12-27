import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  CreditCard,
  Layers,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import AdminAuditTable from './AdminAuditTable';

function money(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function AdminCompanyDetailView({
  companyId,
  taskCatalog,
  onBack,
  onOpenPermissions,
  onToggleStatus,
  onChangePlan,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subTab, setSubTab] = useState('activity'); // 'activity' | 'products' | 'sites' | 'parties' | 'transactions' | 'staff'

  const loadDetail = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/api/admin/companies/${companyId}/details`);
      setDetail(res);
    } catch (err) {
      setError(err.message || 'Failed to load company details.');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading && !detail) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
        Loading company details, inventory, sites, and security logs...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1e3a8a] hover:underline cursor-pointer"
        >
          <ArrowLeft size={14} /> Back to Companies
        </button>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      </div>
    );
  }

  if (!detail) return null;
  const c = detail.company;
  const allowedCount = taskCatalog.filter((t) =>
    c.permissions ? Boolean(c.permissions[t.key]) : true
  ).length;

  const tabs = [
    { id: 'activity', label: `Activity Log (${detail.auditLogs?.length || 0})`, icon: Activity },
    { id: 'products', label: `Products (${detail.inventory?.length || 0})`, icon: Package },
    { id: 'sites', label: `Sites (${detail.sites?.length || 0})`, icon: Building2 },
    { id: 'parties', label: `Parties & Vendors (${(detail.parties?.length || 0) + (detail.vendors?.length || 0)})`, icon: Users },
    { id: 'transactions', label: `Challans & Bills (${(detail.challans?.length || 0) + (detail.invoices?.length || 0)})`, icon: Truck },
    { id: 'staff', label: `Staff Users (${detail.staffUsers?.length || 0})`, icon: UserCheck },
  ];

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f172a] cursor-pointer"
        >
          <ArrowLeft size={14} /> Back to Companies
        </button>

        <button
          type="button"
          onClick={loadDetail}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f172a] cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Reload Company Data
        </button>
      </div>

      {/* Company Profile & Quick Controls Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-14 h-14 rounded-xl bg-[#1e3a8a] text-white font-bold text-xl flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
            {detail.logoUrl && (detail.logoUrl.startsWith('http') || detail.logoUrl.startsWith('data:')) ? (
              <img src={detail.logoUrl} alt={c.companyName} className="w-full h-full object-contain bg-white" />
            ) : (
              (c.companyName || 'C').charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-extrabold text-[#0f172a]">{c.companyName}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  c.status === 'ACTIVE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {c.status}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                ID #{c.id}
              </span>
            </div>
            <div className="text-xs text-slate-600">
              Owner: <strong className="text-[#0f172a]">{c.ownerName}</strong> • {c.email} • {c.phone}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
              <MapPin size={12} />
              <span>{[detail.address, c.city, c.state].filter(Boolean).join(', ') || 'No address'}</span>
              {c.gstin && <span className="font-mono text-[#0f172a]">• GSTIN: {c.gstin}</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Company plan"
            value={c.planType}
            onChange={async (e) => {
              await onChangePlan(c.id, e.target.value);
              await loadDetail();
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-[#0f172a]"
          >
            <option value="FREE_TRIAL">FREE_TRIAL</option>
            <option value="USAGE_BASED">USAGE_BASED</option>
            <option value="ONE_TIME_RENEWAL">ONE_TIME_RENEWAL</option>
          </select>

          <button
            type="button"
            onClick={() => onOpenPermissions(c)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 text-[#1e3a8a] hover:bg-indigo-100 text-xs font-bold cursor-pointer"
          >
            <ShieldCheck size={14} /> {allowedCount}/{taskCatalog.length} Tasks
          </button>

          <button
            type="button"
            onClick={async () => {
              await onToggleStatus(c);
              await loadDetail();
            }}
            className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              c.status === 'ACTIVE'
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
            }`}
          >
            {c.status === 'ACTIVE' ? 'Suspend Company' : 'Activate Company'}
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Sites', value: detail.sites?.length || 0, sub: `${detail.partyCount} parties`, icon: Building2 },
          { label: 'Products', value: detail.inventory?.length || 0, sub: `Avail ${detail.totalGodownStockQty} • Issued ${detail.totalIssuedQty}`, icon: Layers },
          { label: 'Challans', value: detail.challanCount, sub: `Lost ${detail.totalLostQty} pcs`, icon: Truck },
          { label: 'Total Billed', value: money(detail.totalBilled), sub: `${c.invoiceCount} rental + ${detail.saleInvoiceCount} sale`, icon: CreditCard },
          { label: 'Collected', value: money(detail.totalCollected), sub: `${detail.paymentCount} receipts`, icon: CreditCard },
          { label: 'Pending Due', value: money(detail.totalPendingDue), sub: `${detail.staffCount} staff users`, icon: Activity },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>{m.label}</span>
                <Icon size={13} className="text-[#1e3a8a]" />
              </div>
              <div className="text-lg font-extrabold text-[#0f172a] mt-1">{m.value}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">{m.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 pt-3 border-b border-slate-200 flex flex-wrap gap-1.5 bg-slate-50/70">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-t-lg border-b-2 transition cursor-pointer ${
                  active
                    ? 'border-[#1e3a8a] text-[#1e3a8a] bg-white'
                    : 'border-transparent text-slate-500 hover:text-[#0f172a]'
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {subTab === 'activity' && (
            <AdminAuditTable
              logs={detail.auditLogs || []}
              showCompanyColumn={false}
              emptyText="No monitored activity logged for this company yet."
            />
          )}

          {subTab === 'products' && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5 border-b">Product Name</th>
                    <th className="px-3.5 py-2.5 border-b">Category</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Available</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Issued</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Lost</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Rent/Day</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Price/Pc</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Weight (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.inventory || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500">
                        No products added yet.
                      </td>
                    </tr>
                  ) : (
                    detail.inventory.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-bold text-[#0f172a]">{item.itemName}</td>
                        <td className="px-3.5 py-2.5">{item.category}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-emerald-700">{item.availableQty}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-blue-700">{item.issuedQty}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-red-600">{item.lostQty}</td>
                        <td className="px-3.5 py-2.5 text-right">{money(item.dailyRate)}</td>
                        <td className="px-3.5 py-2.5 text-right">{money(item.unitValue)}</td>
                        <td className="px-3.5 py-2.5 text-right">{item.unitWeightKg}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {subTab === 'sites' && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5 border-b">Site #</th>
                    <th className="px-3.5 py-2.5 border-b">Site Name</th>
                    <th className="px-3.5 py-2.5 border-b">Party</th>
                    <th className="px-3.5 py-2.5 border-b">Rental / GST</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Pending Qty</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Balance Due</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.sites || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        No sites created yet.
                      </td>
                    </tr>
                  ) : (
                    detail.sites.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-mono">#{s.siteNumber}</td>
                        <td className="px-3.5 py-2.5 font-bold text-[#0f172a]">{s.siteName}</td>
                        <td className="px-3.5 py-2.5">{s.partyName}</td>
                        <td className="px-3.5 py-2.5 text-slate-500">{s.rentalType} • {s.gstMode}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold">{s.pendingQty} pcs</td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#0f172a]">{money(s.balanceDue)}</td>
                        <td className="px-3.5 py-2.5 text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {subTab === 'parties' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b text-xs font-bold text-[#0f172a]">
                  Customer Parties ({detail.parties?.length || 0})
                </div>
                <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
                  {(detail.parties || []).length === 0 ? (
                    <div className="p-5 text-center text-slate-500">No parties.</div>
                  ) : (
                    detail.parties.map((p) => (
                      <div key={p.id} className="px-3.5 py-2.5 flex justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#0f172a]">{p.name}</div>
                          <div className="text-[11px] text-slate-500">{p.phone || '—'} • {p.city || p.place || '—'}</div>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">{p.gstin || 'URP'}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b text-xs font-bold text-[#0f172a]">
                  Vendors ({detail.vendors?.length || 0})
                </div>
                <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
                  {(detail.vendors || []).length === 0 ? (
                    <div className="p-5 text-center text-slate-500">No vendors.</div>
                  ) : (
                    detail.vendors.map((v) => (
                      <div key={v.id} className="px-3.5 py-2.5 flex justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#0f172a]">{v.name}</div>
                          <div className="text-[11px] text-slate-500">{v.phone || '—'} • {v.place || '—'}</div>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">{v.gstin || 'URP'}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === 'transactions' && (
            <div className="space-y-4">
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <div className="bg-slate-50 px-3.5 py-2 border-b text-xs font-bold text-[#0f172a]">
                  Recent Challans ({detail.challans?.length || 0})
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50/70 text-slate-500 text-[10px] uppercase">
                    <tr>
                      <th className="px-3 py-2 border-b">No</th>
                      <th className="px-3 py-2 border-b">Type</th>
                      <th className="px-3 py-2 border-b">Site / Party</th>
                      <th className="px-3 py-2 border-b">Item</th>
                      <th className="px-3 py-2 border-b text-right">Qty</th>
                      <th className="px-3 py-2 border-b text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail.challans || []).slice(0, 25).map((ch) => (
                      <tr key={ch.id}>
                        <td className="px-3 py-2 font-mono font-bold">{ch.challanNumber}</td>
                        <td className="px-3 py-2">{ch.type}</td>
                        <td className="px-3 py-2">{ch.siteName} ({ch.partyName})</td>
                        <td className="px-3 py-2">{ch.itemName}</td>
                        <td className="px-3 py-2 text-right font-semibold">{ch.quantity}</td>
                        <td className="px-3 py-2 text-right text-slate-500">{ch.challanDate}</td>
                      </tr>
                    ))}
                    {(detail.challans || []).length === 0 && (
                      <tr><td colSpan={6} className="p-4 text-center text-slate-500">No challans recorded.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <div className="bg-slate-50 px-3.5 py-2 border-b text-xs font-bold text-[#0f172a]">
                  Rental Invoices ({detail.invoices?.length || 0}) &amp; Payments ({detail.payments?.length || 0})
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50/70 text-slate-500 text-[10px] uppercase">
                    <tr>
                      <th className="px-3 py-2 border-b">Invoice #</th>
                      <th className="px-3 py-2 border-b">Site / Party</th>
                      <th className="px-3 py-2 border-b">Period</th>
                      <th className="px-3 py-2 border-b text-right">Total</th>
                      <th className="px-3 py-2 border-b text-right">Paid</th>
                      <th className="px-3 py-2 border-b text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail.invoices || []).map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-3 py-2 font-mono font-bold">{inv.invoiceNumber}</td>
                        <td className="px-3 py-2">{inv.siteName} ({inv.partyName})</td>
                        <td className="px-3 py-2 text-slate-500">{inv.billingFrom} → {inv.billingTo}</td>
                        <td className="px-3 py-2 text-right font-bold">{money(inv.totalAmount)}</td>
                        <td className="px-3 py-2 text-right text-emerald-700">{money(inv.paidAmount)}</td>
                        <td className="px-3 py-2 text-right font-bold">{inv.status}</td>
                      </tr>
                    ))}
                    {(detail.invoices || []).length === 0 && (
                      <tr><td colSpan={6} className="p-4 text-center text-slate-500">No invoices generated.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'staff' && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5 border-b">Name</th>
                    <th className="px-3.5 py-2.5 border-b">Phone</th>
                    <th className="px-3.5 py-2.5 border-b">Email</th>
                    <th className="px-3.5 py-2.5 border-b">Role</th>
                    <th className="px-3.5 py-2.5 border-b">Login</th>
                    <th className="px-3.5 py-2.5 border-b text-right">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.staffUsers || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        No staff users configured.
                      </td>
                    </tr>
                  ) : (
                    detail.staffUsers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3.5 py-2.5 font-bold text-[#0f172a]">{s.fullName}</td>
                        <td className="px-3.5 py-2.5">{s.phone}</td>
                        <td className="px-3.5 py-2.5">{s.email || '—'}</td>
                        <td className="px-3.5 py-2.5 font-bold">{s.permissionRole}</td>
                        <td className="px-3.5 py-2.5">
                          {s.hasLogin ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              ENABLED
                            </span>
                          ) : (
                            <span className="text-slate-400">Directory Only</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold">
                          {s.active ? 'YES' : 'NO'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
