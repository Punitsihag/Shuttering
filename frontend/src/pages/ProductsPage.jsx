import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Laptop } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { MobileAppMockup, WebAppMockup } from '../components/MockupVisuals';
import { AppleIcon, PlayStoreIcon } from '../components/StoreIcons';
import { useBranding } from '../context/BrandingContext';

const WEB_BULLETS = [
  { label: 'Accessibility', detail: 'Access from any Windows, Mac, or Linux computer using a modern web browser.' },
  { label: 'Real-time Updates', detail: 'See live godown stock, site balances, challans, and payments updated instantly.' },
  { label: 'Automation', detail: 'Automate bulk monthly/weekly bills, challan series, GST calculations, and E-Way Bills.' },
  { label: 'Security', detail: 'Role-based staff permissions, activity logs, and automated daily cloud backups.' },
  { label: 'Reporting', detail: 'Export GSTR-1, GSTR-3B, party ledgers, registers, and pending item reports to Excel or PDF.' },
];

const MOBILE_BULLETS = [
  { label: 'On-the-go Access', detail: 'Manage sites, parties, and godown inventory right from the construction site or yard.' },
  { label: 'Seamless Integration', detail: 'Changes made on Android or iPhone sync automatically with your desktop web app.' },
  { label: 'Full Features', detail: 'Issue items, receive returns, record lost/damaged items, create bills, and share via WhatsApp.' },
  { label: 'Intuitive Interface', detail: 'Designed specifically for shuttering store owners and field staff with zero training needed.' },
  { label: 'Offline Functionality', detail: 'Continue working smoothly even in low-network construction site areas.' },
];

export default function ProductsPage() {
  const { brandName, playStoreUrl, appStoreUrl } = useBranding();

  useEffect(() => {
    document.title = `Products – ${brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'}`;
  }, [brandName]);

  return (
    <div className="bg-[#f8fafc] min-h-[70vh]">
      <PageHeader
        title="Our Products"
        subtitle="Manage your scaffolding and shuttering rental business seamlessly from desktop, laptop, tablet, or mobile phone."
        minHeight="min-h-[28vh]"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        {/* Card 1 */}
        <div className="bg-white rounded-lg border border-black/8 p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <WebAppMockup />
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#1e3a8a] mb-3">
              Online Web Application
            </h2>
            <p className="text-[#475569] leading-relaxed mb-5">
              Full-powered cloud ERP designed for laptops and desktop computers to handle
              high-volume billing, inventory audits, and GST filing effortlessly.
            </p>
            <ul className="space-y-3 mb-6">
              {WEB_BULLETS.map((item) => (
                <li key={item.label} className="flex items-start gap-2.5 text-sm text-[#334155]">
                  <CheckCircle2 size={18} className="text-[#4CAF50] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#1e3a8a]">{item.label}:</strong> {item.detail}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold px-6 py-2.5 rounded-md text-sm"
            >
              <Laptop size={18} />
              WEB APP
            </Link>
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white rounded-lg border border-black/8 p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="order-2 md:order-1">
            <h2 className="text-2xl md:text-3xl font-bold text-[#1e3a8a] mb-3">
              Mobile Applications
            </h2>
            <p className="text-[#475569] leading-relaxed mb-5">
              Native Android and iOS apps built for godown supervisors, store owners, and field
              teams to create challans, check site balances, and send bills on the go.
            </p>
            <ul className="space-y-3 mb-6">
              {MOBILE_BULLETS.map((item) => (
                <li key={item.label} className="flex items-start gap-2.5 text-sm text-[#334155]">
                  <CheckCircle2 size={18} className="text-[#4CAF50] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#1e3a8a]">{item.label}:</strong> {item.detail}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              {playStoreUrl && (
                <a
                  href={playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#4CAF50] hover:bg-[#45a049] text-white font-bold px-6 py-2.5 rounded-md text-sm"
                >
                  <PlayStoreIcon size={18} />
                  PLAY STORE
                </a>
              )}
              {appStoreUrl && (
                <a
                  href={appStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-[#1e3a8a] text-[#1e3a8a] hover:bg-blue-50 font-bold px-6 py-2.5 rounded-md text-sm"
                >
                  <AppleIcon size={18} color="#1e3a8a" />
                  APP STORE
                </a>
              )}
            </div>
          </div>
          <div className="order-1 md:order-2">
            <MobileAppMockup />
          </div>
        </div>
      </div>
    </div>
  );
}
