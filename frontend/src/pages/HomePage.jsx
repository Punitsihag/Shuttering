import React, { useEffect, useState } from 'react';
import { apiUrl } from '../api/client';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CloudCheck,
  Headphones,
  MonitorSmartphone,
  Package,
  PlayCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import FeatureIcon from '../components/FeatureIcon';
import PlatformsSection from '../components/PlatformsSection';
import { AppleIcon, PlayStoreIcon } from '../components/StoreIcons';
import { FEATURES_DATA } from '../data/features';
import { useBranding } from '../context/BrandingContext';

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
    whatsappDemoUrl,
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
      <section className="relative overflow-hidden bg-[#1e3a8a] text-white py-10 md:py-16">
        <div className="absolute inset-0 hero-dot-pattern pointer-events-none" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Top Pill Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
            <Link
              to="/video-tutorials?video=business-profile"
              className="inline-flex items-center gap-2 bg-white/95 hover:bg-white text-[#1e3a8a] font-bold text-[15px] px-4 py-2 rounded-[6px] border border-white/85 shadow-sm transition"
            >
              <PlayCircle size={18} />
              Watch demo videos
            </Link>
            {whatsappNumber && (
              <a
                href={whatsappDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white/95 hover:bg-white text-[#1e3a8a] font-bold text-[15px] px-4 py-2 rounded-[6px] border border-white/85 shadow-sm transition"
              >
                🚀 Book Free Demo
              </a>
            )}
          </div>

          {whatsappNumber && (
            <p className="text-[13.5px] text-white/90 mb-6">
              Contact us:{' '}
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#25D366] font-bold underline"
              >
                WhatsApp {phoneDisplay || whatsappNumber}
              </a>
            </p>
          )}

          <h1
            className="text-[28px] md:text-[48px] font-bold leading-[1.1] text-white mb-2.5"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.2)' }}
          >
            Scaffolding &amp; Shuttering ERP
          </h1>

          <p className="text-[15.2px] md:text-[19.2px] text-white/95 font-normal mb-3">
            Complete Business Management Solution
          </p>

          <p className="max-w-[900px] mx-auto text-white/90 text-[15px] md:text-base leading-relaxed mb-8">
            Scaffolding and shuttering business management in one place. Our all-in-one ERP covers
            billing and invoicing, inventory management, GST compliance, and customer tracking –
            everything you need in a single, powerful platform.
          </p>

          {/* 4-Column Glassmorphic Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-[1050px] mx-auto mb-9">
            {HERO_HIGHLIGHTS.map((item) => {
              const IconComp = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 md:p-5 rounded-lg bg-white/10 border border-white/20 flex flex-col items-center text-center"
                >
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center mb-3">
                    <IconComp size={22} className="text-white" />
                  </div>
                  <h3 className="text-[15px] md:text-base font-bold text-white mb-1">{item.title}</h3>
                  <p className="text-[13px] text-white/85 leading-snug">{item.subtitle}</p>
                </div>
              );
            })}
          </div>

          {/* Hero CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/signup"
              className="w-full sm:w-auto min-w-[200px] bg-[#4CAF50] hover:bg-[#45a049] text-white font-semibold text-[16.8px] px-11 py-3.5 rounded-lg transition shadow-[0_4px_16px_rgba(76,175,80,0.5)] text-center"
            >
              Start Free Trial
            </Link>
            {playStoreUrl && (
              <a
                href={playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-w-[170px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-black font-semibold text-[15.2px] px-9 py-3.5 rounded-lg transition shadow-[0_4px_16px_rgba(0,0,0,0.1)]"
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
                className="w-full sm:w-auto min-w-[170px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-black font-semibold text-[15.2px] px-9 py-3.5 rounded-lg transition shadow-[0_4px_16px_rgba(0,0,0,0.1)]"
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
            <h2 className="text-[28px] md:text-[36px] font-bold text-[#1e3a8a] mb-2">
              Trusted by Businesses Across India
            </h2>
            <p className="text-[#64748b] max-w-2xl mx-auto">
              Join thousands of scaffolding businesses that trust our platform for their daily
              operations
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {trustStats.map((stat) => {
              const IconComp = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="p-6 rounded-lg bg-white border border-black/8 flex flex-col items-center text-center"
                >
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center mb-3"
                    style={{ backgroundColor: stat.bg }}
                  >
                    <IconComp size={26} style={{ color: stat.color }} />
                  </div>
                  <div className="text-[28px] md:text-[40px] font-bold text-[#1e3a8a] leading-tight mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm font-medium text-[#64748b]">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Platforms Section */}
      <PlatformsSection variant="home" />

      {/* 4. 24-Feature Overview Section */}
      <section className="relative bg-gradient-to-br from-white to-[#f1f5f9] py-14 md:py-18">
        <div className="absolute inset-0 light-dot-pattern opacity-60 pointer-events-none" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-[25px] font-bold text-[#1e3a8a] leading-snug mb-3">
              Scaffolding &amp; Shuttering ERP – Complete Feature Overview
            </h2>
            <p className="text-[#64748b] max-w-[800px] mx-auto leading-relaxed mb-2">
              A powerful, modern system designed specifically for{' '}
              <span className="font-semibold">scaffolding and shuttering rental businesses</span>.
              Manage inventory, sites, billing, and reports — all in one secure platform.
            </p>
            <p className="text-[#94a3b8] italic text-[13px]">
              Use this on website, brochure, and onboarding material.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES_DATA.map((feature) => (
              <article
                key={feature.title}
                className="p-5 rounded-lg bg-white border border-black/8 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 rounded-md flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${feature.color}18` }}
                  >
                    <FeatureIcon iconKey={feature.iconKey} color={feature.color} size={22} />
                  </div>
                  <h3 className="text-[16px] font-semibold text-[#1e3a8a] leading-snug">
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
