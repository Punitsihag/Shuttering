import React from 'react';
import { Link } from 'react-router-dom';
import { Laptop, Smartphone, Tablet } from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { ANDROID_APK_URL, openInstallAppGuide } from './InstallAppPrompt';

export default function PlatformsSection({
  subtitle = "Work seamlessly across all platforms. Manage your business from your computer, mobile app, or tablet - we've got you covered wherever you are.",
  variant = 'home',
}) {
  const { playStoreUrl, appStoreUrl } = useBranding();
  const cards = [
    {
      title: variant === 'pricing' ? 'Web Browser' : 'Laptop & Desktop',
      description:
        variant === 'pricing'
          ? 'Access from any computer or laptop'
          : 'Access from any computer or laptop with full functionality',
      icon: Laptop,
      color: '#1e3a8a',
      bg: 'rgba(30, 58, 138, 0.1)',
      to: '/dashboard/current-account',
    },
    {
      title: 'Android App (.apk)',
      description:
        variant === 'pricing'
          ? 'Direct free APK download (no Play Store)'
          : 'Direct free SKYWINN.apk download — auto-updates live',
      icon: Smartphone,
      color: '#4CAF50',
      bg: 'rgba(76, 175, 80, 0.12)',
      href: playStoreUrl || ANDROID_APK_URL,
      badge: 'Download .APK (Free)',
    },
    {
      title: variant === 'pricing' ? 'iOS App' : 'iPhone App (iOS)',
      description: 'Free permanent install via Safari (iPhone & iPad)',
      icon: Smartphone,
      color: '#2196F3',
      bg: 'rgba(33, 150, 243, 0.12)',
      href: appStoreUrl || null,
      installPlatform: !appStoreUrl ? 'ios' : null,
      badge: !appStoreUrl ? 'Tap for iOS Install' : null,
    },
    {
      title: 'Tablet Support',
      description: 'Optimized for tablets and larger screens',
      icon: Tablet,
      color: '#FF9800',
      bg: 'rgba(255, 152, 0, 0.12)',
      to: '/products',
    },
  ];

  return (
    <section className="bg-white py-16 border-y border-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold uppercase tracking-wider mb-3">
            Cross-Platform ERP
          </span>
          <h2 className="text-3xl md:text-[2.35rem] font-extrabold text-[#0f172a] tracking-tight mb-3">
            Access From All Your Devices
          </h2>
          <p className="text-slate-600 max-w-3xl mx-auto text-base md:text-[1.02rem] leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {cards.map((card) => {
            const IconComp = card.icon;
            const inner = (
              <div className="p-6 h-full flex flex-col items-center text-center rounded-xl bg-white border border-slate-200 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-[#1e3a8a]/30">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
                  style={{ backgroundColor: card.bg }}
                >
                  <IconComp size={30} style={{ color: card.color }} />
                </div>
                <h3 className="text-lg font-bold text-[#0f172a] mb-2">{card.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                {card.badge && (
                  <span className="mt-3 inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    {card.badge}
                  </span>
                )}
              </div>
            );

            if (card.installPlatform) {
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => openInstallAppGuide(card.installPlatform)}
                  className="block w-full text-left cursor-pointer"
                >
                  {inner}
                </button>
              );
            }

            return card.href ? (
              <a
                key={card.title}
                href={card.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                {inner}
              </a>
            ) : (
              <Link key={card.title} to={card.to} className="block">
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
