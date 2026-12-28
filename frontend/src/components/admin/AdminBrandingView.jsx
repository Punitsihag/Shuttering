import React, { useEffect, useState } from 'react';
import {
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Phone,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import AdminPermissionsGrid from './AdminPermissionsGrid';

export default function AdminBrandingView({
  brandForm,
  setBrandForm,
  brandLogoUrl,
  brandLogoPublicId,
  defaultPermsDraft,
  setDefaultPermsDraft,
  taskCatalog,
  logoFile,
  setLogoFile,
  brandSaving,
  logoUploading,
  onSaveBranding,
  onUploadLogo,
  onRemoveLogo,
}) {
  const [localPreview, setLocalPreview] = useState('');

  useEffect(() => {
    if (!logoFile) {
      setLocalPreview('');
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLocalPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const previewLogo = localPreview || brandLogoUrl || '/images/brand-logo.svg';
  const updateField = (key) => (e) =>
    setBrandForm((prev) => ({ ...prev, [key]: e.target.value }));

  const waClean = (brandForm.whatsappNumber || '').replace(/[^0-9]/g, '');

  return (
    <div className="space-y-6">
      {/* Live Website Header Preview */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Monitor size={14} /> Live Navigation &amp; Contact Preview
          </div>
          {localPreview && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
              Unsaved Logo Preview
            </span>
          )}
        </div>

        <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm">
          <div className="bg-[#1e3a8a] text-white px-5 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={previewLogo}
                alt="Preview Logo"
                className="w-10 h-8 object-contain rounded shrink-0"
              />
              {brandForm.brandName ? (
                <span className="text-sm sm:text-base font-bold tracking-tight truncate">
                  {brandForm.brandName}
                </span>
              ) : (
                <span className="text-xs italic text-white/60">(Name removed — logo only)</span>
              )}
            </div>
            <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-white/80 shrink-0">
              <span>HOME</span>
              <span>PRODUCTS</span>
              <span>PRICING</span>
              <span className="px-3 py-1 rounded bg-[#4CAF50] text-white font-bold">LOGIN</span>
              {waClean && (
                <span className="px-3 py-1 rounded bg-[#66bb6a] text-white font-bold">
                  CONTACT US
                </span>
              )}
            </div>
          </div>
          <div className="bg-[#0f172a] text-slate-300 px-5 py-2.5 text-[11px] flex flex-wrap items-center gap-4">
            <span>WhatsApp: <strong className="text-white">{waClean || 'Hidden'}</strong></span>
            <span>Phone: <strong className="text-white">{brandForm.phoneDisplay || '—'}</strong></span>
            <span>Email: <strong className="text-white">{brandForm.supportEmail || '—'}</strong></span>
          </div>
        </div>
      </div>

      {/* Row 1: Brand Name + Cloudinary Logo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company / Brand Name */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">Company / Brand Name</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Displayed across public pages, login, signup, legal pages, and dashboards. Add, update, remove, or reset anytime.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0f172a] mb-1.5">
              Brand / Company Name
            </label>
            <input
              type="text"
              value={brandForm.brandName}
              onChange={updateField('brandName')}
              placeholder="SKYWINN SCAFFOLDING AND SHUTTERING"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={brandSaving}
              onClick={() => onSaveBranding()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Save size={13} /> {brandSaving ? 'Saving...' : 'Save Name & Details'}
            </button>
            <button
              type="button"
              disabled={brandSaving}
              onClick={() => onSaveBranding({ brandName: '' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Trash2 size={13} /> Remove Name
            </button>
            <button
              type="button"
              disabled={brandSaving}
              onClick={() => onSaveBranding({ resetBrandName: true })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0f172a] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <RotateCcw size={13} /> Reset Default
            </button>
          </div>
        </div>

        {/* Cloudinary Logo Studio */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">Brand Logo (Cloudinary Storage)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload PNG, JPG, WEBP, or SVG up to 5 MB. Updating or removing deletes the previous asset from Cloudinary.
            </p>
          </div>

          <form onSubmit={onUploadLogo} className="space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-slate-300 hover:border-[#1e3a8a] rounded-xl bg-slate-50/70 cursor-pointer transition text-center">
              <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 shadow-sm p-1.5 flex items-center justify-center overflow-hidden">
                <img src={previewLogo} alt="Logo Preview" className="w-full h-full object-contain" />
              </div>
              <div className="text-xs font-bold text-[#0f172a] flex items-center gap-1.5">
                <ImageIcon size={14} className="text-[#1e3a8a]" />
                {logoFile ? logoFile.name : 'Click to select a new logo image'}
              </div>
              <div className="text-[11px] text-slate-500 truncate max-w-full">
                {brandLogoUrl
                  ? `Cloudinary ID: ${brandLogoPublicId}`
                  : 'Currently using default built-in logo'}
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={logoUploading || !logoFile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Upload size={14} />
                {logoUploading ? 'Uploading...' : brandLogoUrl ? 'Update Logo' : 'Add Logo'}
              </button>

              {brandLogoUrl && (
                <button
                  type="button"
                  disabled={logoUploading}
                  onClick={onRemoveLogo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={14} /> Remove Logo
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Row 2: Complete Contact, WhatsApp, Address & Store Links */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Complete Contact, WhatsApp, Address &amp; App Links
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Admin controls every phone, WhatsApp, support email, address, footer tagline, and mobile app link shown across the site. Leave a field empty to remove/hide it.
            </p>
          </div>
          <button
            type="button"
            disabled={brandSaving}
            onClick={() => onSaveBranding()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save size={14} /> {brandSaving ? 'Saving...' : 'Save Contact Details'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <MessageCircle size={13} className="text-[#25D366]" /> WhatsApp Number (Country Code + Digits)
            </label>
            <input
              type="text"
              value={brandForm.whatsappNumber}
              onChange={updateField('whatsappNumber')}
              placeholder="e.g. 919876543210"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
            <div className="text-[11px] text-slate-500 mt-1">
              {waClean ? `Link: https://web.whatsapp.com/send?phone=${waClean}` : 'WhatsApp buttons hidden when blank'}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <Phone size={13} className="text-[#1e3a8a]" /> Display Phone Number
            </label>
            <input
              type="text"
              value={brandForm.phoneDisplay}
              onChange={updateField('phoneDisplay')}
              placeholder="e.g. +91 98765 43210"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <Mail size={13} className="text-[#1e3a8a]" /> Support Email
            </label>
            <input
              type="email"
              value={brandForm.supportEmail}
              onChange={updateField('supportEmail')}
              placeholder="support@skywinnshuttering.com"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <Mail size={13} className="text-slate-500" /> Grievance / Privacy Email
            </label>
            <input
              type="email"
              value={brandForm.grievanceEmail}
              onChange={updateField('grievanceEmail')}
              placeholder="grievance@skywinnshuttering.com"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <MapPin size={13} className="text-[#1e3a8a]" /> Office / Company Address
            </label>
            <input
              type="text"
              value={brandForm.companyAddress}
              onChange={updateField('companyAddress')}
              placeholder="Full registered office address"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#0f172a] mb-1.5">
              Website Footer Tagline / Description
            </label>
            <textarea
              rows={2}
              value={brandForm.tagline}
              onChange={updateField('tagline')}
              placeholder="Short description shown in footer"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <Globe size={13} className="text-emerald-600" /> Android Play Store URL (Optional)
            </label>
            <input
              type="url"
              value={brandForm.playStoreUrl}
              onChange={updateField('playStoreUrl')}
              placeholder="https://play.google.com/..."
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a] mb-1.5">
              <Globe size={13} className="text-slate-600" /> iPhone App Store URL (Optional)
            </label>
            <input
              type="url"
              value={brandForm.appStoreUrl}
              onChange={updateField('appStoreUrl')}
              placeholder="https://apps.apple.com/..."
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>
        </div>
      </div>

      {/* Row 3: Default Permissions Policy for New Signups */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Default Task Policy for New Company Signups
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every newly registered company will inherit these Allow / Deny permissions automatically.
            </p>
          </div>
          <button
            type="button"
            disabled={brandSaving}
            onClick={() => onSaveBranding()}
            className="px-4 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {brandSaving ? 'Saving...' : 'Save Default Policy'}
          </button>
        </div>

        <AdminPermissionsGrid
          tasks={taskCatalog}
          permissions={defaultPermsDraft}
          onChangePermissions={setDefaultPermsDraft}
        />
      </div>
    </div>
  );
}
