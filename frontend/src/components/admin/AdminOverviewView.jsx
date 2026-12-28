import React from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  Database,
  FileText,
  Layers,
  Palette,
  ShieldCheck,
  Truck,
} from 'lucide-react';

export default function AdminOverviewView({
  stats,
  companies,
  taskCatalog,
  brandName,
  effectiveLogoUrl,
  onNavigateTab,
  onInspectCompany,
  onOpenPermissions,
}) {
  const kpis = [
    { label: 'Total Companies', value: stats?.totalCompanies ?? 0, icon: Building2, tone: 'bg-blue-50 text-[#1e3a8a]' },
    { label: 'Active Tenants', value: stats?.activeCompanies ?? 0, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Suspended', value: stats?.suspendedCompanies ?? 0, icon: Activity, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Total Sites', value: stats?.totalSites ?? 0, icon: Building2, tone: 'bg-indigo-50 text-indigo-700' },
    { label: 'Stock Items', value: stats?.totalInventoryItems ?? 0, icon: Layers, tone: 'bg-cyan-50 text-cyan-700' },
    { label: 'Challans', value: stats?.totalChallans ?? 0, icon: Truck, tone: 'bg-purple-50 text-purple-700' },
    { label: 'Invoices', value: stats?.totalInvoices ?? 0, icon: FileText, tone: 'bg-rose-50 text-rose-700' },
  ];

  const recentCompanies = (companies || []).slice(0, 5);
  const activePct =
    stats?.totalCompanies > 0
      ? Math.round(((stats?.activeCompanies || 0) / stats.totalCompanies) * 100)
      : 100;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500">{k.label}</span>
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${k.tone}`}>
                  <Icon size={14} />
                </span>
              </div>
              <div className="text-2xl font-extrabold text-[#0f172a] mt-2">{k.value}</div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Brand Card + System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Current Brand Card */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Platform Brand
              </span>
              <h2 className="text-lg font-bold text-[#0f172a] mt-0.5">
                {brandName || '(No Brand Name Set)'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('branding')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-bold cursor-pointer"
            >
              <Palette size={14} />
              Customize Name &amp; Logo
            </button>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#0f172a] text-white">
            <div className="w-14 h-14 rounded-lg bg-white border border-white/20 shadow-sm p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
              {effectiveLogoUrl && (
                <img src={effectiveLogoUrl} alt={brandName || 'Logo'} className="w-full h-full object-contain" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'}
              </div>
              <div className="text-xs text-slate-300 mt-0.5">
                Live across Public Header, Footer, Login, Signup, and Company Dashboards
              </div>
            </div>
          </div>
        </div>

        {/* Platform Health & Tenant Ratio */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Platform Services
            </span>
            <h3 className="text-base font-bold text-[#0f172a] mt-0.5">Infrastructure Status</h3>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <span className="flex items-center gap-2 font-semibold text-[#0f172a]">
                <Database size={14} className="text-emerald-600" /> PostgreSQL (Supabase)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                CONNECTED
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <span className="flex items-center gap-2 font-semibold text-[#0f172a]">
                <Cloud size={14} className="text-blue-600" /> Cloudinary Media Storage
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">
                READY
              </span>
            </div>
          </div>

          <div className="pt-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
              <span>Active Tenant Ratio</span>
              <span>{activePct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${activePct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Registered Companies */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0f172a]">Recent Companies</h3>
            <p className="text-xs text-slate-500">Quickly inspect tenant status and adjust task permissions</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('companies')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1e3a8a] hover:underline cursor-pointer"
          >
            Manage All <ArrowRight size={14} />
          </button>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No companies registered yet. Companies can register via <span className="font-mono">/signup</span>.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentCompanies.map((c) => {
              const allowedCount = taskCatalog.filter((t) =>
                c.permissions ? Boolean(c.permissions[t.key]) : true
              ).length;
              return (
                <div
                  key={c.id}
                  onClick={() => onInspectCompany?.(c.id)}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/90 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#1e3a8a] hover:underline">
                        {c.companyName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.ownerName} • {c.email} • {c.planType}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPermissions(c);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-[#1e3a8a] hover:bg-indigo-100 text-xs font-bold cursor-pointer"
                  >
                    <ShieldCheck size={14} />
                    {allowedCount}/{taskCatalog.length} Tasks
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
