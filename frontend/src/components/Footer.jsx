import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useBranding } from '../context/BrandingContext';

const QUICK_LINKS = [
  { label: 'Products', to: '/products' },
  { label: 'About Us', to: '/about' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Contact Us', to: '/contact' },
  { label: 'Tutorials', to: '/tutorials' },
];

const LEGAL_LINKS = [
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms & Conditions', to: '/terms-and-conditions' },
  { label: 'Shipping Policy', to: '/shipping-policy' },
  { label: 'Refund Policy', to: '/refund-and-cancelation' },
  { label: 'Account & Data deletion', to: '/account-data-deletion' },
];

export default function Footer() {
  const {
    brandName,
    effectiveLogoUrl,
    tagline,
    phoneDisplay,
    telHref,
    whatsappNumber,
    whatsappDirectUrl,
    supportEmail,
    companyAddress,
  } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <footer className="bg-[#1e3a8a] text-white pt-10 pb-7 md:pt-14 md:pb-9">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8">
          {/* Column 1 */}
          <div className="md:col-span-4">
            <div className="flex items-center gap-3 mb-4">
              {effectiveLogoUrl && (
                <img
                  src={effectiveLogoUrl}
                  alt={displayBrand}
                  className="w-[48px] h-[36px] object-contain rounded shrink-0"
                />
              )}
              {brandName && (
                <span className="text-lg font-bold text-white leading-snug">{brandName}</span>
              )}
            </div>
            <p className="text-sm text-white/85 leading-relaxed mb-4">
              {tagline || 'Complete scaffolding & shuttering rental billing, inventory, GST & challan management software built for businesses across India.'}
            </p>
            <p className="text-sm text-white/85 font-bold">© 2026 {displayBrand}</p>
            <p className="text-sm text-white/80">All rights reserved.</p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="md:col-span-2">
            <h3 className="text-base font-bold text-white mb-4">Quick Links</h3>
            <ul className="space-y-2.5">
              {QUICK_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-sm text-white/85 hover:text-white hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Legal */}
          <div className="md:col-span-3">
            <h3 className="text-base font-bold text-white mb-4">Legal</h3>
            <ul className="space-y-2.5">
              {LEGAL_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-sm text-white/85 hover:text-white hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Get in Touch */}
          <div className="md:col-span-3">
            <h3 className="text-base font-bold text-white mb-4">Get in Touch</h3>
            <div className="space-y-3 text-sm">
              {phoneDisplay && (
                <a
                  href={telHref}
                  className="flex items-center gap-2 text-white/90 hover:text-white hover:underline"
                >
                  <Phone size={16} className="shrink-0" />
                  <span>{phoneDisplay}</span>
                </a>
              )}
              {whatsappNumber && (
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-white/90 hover:text-white hover:underline"
                >
                  <MessageCircle size={16} className="shrink-0 text-[#25D366]" />
                  <span>WhatsApp {phoneDisplay || whatsappNumber}</span>
                </a>
              )}
              {supportEmail && (
                <a
                  href={`mailto:${supportEmail}`}
                  className="flex items-center gap-2 text-white/90 hover:text-white hover:underline"
                >
                  <Mail size={16} className="shrink-0" />
                  <span>{supportEmail}</span>
                </a>
              )}
              {companyAddress && (
                <div className="flex items-start gap-2 text-white/85">
                  <MapPin size={16} className="shrink-0 mt-0.5" />
                  <span className="text-[13px] leading-snug">{companyAddress}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <hr className="border-white/20 my-6" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-white/80 text-center sm:text-left">
          <p>© 2026 {displayBrand}. All rights reserved.</p>
          <p>Made for scaffolding &amp; shuttering businesses across India</p>
        </div>
      </div>
    </footer>
  );
}
