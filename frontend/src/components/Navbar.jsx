import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Menu, X } from 'lucide-react';
import { getStoredUser } from '../api/client';
import { useBranding } from '../context/BrandingContext';
import { InstallAppButton } from './InstallAppPrompt';

const NAV_LINKS = [
  { label: 'HOME', path: '/' },
  { label: 'PRODUCTS', path: '/products' },
  { label: 'BLOG', path: '/blog' },
  { label: 'ABOUT', path: '/about' },
  { label: 'CONTACT', path: '/contact' },
  { label: 'PRICING', path: '/pricing' },
];

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const user = getStoredUser();
  const { brandName, effectiveLogoUrl, whatsappDirectUrl, whatsappNumber } = useBranding();

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard/current-account';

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

        {/* Desktop Navigation */}
        <div className="hidden lg:flex items-center">
          <nav className="flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.path}
                className={`px-3 py-1.5 text-[13px] font-semibold rounded-md border-b-2 transition-colors ${
                  isActive(item.path)
                    ? 'border-[#f59e0b] text-white bg-white/10'
                    : 'border-transparent text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <InstallAppButton
            label="INSTALL APP"
            iconSize={14}
            className="ml-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[12px] px-3 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          />

          <Link
            to={user ? dashboardPath : '/login'}
            className="ml-2.5 bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold text-[13px] px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            {user ? (user.role === 'ADMIN' ? 'ADMIN' : 'DASHBOARD') : 'LOGIN'}
          </Link>

          {whatsappNumber && (
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-[13px] px-4 py-2 rounded-lg transition-colors"
            >
              CONTACT US
            </a>
          )}
        </div>

        {/* Mobile Actions: Install App + Hamburger */}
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

      {/* Mobile Slide-Over Drawer */}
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
              {[
                { label: 'HOME', to: '/' },
                { label: 'PRODUCTS', to: '/products' },
                { label: 'BLOG', to: '/blog' },
                { label: 'ABOUT', to: '/about' },
                { label: 'CONTACT', to: '/contact' },
                { label: 'PRICING', to: '/pricing' },
              ].map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(link.to);
                  }}
                  className="w-full text-left px-5 py-3 text-sm font-semibold hover:bg-slate-100 text-[#223354] cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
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
                className="w-full text-center bg-[#4CAF50] hover:bg-[#45a049] text-white font-bold py-2.5 rounded text-sm"
              >
                {user ? (user.role === 'ADMIN' ? 'ADMIN PANEL' : 'DASHBOARD') : 'LOGIN'}
              </Link>
              {whatsappNumber && (
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-center bg-[#66bb6a] hover:bg-[#57a95b] text-white font-bold py-2.5 rounded text-sm"
                >
                  Contact Us
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
