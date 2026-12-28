import React from 'react';
import {
  Activity,
  Building2,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Palette,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const NAV_SECTIONS = [
  {
    heading: 'Overview',
    items: [
      { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    ],
  },
  {
    heading: 'Tenants & Access',
    items: [
      { id: 'companies', label: 'Companies & Access', icon: Building2, showCount: true },
      { id: 'audit', label: 'Security & Audit Logs', icon: Activity },
    ],
  },
  {
    heading: 'Brand & Policy',
    items: [
      { id: 'branding', label: 'Brand, Logo & Defaults', icon: Palette },
    ],
  },
  {
    heading: 'Account',
    items: [
      { id: 'security', label: 'Security & Password', icon: KeyRound },
    ],
  },
];

export default function AdminSidebar({
  activeTab,
  onSelectTab,
  brandName,
  effectiveLogoUrl,
  userEmail,
  companiesCount,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';

  const content = (
    <div className="h-full bg-[#0f172a] text-slate-200 flex flex-col border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="px-4 h-16 border-b border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white border border-white/20 shadow-sm p-1 flex items-center justify-center shrink-0 overflow-hidden">
            {effectiveLogoUrl && (
              <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white leading-tight truncate">{displayBrand}</div>
            <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 mt-0.5">
              <ShieldCheck size={11} /> Admin Workspace
            </div>
          </div>
        </div>
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_SECTIONS.map((sec) => (
          <div key={sec.heading}>
            <div className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {sec.heading}
            </div>
            <div className="space-y-1">
              {sec.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile?.();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#1e3a8a] text-white shadow-sm border-l-2 border-[#f59e0b]'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon size={16} className={`shrink-0 ${active ? 'text-[#f59e0b]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.showCount && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {companiesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Links & User */}
      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        <Link
          to="/"
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
        >
          <span>View Public Website</span>
          <ExternalLink size={13} />
        </Link>

        <div className="px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800">
          <div className="text-[11px] font-bold text-white truncate">{userEmail}</div>
          <div className="text-[10px] text-slate-400">Role: ADMIN</div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold text-red-400 bg-red-950/30 border border-red-900/40 hover:bg-red-950/60 hover:text-red-300 transition cursor-pointer"
        >
          <span>Logout</span>
          <LogOut size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="w-64 h-screen sticky top-0">{content}</div>
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-black/50 backdrop-blur-[1px]">
          <div className="w-72 h-full">{content}</div>
          <button
            type="button"
            aria-label="Dismiss sidebar"
            onClick={onCloseMobile}
            className="flex-1"
          />
        </div>
      )}
    </>
  );
}
