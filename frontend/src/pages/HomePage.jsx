import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones,
  MonitorSmartphone,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { AppleIcon, PlayStoreIcon } from '../components/StoreIcons';
import { useBranding } from '../context/BrandingContext';
import { ANDROID_APK_URL, InstallAppButton } from '../components/InstallAppPrompt';

const HERO_HIGHLIGHTS = [
  { title: 'Complete Solution', subtitle: 'End-to-end rental management software', icon: Package },
  { title: 'GST Compliance', subtitle: 'Automated tax calculations and filing', icon: ShieldCheck },
  { title: 'Expert Support', subtitle: '24/7 support from skilled professionals', icon: Headphones },
  { title: 'Multi-Platform Access', subtitle: 'Available on laptop, Android, and iPhone', icon: MonitorSmartphone },
];

export default function HomePage() {
  const {
    brandName,
    whatsappNumber,
    whatsappDirectUrl,
    phoneDisplay,
    appStoreUrl,
  } = useBranding();

  useEffect(() => {
    document.title = `${brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'} | Rental & Billing Software`;
  }, [brandName]);

  return (
    <section className="relative overflow-hidden industrial-hero text-white min-h-[calc(100vh-64px)] flex items-center py-12 md:py-16">
      <div className="absolute inset-0 blueprint-grid opacity-80 pointer-events-none" />
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[680px] h-[280px] bg-[#f59e0b]/15 blur-3xl rounded-full pointer-events-none" />
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center animate-fade-up w-full">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-5">
          {brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'} • Industrial Rental ERP
        </div>

        {/* Top Pill Row */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold text-sm px-5 py-2 rounded-lg shadow transition"
          >
            Open Dashboard
          </Link>
          <InstallAppButton
            label="Install App (Android & iPhone)"
            iconSize={15}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm px-4 py-2 rounded-lg shadow transition cursor-pointer"
          />
          {whatsappNumber && (
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur text-white font-bold text-sm px-4 py-2 rounded-lg border border-white/20 transition"
            >
              Contact Support
            </a>
          )}
        </div>

        {whatsappNumber && (
          <p className="text-[13.5px] text-slate-300 mb-6">
            Contact us:{' '}
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4ade80] font-bold underline hover:text-[#86efac]"
            >
              WhatsApp {phoneDisplay || whatsappNumber}
            </a>
          </p>
        )}

        <h1 className="text-[30px] sm:text-[42px] md:text-[52px] font-extrabold leading-[1.08] tracking-tight text-white mb-3">
          Scaffolding &amp; Shuttering ERP
        </h1>

        <p className="text-[16px] md:text-[20px] text-amber-300 font-semibold mb-3">
          Complete Rental, Challan, Inventory &amp; GST Billing Solution
        </p>

        <p className="max-w-[820px] mx-auto text-slate-200 text-[15px] md:text-base leading-relaxed mb-9">
          Manage godown stock, site accounts, delivery &amp; receiving challans, GST compliance,
          and party ledgers — all in one fast, Admin-controlled cloud platform.
        </p>

        {/* 4-Column Glassmorphic Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-[1050px] mx-auto mb-10">
          {HERO_HIGHLIGHTS.map((item) => {
            const IconComp = item.icon;
            return (
              <div
                key={item.title}
                className="p-4 md:p-5 rounded-xl bg-white/8 backdrop-blur-sm border border-white/15 hover:bg-white/12 transition flex flex-col items-center text-center"
              >
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center mb-3">
                  <IconComp size={22} className="text-[#f59e0b]" />
                </div>
                <h3 className="text-[15px] md:text-base font-bold text-white mb-1">{item.title}</h3>
                <p className="text-[13px] text-slate-300 leading-snug">{item.subtitle}</p>
              </div>
            );
          })}
        </div>

        {/* Start Free Trial + Android & iOS App Download Links (GitHub Direct APK) */}
        <div id="app-download" className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <Link
            to="/signup"
            className="w-full sm:w-auto min-w-[210px] bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold text-[16px] px-9 py-3.5 rounded-xl transition shadow-[0_8px_24px_rgba(245,158,11,0.35)] text-center"
          >
            Start Free Trial
          </Link>

          <a
            href={ANDROID_APK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-w-[220px] inline-flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-6 py-2.5 rounded-xl transition shadow-md"
          >
            <PlayStoreIcon size={20} />
            <span className="flex flex-col items-start leading-tight text-left">
              <span className="text-[14px]">ANDROID APP (.APK)</span>
              <span className="text-[10.5px] font-semibold text-emerald-100">GitHub Direct Download</span>
            </span>
          </a>

          {appStoreUrl ? (
            <a
              href={appStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto min-w-[220px] inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-[#01276B] font-extrabold px-6 py-2.5 rounded-xl transition shadow-md"
            >
              <AppleIcon size={20} color="#01276B" />
              <span className="flex flex-col items-start leading-tight text-left">
                <span className="text-[14px]">IPHONE APP (iOS)</span>
                <span className="text-[10.5px] font-semibold text-slate-500">Direct App Download</span>
              </span>
            </a>
          ) : (
            <InstallAppButton
              platform="ios"
              label={
                <span className="flex flex-col items-start leading-tight text-left">
                  <span className="text-[14px]">IPHONE APP (iOS)</span>
                  <span className="text-[10.5px] font-semibold text-slate-500">Direct Free Safari Link</span>
                </span>
              }
              iconSize={18}
              className="w-full sm:w-auto min-w-[220px] inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-[#01276B] font-extrabold px-6 py-2.5 rounded-xl transition shadow-md cursor-pointer"
            />
          )}
        </div>
      </div>
    </section>
  );
}
