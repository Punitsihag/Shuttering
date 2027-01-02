import React, { useEffect, useState } from 'react';
import { apiUrl } from '../api/client';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CloudCheck,
  Headphones,
  MonitorSmartphone,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';
import FeatureIcon from '../components/FeatureIcon';
import PlatformsSection from '../components/PlatformsSection';
import { AppleIcon, PlayStoreIcon } from '../components/StoreIcons';
import { FEATURES_DATA } from '../data/features';
import { useBranding } from '../context/BrandingContext';
import { InstallAppButton } from '../components/InstallAppPrompt';

const HERO_HIGHLIGHTS = [
  { title: 'Complete Solution', subtitle: 'End-to-end rental management software', icon: Package },
  { title: 'GST Compliance', subtitle: 'Automated tax calculations and filing', icon: ShieldCheck },
  { title: 'Expert Support', subtitle: '24/7 support from skilled professionals', icon: Headphones },
  { title: 'Multi-Platform Access', subtitle: 'Available on laptop, Android, and iPhone', icon: MonitorSmartphone },
];

function renderFormattedText(text) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <span key={idx} className="font-semibold">
        {part.slice(2, -2)}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function HomePage() {
  const [liveCountLabel, setLiveCountLabel] = useState('6K+');
  const {
    brandName,
    whatsappNumber,
    whatsappDirectUrl,
    phoneDisplay,
    playStoreUrl,
    appStoreUrl,
  } = useBranding();

  useEffect(() => {
    document.title = `${brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'} | Rental & Billing Software`;
    fetch(apiUrl('/api/public/stats'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.displayUsersCount >= 6000) {
          setLiveCountLabel('6K+');
        }
      })
      .catch(() => {});
  }, [brandName]);

  const trustStats = [
    { value: liveCountLabel, label: 'Active Users', icon: Users, color: '#1e3a8a', bg: 'rgba(30, 58, 138, 0.08)' },
    { value: '4+', label: 'Years in Business', icon: Calendar, color: '#4CAF50', bg: 'rgba(76, 175, 80, 0.08)' },
    { value: '99.9%', label: 'Uptime Guarantee', icon: CloudCheck, color: '#FF9800', bg: 'rgba(255, 152, 0, 0.08)' },
    { value: '24/7', label: 'Customer Support', icon: Headphones, color: '#9C27B0', bg: 'rgba(156, 39, 176, 0.08)' },
  ];

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden industrial-hero text-white py-12 md:py-20">
        <div className="absolute inset-0 blueprint-grid opacity-80 pointer-events-none" />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[680px] h-[280px] bg-[#f59e0b]/15 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center animate-fade-up">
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

          <h1
            className="text-[30px] sm:text-[42px] md:text-[52px] font-extrabold leading-[1.08] tracking-tight text-white mb-3"
          >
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

          {/* Hero CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              to="/signup"
              className="w-full sm:w-auto min-w-[210px] bg-[#f59e0b] hover:bg-[#d97706] text-[#0f172a] font-extrabold text-[16px] px-10 py-3.5 rounded-xl transition shadow-[0_8px_24px_rgba(245,158,11,0.35)] text-center"
            >
              Start Free Trial
            </Link>
            {!playStoreUrl && (
              <a
                href="https://github.com/Punitsihag/Shuttering/releases/latest/download/SKYWINN.apk"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[14px] px-7 py-3.5 rounded-xl transition shadow-md"
              >
                <PlayStoreIcon size={19} />
                ANDROID APP (.APK)
              </a>
            )}
            {!appStoreUrl && (
              <InstallAppButton
                platform="ios"
                label="IPHONE APP (iOS)"
                iconSize={17}
                className="w-full sm:w-auto min-w-[190px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-[#01276B] font-extrabold text-[14px] px-7 py-3.5 rounded-xl transition shadow-md cursor-pointer"
              />
            )}
            {playStoreUrl && (
              <a
                href={playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-w-[170px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-[#0f172a] font-bold text-[14.5px] px-8 py-3.5 rounded-xl transition shadow-md"
              >
                <PlayStoreIcon size={20} />
                ANDROID APP
              </a>
            )}
            {appStoreUrl && (
              <a
                href={appStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-w-[170px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-[#0f172a] font-bold text-[14.5px] px-8 py-3.5 rounded-xl transition shadow-md"
              >
                <AppleIcon size={20} color="#000000" />
                IPHONE APP
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 2. Stats Section */}
      <section className="bg-[#f8fafc] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-[28px] md:text-[36px] font-extrabold text-[#0f172a] tracking-tight mb-2">
              Trusted by Businesses Across India
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              Join thousands of scaffolding and shuttering businesses running their daily operations on our platform
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {trustStats.map((stat) => {
              const IconComp = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="p-6 rounded-xl bg-white border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col items-center text-center"
                >
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
                    style={{ backgroundColor: stat.bg }}
                  >
                    <IconComp size={26} style={{ color: stat.color }} />
                  </div>
                  <div className="text-[28px] md:text-[38px] font-extrabold text-[#0f172a] leading-tight mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm font-semibold text-slate-500">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Platforms Section */}
      <PlatformsSection variant="home" />

      {/* 4. 24-Feature Overview Section */}
      <section className="relative bg-gradient-to-br from-white to-[#f1f5f9] py-16">
        <div className="absolute inset-0 light-dot-pattern opacity-60 pointer-events-none" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#1e3a8a] text-[11px] font-bold uppercase tracking-wider mb-3">
              24+ Specialized ERP Modules
            </span>
            <h2 className="text-[26px] md:text-[34px] font-extrabold text-[#0f172a] tracking-tight leading-snug mb-3">
              Complete Scaffolding &amp; Shuttering Feature Suite
            </h2>
            <p className="text-slate-600 max-w-[760px] mx-auto leading-relaxed">
              Designed specifically for{' '}
              <span className="font-semibold text-[#0f172a]">scaffolding and shuttering rental businesses</span>.
              Manage inventory, sites, challans, GST billing, and financial reports in one unified platform.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES_DATA.map((feature) => (
              <article
                key={feature.title}
                className="p-5 rounded-xl bg-white border border-slate-200 hover:shadow-lg hover:border-[#1e3a8a]/25 transition-all"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${feature.color}18` }}
                  >
                    <FeatureIcon iconKey={feature.iconKey} color={feature.color} size={22} />
                  </div>
                  <h3 className="text-[16px] font-bold text-[#0f172a] leading-snug">
                    {feature.title}
                  </h3>
                </div>

                {feature.description && (
                  <p className="text-[13.5px] text-[#475569] leading-relaxed mb-3">
                    {feature.description}
                  </p>
                )}

                <ul className="list-disc pl-5 space-y-1 text-[12.8px] text-[#475569] leading-relaxed">
                  {feature.bullets.map((bullet, bIdx) => (
                    <li key={bIdx}>
                      {renderFormattedText(bullet.text)}
                      {bullet.subItems && bullet.subItems.length > 0 && (
                        <ul className="list-circle pl-4 mt-1 space-y-0.5 text-[12.3px]">
                          {bullet.subItems.map((sub, sIdx) => (
                            <li key={sIdx}>{renderFormattedText(sub)}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
