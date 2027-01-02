import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Download, Menu, X } from 'lucide-react';
import { getStoredUser } from '../api/client';
import { useBranding } from '../context/BrandingContext';
import { InstallAppButton, openInstallAppGuide } from './InstallAppPrompt';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const user = getStoredUser();
  const { brandName, effectiveLogoUrl } = useBranding();

  const isHomeActive = location.pathname === '/';
  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard/current-account';

  const handleAppDownloadClick = () => {
    setDrawerOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById('app-download');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    openInstallAppGuide('all');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0f172a]/95 backdrop-blur-md text-white border-b border-white/10 shadow-sm">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 no-underline shrink-0 min-w-0 max-w-[340px]">
          {effectiveLogoUrl && (
            <div className="w-10 h-10 rounded-lg bg-white border border-white/20 shadow-sm p-1 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={effectiveLogoUrl}
                alt={brandName || 'Company Logo'}
                className="w-full h-full object-contain"
              />
            </div>
          )}
          {brandName && (
            <span className="text-[14px] sm:text-[17px] font-extrabold tracking-tight text-white leading-tight truncate">
              {brandName}
            </span>
          )}
        </Link>

        {/* Desktop Navigation: ONLY Home & App Download */}
        <div className="hidden lg:flex items-center gap-2">
          <nav className="flex items-center gap-1">
            <Link
              to="/"
              className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-md border-b-2 transition-colors ${
                isHomeActive
                  ? 'border-[#f59e0b] text-white bg-white/10'
                  : 'border-transparent text-slate-200 hover:text-white hover:bg-white/10'
              }`}
            >
              HOME
            </Link>
            <button
              type="button"
              onClick={handleAppDownloadClick}
              className="px-3.5 py-1.5 text-[13px] font-semibold rounded-md border-b-2 border-transparent text-slate-200 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              APP DOWNLOAD
            </button>
          </nav>

          <Link
            to={user ? dashboardPath : '/login'}
            className="ml-3 bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold text-[13px] px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            {user ? (user.role === 'ADMIN' ? 'ADMIN' : 'DASHBOARD') : 'LOGIN'}
          </Link>

          <InstallAppButton
            label="INSTALL APP"
            iconSize={14}
            className="ml-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[12px] px-3 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          />
        </div>

        {/* Mobile Actions: App Download + Hamburger */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <InstallAppButton
            label="App"
            iconSize={13}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
          />
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
            className="p-2 rounded hover:bg-white/10 text-white cursor-pointer"
          >
            <Menu size={24} />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer: ONLY Home & App Download */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/40">
          <div className="w-[270px] bg-white text-[#223354] h-full shadow-2xl flex flex-col">
            <div className="p-3 border-b border-slate-200 flex items-center justify-between">
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <ChevronRight size={22} />
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/');
                }}
                className="w-full text-left px-5 py-3 text-sm font-semibold hover:bg-slate-100 text-[#223354] cursor-pointer"
              >
                HOME
              </button>
              <button
                type="button"
                onClick={handleAppDownloadClick}
                className="w-full text-left px-5 py-3 text-sm font-semibold hover:bg-slate-100 text-[#223354] cursor-pointer flex items-center gap-2"
              >
                <Download size={15} />
                APP DOWNLOAD
              </button>
            </div>
            <div className="p-4 border-t border-slate-200 flex flex-col gap-2.5">
              <InstallAppButton
                label="Install SKYWINN App"
                iconSize={15}
                onClick={() => setDrawerOpen(false)}
                className="w-full flex items-center justify-center gap-1.5 bg-[#01276B] hover:bg-[#021e54] text-white font-bold py-2.5 rounded text-sm cursor-pointer"
              />
              <Link
                to={user ? dashboardPath : '/login'}
                onClick={() => setDrawerOpen(false)}
                className="w-full text-center bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold py-2.5 rounded text-sm"
              >
                {user ? (user.role === 'ADMIN' ? 'ADMIN PANEL' : 'DASHBOARD') : 'LOGIN'}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
