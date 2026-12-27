import React, { useEffect } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { useBranding } from '../context/BrandingContext';

export default function ContactPage() {
  const {
    brandName,
    whatsappNumber,
    whatsappDirectUrl,
    phoneDisplay,
    telHref,
    supportEmail,
    companyAddress,
  } = useBranding();

  useEffect(() => {
    document.title = `Contact – ${brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'}`;
  }, [brandName]);

  return (
    <div className="bg-[#f8fafc] min-h-[72vh]">
      <PageHeader title="Reach Out Our Team" tone="primary" minHeight="min-h-[26vh]" />

      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white p-6 sm:p-8 rounded-lg border border-black/8">
          <h2 className="text-2xl font-bold text-[#1e3a8a] text-center mb-6">Contact Us</h2>
          <div className="space-y-4">
            {whatsappNumber && (
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 p-4 rounded-lg bg-[#ecfdf5] border border-[#bbf7d0] text-[#166534] hover:bg-[#dcfce7]"
              >
                <MessageCircle size={26} className="text-[#25D366] shrink-0" />
                <div>
                  <div className="text-xs font-bold">WhatsApp</div>
                  <div className="text-base font-bold">{phoneDisplay || whatsappNumber}</div>
                </div>
              </a>
            )}

            {phoneDisplay && (
              <a
                href={telHref}
                className="flex items-center gap-4 p-4 rounded-lg bg-[#f1f5f9] border border-[#cbd5e1] text-[#1e3a8a] hover:bg-[#e2e8f0]"
              >
                <Phone size={24} className="text-[#1e3a8a] shrink-0" />
                <div>
                  <div className="text-xs font-bold">Phone</div>
                  <div className="text-base font-bold">{phoneDisplay}</div>
                </div>
              </a>
            )}

            {supportEmail && (
              <a
                href={`mailto:${supportEmail}`}
                className="flex items-center gap-4 p-4 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-[#334155] hover:bg-[#f1f5f9]"
              >
                <Mail size={24} className="text-[#475569] shrink-0" />
                <div>
                  <div className="text-xs font-bold">Email</div>
                  <div className="text-base font-bold">{supportEmail}</div>
                </div>
              </a>
            )}

            {companyAddress && (
              <div className="flex items-start gap-4 p-4 rounded-lg bg-white border border-[#e2e8f0] text-[#334155]">
                <MapPin size={24} className="text-[#1e3a8a] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#1e3a8a]">Address</div>
                  <div className="text-sm leading-relaxed">{companyAddress}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
