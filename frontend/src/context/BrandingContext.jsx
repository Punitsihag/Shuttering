import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiUrl } from '../api/client';

export const DEFAULT_BRANDING = {
  brandName: 'SKYWINN SCAFFOLDING AND SHUTTERING',
  logoUrl: '',
  whatsappNumber: '917976757979',
  phoneDisplay: '+91 7976757979',
  supportEmail: 'support@skywinnshuttering.com',
  grievanceEmail: 'support@skywinnshuttering.com',
  companyAddress: '4th Floor, 648/A, Om Chambers, Binnamangala, Indiranagar, Bengaluru - 560038',
  tagline: 'Complete scaffolding & shuttering rental billing, inventory, GST & challan management software built for businesses across India.',
  playStoreUrl: 'https://play.google.com/store/apps/details?id=com.pad.rental.shuttering.store.shutteringapp',
  appStoreUrl: 'https://apps.apple.com/in/app/shuttering-scaffolding-app/id6605935322',
};

export const DEFAULT_BRAND_NAME = DEFAULT_BRANDING.brandName;
export const DEFAULT_LOGO_URL = '/images/brand-logo.svg';

function buildDerived(data) {
  const wa = (data.whatsappNumber || '').replace(/[^0-9]/g, '');
  const telDigits = (data.phoneDisplay || wa).replace(/[^0-9+]/g, '');
  const waBase = wa ? `https://web.whatsapp.com/send?phone=${wa}` : '#';
  const waDemo = wa
    ? `${waBase}&text=${encodeURIComponent('Hi, I would like to know more about your scaffolding rental management system.')}`
    : '#';
  const waPricing = wa
    ? `${waBase}&text=${encodeURIComponent('Hi, I would like to know more about your pricing plans for scaffolding rental management system.')}`
    : '#';
  return {
    ...data,
    effectiveLogoUrl: data.logoUrl && data.logoUrl.trim() ? data.logoUrl.trim() : DEFAULT_LOGO_URL,
    whatsappDirectUrl: waBase,
    whatsappDemoUrl: waDemo,
    whatsappPricingUrl: waPricing,
    telHref: telDigits ? `tel:${telDigits}` : '#',
  };
}

const BrandingContext = createContext({
  ...buildDerived(DEFAULT_BRANDING),
  loaded: false,
  refreshBranding: async () => {},
  setBrandingState: () => {},
});

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULT_BRANDING);
  const [loaded, setLoaded] = useState(false);

  const applyPatch = useCallback((next) => {
    if (!next || typeof next !== 'object') return;
    setBranding((prev) => ({
      brandName: typeof next.brandName === 'string' ? next.brandName : prev.brandName,
      logoUrl: typeof next.logoUrl === 'string' ? next.logoUrl : prev.logoUrl,
      whatsappNumber: typeof next.whatsappNumber === 'string' ? next.whatsappNumber : prev.whatsappNumber,
      phoneDisplay: typeof next.phoneDisplay === 'string' ? next.phoneDisplay : prev.phoneDisplay,
      supportEmail: typeof next.supportEmail === 'string' ? next.supportEmail : prev.supportEmail,
      grievanceEmail: typeof next.grievanceEmail === 'string' ? next.grievanceEmail : prev.grievanceEmail,
      companyAddress: typeof next.companyAddress === 'string' ? next.companyAddress : prev.companyAddress,
      tagline: typeof next.tagline === 'string' ? next.tagline : prev.tagline,
      playStoreUrl: typeof next.playStoreUrl === 'string' ? next.playStoreUrl : prev.playStoreUrl,
      appStoreUrl: typeof next.appStoreUrl === 'string' ? next.appStoreUrl : prev.appStoreUrl,
    }));
  }, []);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/public/branding'));
      if (!res.ok) return;
      const data = await res.json();
      applyPatch(data);
    } catch {
      // Keep defaults if offline
    } finally {
      setLoaded(true);
    }
  }, [applyPatch]);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider
      value={{
        ...buildDerived(branding),
        loaded,
        refreshBranding,
        setBrandingState: applyPatch,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
