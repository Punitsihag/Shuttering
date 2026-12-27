import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useBranding } from '../../context/BrandingContext';

const INDIAN_STATE_CODES = [
  'ANDHRA PRADESH (37)', 'ASSAM (18)', 'BIHAR (10)', 'CHHATTISGARH (22)', 'DELHI (07)',
  'GOA (30)', 'GUJARAT (24)', 'HARYANA (06)', 'HIMACHAL PRADESH (02)', 'JHARKHAND (20)',
  'KARNATAKA (29)', 'KERALA (32)', 'MADHYA PRADESH (23)', 'MAHARASHTRA (27)', 'ODISHA (21)',
  'PUNJAB (03)', 'RAJASTHAN (08)', 'TAMIL NADU (33)', 'TELANGANA (36)', 'UTTAR PRADESH (09)',
  'UTTARAKHAND (05)', 'WEST BENGAL (19)',
];

const RESTRICTED_PERMISSIONS = [
  'Create/Edit Party',
  'View Party',
  'Create/Edit Site',
  'Create/Edit Quotation',
  'View Quotation',
  'Create Challan',
  'View Challan',
  'View Ledger',
  'Edit Challan',
  'Delete Challan',
  'View Stock',
  'Create/Edit Stock',
  'Delete Stock',
  'Stock Transactions',
  'View/Receive Payment',
  'Delete Payment',
  'Create/Edit Invoice',
  'Delete Invoice',
];

function BackHeader({ title, onBack, rightSlot }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-[24px] font-bold text-[#223354]">{title}</h1>
      </div>
      {rightSlot}
    </div>
  );
}

function PasswordInput({ label, value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="block text-xs font-semibold mb-1">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value || ''}
          onChange={onChange}
          className="w-full px-3 py-2 pr-9 border border-slate-300 rounded-[4px] text-sm"
        />
        <button
          type="button"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => setShow((s) => !s)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          {show ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. BUSINESS PROFILE (Alt+P — /management/profile/details)
 * ==========================================================================*/
export function BusinessProfileView({
  user,
  profileForm,
  setProfileForm,
  settings,
  setSettings,
  onSaveProfileAndSettings,
  onUploadMedia,
  onRemoveMedia,
  profileMsg,
  pwdForm,
  setPwdForm,
  onChangePassword,
  pwdMsg,
  pwdErr,
  onBack,
}) {
  const s = settings || {};
  const [mediaBusy, setMediaBusy] = useState('');

  const handleImagePick = async (mediaField, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadMedia) return;
    setMediaBusy(mediaField);
    try {
      await onUploadMedia(mediaField, file);
    } finally {
      setMediaBusy('');
    }
  };

  const handleImageRemove = async (mediaField) => {
    if (!onRemoveMedia) return;
    setMediaBusy(mediaField);
    try {
      await onRemoveMedia(mediaField);
    } finally {
      setMediaBusy('');
    }
  };

  const isValidImageUrl = (val) =>
    typeof val === 'string' && (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:'));

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BackHeader title="My Business Profile" onBack={onBack} />
          <span className="px-3.5 py-1 rounded-full text-xs font-bold bg-[#e0f2f1] text-[#00695c] border border-[#b2dfdb]">
            Plan: {user?.planType || 'FREE_TRIAL'}
          </span>
        </div>

        {profileMsg && (
          <div className="p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">
            {profileMsg}
          </div>
        )}

        <form onSubmit={onSaveProfileAndSettings} className="space-y-6 text-sm text-[#223354]">
          {/* 1. Media Upload Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-4 border-b border-slate-200">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">Business Logo (Cloudinary):</div>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded border border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden">
                  {isValidImageUrl(s.logoDataUrl) ? (
                    <img src={s.logoDataUrl} alt="Logo" className="w-full h-full object-contain" />
                  ) : (
                    <Camera size={24} className="text-slate-400" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 rounded-[4px] text-xs font-bold cursor-pointer hover:bg-slate-50">
                      <Camera size={14} /> {mediaBusy === 'logo' ? 'Uploading...' : isValidImageUrl(s.logoDataUrl) ? 'Update Logo' : 'Upload Logo'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" disabled={mediaBusy === 'logo'} onChange={(e) => handleImagePick('logo', e)} />
                    </label>
                    {isValidImageUrl(s.logoDataUrl) && (
                      <button
                        type="button"
                        disabled={mediaBusy === 'logo'}
                        onClick={() => handleImageRemove('logo')}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[4px] bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">PNG, JPG, WEBP OR SVG (STORED IN CLOUDINARY).</div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">Signature (Cloudinary):</div>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded border border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden">
                  {isValidImageUrl(s.signatureDataUrl) ? (
                    <img src={s.signatureDataUrl} alt="Signature" className="w-full h-full object-contain" />
                  ) : (
                    <Camera size={24} className="text-slate-400" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 rounded-[4px] text-xs font-bold cursor-pointer hover:bg-slate-50">
                      <Camera size={14} /> {mediaBusy === 'signature' ? 'Uploading...' : isValidImageUrl(s.signatureDataUrl) ? 'Update Signature' : 'Upload Signature'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" disabled={mediaBusy === 'signature'} onChange={(e) => handleImagePick('signature', e)} />
                    </label>
                    {isValidImageUrl(s.signatureDataUrl) && (
                      <button
                        type="button"
                        disabled={mediaBusy === 'signature'}
                        onClick={() => handleImageRemove('signature')}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[4px] bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">PNG, JPG, WEBP OR SVG (STORED IN CLOUDINARY).</div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(s.addSignatureOnPdf)}
                      onChange={(e) => setSettings((p) => ({ ...p, addSignatureOnPdf: e.target.checked }))}
                      className="w-4 h-4 accent-[#2c4762]"
                    />
                    <span>Add signature on PDFs</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Business Details */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#223354]">Business Details:</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">GSTIN (Optional)</label>
                <input
                  type="text"
                  value={profileForm.gstin}
                  onChange={(e) => setProfileForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Business Name *</label>
                <input
                  type="text"
                  required
                  value={profileForm.companyName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Org Reg. No.</label>
                <input
                  type="text"
                  value={s.orgRegNo || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, orgRegNo: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Owner Name</label>
                <input
                  type="text"
                  value={profileForm.ownerName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, ownerName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
            </div>
          </div>

          {/* 3. Office / Billing Address & Godown Address */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#223354]">Office / Billing Address</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Address Line 1 *</label>
                  <input
                    type="text"
                    value={s.officeAddress1 ?? profileForm.address}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfileForm((p) => ({ ...p, address: val }));
                      setSettings((p) => ({ ...p, officeAddress1: val }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Address Line 2 (Optional)</label>
                  <input
                    type="text"
                    value={s.officeAddress2 || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, officeAddress2: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Place (Optional)</label>
                  <input
                    type="text"
                    value={s.officePlace ?? profileForm.city}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfileForm((p) => ({ ...p, city: val }));
                      setSettings((p) => ({ ...p, officePlace: val }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Pincode (Optional)</label>
                  <input
                    type="text"
                    value={s.officePincode || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, officePincode: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">State</label>
                <input
                  list="bp-states-list"
                  value={s.officeState ?? profileForm.state}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProfileForm((p) => ({ ...p, state: val }));
                    setSettings((p) => ({ ...p, officeState: val }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
                <datalist id="bp-states-list">
                  {INDIAN_STATE_CODES.map((st) => <option key={st} value={st} />)}
                </datalist>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#223354]">Godown Address</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Address Line 1 *</label>
                  <input
                    type="text"
                    value={s.godownAddress1 || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, godownAddress1: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Address Line 2 (Optional)</label>
                  <input
                    type="text"
                    value={s.godownAddress2 || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, godownAddress2: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Place (Optional)</label>
                  <input
                    type="text"
                    value={s.godownPlace || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, godownPlace: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Pincode (Optional)</label>
                  <input
                    type="text"
                    value={s.godownPincode || ''}
                    onChange={(e) => setSettings((p) => ({ ...p, godownPincode: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">State</label>
                <input
                  list="bp-states-list"
                  value={s.godownState || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, godownState: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
            </div>
          </div>

          {/* 4. Contact/HSN/SAC */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h3 className="text-sm font-bold text-[#223354]">Contact/HSN/SAC</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Mobile</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Link Mobile Number"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 pr-16 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#1976d2]">
                    VERIFY
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">SAC Code(Optional)</label>
                <input
                  type="text"
                  value={s.sacCode || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, sacCode: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Apply SAC on Rental Entries</label>
                <select
                  value={s.applySacOnRental ? 'Yes' : 'No'}
                  onChange={(e) => setSettings((p) => ({ ...p, applySacOnRental: e.target.value === 'Yes' }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full px-3 py-2 border border-slate-200 rounded-[4px] text-sm bg-slate-100 text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">HSN Code(for eway bills)</label>
                <input
                  type="text"
                  value={s.hsnCode || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, hsnCode: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
            </div>
          </div>

          {/* 5. E-Way, E-Invoice, Gmail */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-200">
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#223354]">EWay Credentials for Creating Eway Bills(Optional)</div>
              <input
                type="text"
                placeholder="User Name"
                value={s.ewayUsername || ''}
                onChange={(e) => setSettings((p) => ({ ...p, ewayUsername: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
              <PasswordInput
                label="Password"
                value={s.ewayPassword}
                onChange={(e) => setSettings((p) => ({ ...p, ewayPassword: e.target.value }))}
              />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#223354]">E-Invoice Credentials for Creating E-Invoices(Optional)</div>
              <input
                type="text"
                placeholder="User Name"
                value={s.einvoiceUsername || ''}
                onChange={(e) => setSettings((p) => ({ ...p, einvoiceUsername: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
              <PasswordInput
                label="Password"
                value={s.einvoicePassword}
                onChange={(e) => setSettings((p) => ({ ...p, einvoicePassword: e.target.value }))}
              />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#223354]">Gmail credentials for email notifications (Optional)</div>
              <input
                type="email"
                placeholder="Email"
                value={s.gmailEmail || ''}
                onChange={(e) => setSettings((p) => ({ ...p, gmailEmail: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
              <PasswordInput
                label="App Password"
                value={s.gmailAppPassword}
                onChange={(e) => setSettings((p) => ({ ...p, gmailAppPassword: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase px-6 py-2.5 rounded-[4px] cursor-pointer"
            >
              SAVE PROFILE
            </button>
          </div>
        </form>
      </div>

      {/* Password Update Card */}
      <form onSubmit={onChangePassword} className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 max-w-xl space-y-3.5">
        <h2 className="text-base font-bold text-[#223354]">Change Account Password</h2>
        {pwdMsg && <div className="p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">{pwdMsg}</div>}
        {pwdErr && <div className="p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">{pwdErr}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="password" required placeholder="Current Password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
          <input type="password" required minLength={8} placeholder="New Password (min 8)" value={pwdForm.newPassword} onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
          <input type="password" required minLength={8} placeholder="Confirm New Password" value={pwdForm.confirmPassword} onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
        </div>
        <button type="submit" className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold px-5 py-2 rounded-[4px] text-xs uppercase cursor-pointer">
          Update Password
        </button>
      </form>
    </div>
  );
}

/* ============================================================================
 * 2. INVOICE & CHALLAN SETTINGS (/management/tnc) + SOFTWARE SETTINGS (Alt+S)
 * ==========================================================================*/
const SOFTWARE_TOGGLES = [
  { key: 'enableRecurringBills', title: 'Enable Monthly/Fortnightly/Weekly Bills', desc: 'Please turn on this switch if you generate bill on same account after regular interval, such as on every month, every week etc.' },
  { key: 'enableNewBillFormat', title: 'Enable new bill format (Simpler Format)', desc: 'You can select from OLD or NEW bill format, you should try both formats to know which is better for you.' },
  { key: 'enableMixBilling', title: 'Enable MIX type billing', desc: 'Enable MIX type billing (SQFT and PER ITEM billing in same account)' },
  { key: 'enableThermalPrinter', title: '3 inch thermal printer(For mobile)', desc: 'Turn on if you use 3 inch thermal printer' },
  { key: 'enableOneDayDiscount', title: 'Day discount on left items', desc: 'Enable one day discount on left items' },
  { key: 'enableOtherStore', title: 'Other store feature', desc: 'Enable feature to borrow items from other stores' },
  { key: 'enableMinimumDays', title: 'Minimum days feature', desc: 'Enable minimum days feature (example rent for min 10 days, 15 days)' },
  { key: 'enable30DaysMonth', title: 'Enable 30 days month feature', desc: 'If you turn this on then while counting the days every month will be considered as 30 days month and there will be 360 days in a year.' },
  { key: 'enableCompletedMonthlyCycles', title: 'Bill Only Completed Monthly Cycles', desc: 'Include rental items in an invoice only when their monthly billing cycle ends within the selected invoice date range.' },
  { key: 'enableAdvanceInvoicing', title: 'Enable advance invoicing', desc: 'If generate invoices while issuing the items, then turn this on.' },
];

export function SettingsFormView({ mode, settings, setSettings, onSave, savedMsg, onBack }) {
  if (!settings) return null;

  if (mode === 'invoice') {
    return (
      <form onSubmit={onSave} className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 space-y-6 text-sm text-[#223354]">
        <BackHeader title="Invoice & Challan Settings" onBack={onBack} />
        {savedMsg && <div className="p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">{savedMsg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Invoice Settings */}
          <div className="space-y-3.5">
            <h2 className="text-base font-bold text-[#223354] border-b border-slate-200 pb-1.5">Invoice Settings</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Invoice No Prefix</label>
                <input type="text" value={settings.invoicePrefix || ''} onChange={(e) => setSettings((s) => ({ ...s, invoicePrefix: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
                <div className="text-[11px] text-slate-500 mt-0.5">eg: {(settings.invoicePrefix || 'INV')}0001</div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Invoice No digits</label>
                <select value={settings.invoiceDigits ?? 4} onChange={(e) => setSettings((s) => ({ ...s, invoiceDigits: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                  {[0, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">SGST Rate(%)</label>
                <input type="number" step="0.5" value={settings.sgstRate ?? 9} onChange={(e) => setSettings((s) => ({ ...s, sgstRate: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">CGST Rate(%)</label>
                <input type="number" step="0.5" value={settings.cgstRate ?? 9} onChange={(e) => setSettings((s) => ({ ...s, cgstRate: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Bank Account Details(for GST invoice)</label>
              <textarea rows={2} value={settings.bankDetailsGst || ''} onChange={(e) => setSettings((s) => ({ ...s, bankDetailsGst: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Bank Account Details(for Non GST invoice)</label>
              <textarea rows={2} value={settings.bankDetailsNonGst || ''} onChange={(e) => setSettings((s) => ({ ...s, bankDetailsNonGst: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">UPI ID (for GST invoice)</label>
                <input type="text" value={settings.upiId || ''} onChange={(e) => setSettings((s) => ({ ...s, upiId: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">UPI ID (for Non GST invoice)</label>
                <input type="text" value={settings.upiIdNonGst || ''} onChange={(e) => setSettings((s) => ({ ...s, upiIdNonGst: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Invoice T&amp;C</label>
              <textarea rows={2} value={settings.invoiceTerms || ''} onChange={(e) => setSettings((s) => ({ ...s, invoiceTerms: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Invoice Title</label>
              <input type="text" value={settings.invoiceTitle || ''} onChange={(e) => setSettings((s) => ({ ...s, invoiceTitle: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
          </div>

          {/* Right: Challan Settings */}
          <div className="space-y-3.5">
            <h2 className="text-base font-bold text-[#223354] border-b border-slate-200 pb-1.5">Challan Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Challan Prefix</label>
                <input type="text" value={settings.challanPrefix || ''} onChange={(e) => setSettings((s) => ({ ...s, challanPrefix: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
                <div className="text-[11px] text-slate-500 mt-0.5">eg: {(settings.challanPrefix || 'DC')}0001</div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Receiving Challan Prefix</label>
                <input type="text" value={settings.receivingPrefix || ''} onChange={(e) => setSettings((s) => ({ ...s, receivingPrefix: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
                <div className="text-[11px] text-slate-500 mt-0.5">eg: {(settings.receivingPrefix || 'RC')}0001</div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Challan No digits</label>
                <select value={settings.challanDigits ?? 4} onChange={(e) => setSettings((s) => ({ ...s, challanDigits: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                  {[0, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Challan Format</label>
              <select value={settings.challanFormat || 'FORMAT_2027'} onChange={(e) => setSettings((s) => ({ ...s, challanFormat: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                <option value="FORMAT_2027">FORMAT_2027</option>
                <option value="FORMAT_2026">FORMAT_2026</option>
                <option value="FORMAT_2022">FORMAT_2022</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Challan T&amp;C</label>
              <textarea rows={2} value={settings.challanTerms || ''} onChange={(e) => setSettings((s) => ({ ...s, challanTerms: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Agreement T&amp;C</label>
              <textarea rows={2} value={settings.agreementTerms || ''} onChange={(e) => setSettings((s) => ({ ...s, agreementTerms: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Iron Rate/Kg (optional)</label>
                <input type="number" step="0.01" value={settings.ironRatePerKg ?? ''} onChange={(e) => setSettings((s) => ({ ...s, ironRatePerKg: e.target.value ? Number(e.target.value) : null }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Select Font</label>
                <select value={settings.pdfFont || 'FONT_1'} onChange={(e) => setSettings((s) => ({ ...s, pdfFont: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                  <option value="FONT_1">FONT_1</option>
                  <option value="FONT_2">FONT_2</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Font Size Change</label>
                <select value={settings.pdfFontSize || 'MEDIUM'} onChange={(e) => setSettings((s) => ({ ...s, pdfFontSize: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                  <option value="VERY LARGE">VERY LARGE</option>
                  <option value="LARGE">LARGE</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="SMALL">SMALL</option>
                  <option value="VERY SMALL">VERY SMALL</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Quotation T&amp;C</label>
              <textarea rows={2} value={settings.quotationTerms || ''} onChange={(e) => setSettings((s) => ({ ...s, quotationTerms: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
          </div>
        </div>

        {/* Bottom: Sale Invoice Settings */}
        <div className="pt-3 border-t border-slate-200 space-y-3">
          <h2 className="text-base font-bold text-[#223354]">Sale Invoice Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 items-start">
            <div>
              <label className="block text-xs font-semibold mb-1">Sale Invoice No Prefix</label>
              <input type="text" value={settings.saleInvoicePrefix || ''} onChange={(e) => setSettings((s) => ({ ...s, saleInvoicePrefix: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
              <div className="text-[11px] text-slate-500 mt-0.5">eg: {(settings.saleInvoicePrefix || 'SL')}0001</div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Sale Invoice No digits</label>
              <select value={settings.saleInvoiceDigits ?? 4} onChange={(e) => setSettings((s) => ({ ...s, saleInvoiceDigits: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white">
                {[0, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Sale Invoice T&amp;C</label>
              <textarea rows={2} value={settings.saleInvoiceTerms || ''} onChange={(e) => setSettings((s) => ({ ...s, saleInvoiceTerms: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm" />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="bg-[#2ea043] hover:bg-[#27893a] text-white font-bold px-6 py-2.5 rounded-[4px] text-xs uppercase cursor-pointer">
            SUBMIT
          </button>
        </div>
      </form>
    );
  }

  // SOFTWARE SETTINGS (Alt+S — /management/profile/settings)
  return (
    <form onSubmit={onSave} className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 space-y-5 text-sm text-[#223354]">
      <BackHeader title="Settings" onBack={onBack} />
      {savedMsg && <div className="p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">{savedMsg}</div>}

      <div className="border border-slate-200 rounded-[4px] divide-y divide-slate-200">
        {SOFTWARE_TOGGLES.map((t) => {
          const checked = Boolean(settings[t.key]);
          return (
            <div key={t.key} className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/50">
              <div>
                <div className="font-semibold text-[#223354]">{t.title}</div>
                <div className="text-xs text-slate-500 mt-0.5">{t.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={t.title}
                onClick={() => setSettings((s) => ({ ...s, [t.key]: !checked }))}
                className={`w-11 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                  checked ? 'bg-[#1976d2]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          );
        })}

        {/* Row 11: Language */}
        <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-purple-700">Select language for Invoices, Challans PDF</div>
            <div className="text-xs text-slate-500 mt-0.5">
              Your web will remain in english but invoices, challans will be in selected language.
            </div>
          </div>
          <select
            aria-label="Language"
            value={settings.pdfLanguage || 'English'}
            onChange={(e) => setSettings((s) => ({ ...s, pdfLanguage: e.target.value }))}
            className="w-48 px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Punjabi">Punjabi</option>
          </select>
        </div>

        {/* Row 12: Daily backup email */}
        <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="font-semibold text-[#223354]">Enter daily backup email address</div>
          <input
            type="email"
            placeholder="Backup email"
            value={settings.backupEmail || ''}
            onChange={(e) => setSettings((s) => ({ ...s, backupEmail: e.target.value }))}
            className="w-72 px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="bg-[#2ea043] hover:bg-[#27893a] text-white font-bold px-6 py-2.5 rounded-[4px] text-xs uppercase cursor-pointer">
          SAVE SETTINGS
        </button>
      </div>
    </form>
  );
}

/* ============================================================================
 * 3. IMPORT DATA (/management/import-data)
 * ==========================================================================*/
export function ImportDataView({ result, onImport, onClearAll, onBack, onGoToSites }) {
  const { whatsappDirectUrl, phoneDisplay, whatsappNumber } = useBranding();
  const [financialYear, setFinancialYear] = useState('2026-27');
  const [targetType, setTargetType] = useState('INVENTORY');
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState(
    'MS Plate 2x3 ft,Plates,150,14.5,2.5\nAdjustable Prop 3m,Props,100,16.0,3.0'
  );

  const handleChooseFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setCsvText(reader.result);
      };
      reader.readAsText(file);
    }
  };

  const handleDownloadSample = () => {
    const sample =
      targetType === 'INVENTORY'
        ? 'itemName,category,availableQty,unitWeightKg,dailyRate\nMS Plate 2x3 ft,Plates,150,14.5,2.5\nAdjustable Prop 3m,Props,100,16.0,3.0'
        : 'partyName,phone,gstin,city\nMetro Builders,9876543210,29AABCM1234C1Z5,Bhopal';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sample-${targetType.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 space-y-5 text-sm text-[#223354]">
      <BackHeader title="Import data" onBack={onBack} />

      {/* Light blue WhatsApp alert */}
      {whatsappNumber && (
        <div className="p-3.5 rounded-[4px] bg-[#e5f6fd] border border-[#b3e5fc] text-[#014361] flex items-center gap-2.5 text-xs font-medium">
          <MessageCircle size={18} className="text-[#25D366] shrink-0" />
          <span>
            For any type of support, please message us on WhatsApp at{' '}
            <a href={whatsappDirectUrl} target="_blank" rel="noopener noreferrer" className="underline font-bold">
              {phoneDisplay || whatsappNumber}
            </a>.
          </span>
        </div>
      )}

      {result && (
        <div className="p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">
          {result}
        </div>
      )}

      {/* Subtle grey-tinted card */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onImport(targetType, financialYear, csvText);
        }}
        className="bg-slate-50 rounded-[4px] border border-slate-200 p-5 space-y-4"
      >
        <h2 className="text-base font-bold text-[#223354]">Import data from Excel or CSV / ZIP</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Upload a file in .csv, .xlsx or .zip format (maximum 100 MB). Paste CSV rows below or choose a CSV file to import inventory or parties.
        </p>
        <p className="text-xs text-slate-600">
          If something looks wrong after an import, use Clear all data below to remove imported records, then upload a corrected file and try again.
        </p>

        <button
          type="button"
          onClick={handleDownloadSample}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1976d2] hover:underline cursor-pointer"
        >
          <Download size={14} /> Download sample Excel / CSV file
        </button>

        <div className="flex flex-wrap items-end gap-3 pt-1">
          <div>
            <label className="block text-xs font-semibold mb-1">Financial year *</label>
            <input
              type="text"
              required
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
              className="w-36 px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Target</label>
            <select
              value={targetType}
              onChange={(e) => {
                const val = e.target.value;
                setTargetType(val);
                setCsvText(
                  val === 'INVENTORY'
                    ? 'MS Plate 2x3 ft,Plates,150,14.5,2.5\nAdjustable Prop 3m,Props,100,16.0,3.0'
                    : 'Metro Builders,9876543210,29AABCM1234C1Z5,Bhopal'
                );
              }}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="INVENTORY">Godown Stock Items</option>
              <option value="PARTIES">Parties / Customers</option>
            </select>
          </div>
          <label className="px-4 py-2 border border-slate-300 bg-white rounded-[4px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50">
            <Upload size={14} /> {fileName || 'Choose file'}
            <input type="file" accept=".csv,.xlsx,.zip,.txt" className="hidden" onChange={handleChooseFile} />
          </label>
          <button
            type="submit"
            disabled={!financialYear.trim() || !csvText.trim()}
            className="px-5 py-2 bg-[#2c4762] hover:bg-[#1f3448] disabled:opacity-50 text-white font-bold text-xs rounded-[4px] cursor-pointer"
          >
            Import data
          </button>
        </div>

        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs font-mono bg-white"
        />
      </form>

      {/* Bottom Action Row */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onGoToSites}
          className="px-4 py-2 border border-slate-300 rounded-[4px] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
        >
          <Eye size={14} /> Go to sites list
        </button>
        <button
          type="button"
          onClick={async () => {
            if (window.confirm('Clear all workspace sites, parties, inventory, challans, and invoices?')) {
              await onClearAll();
            }
          }}
          className="px-4 py-2 border border-red-400 text-red-600 rounded-[4px] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-50 cursor-pointer"
        >
          <Trash2 size={14} /> Clear all data
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. USER MANAGEMENT (/staff/my-staff)
 * ==========================================================================*/
const USER_LEVELS = [
  { value: 'VIEWER', label: 'VIEWER', desc: 'Read-only access to all resources' },
  { value: 'EDITOR', label: 'EDITOR', desc: 'Can create and edit resources but cannot delete' },
  { value: 'ADMIN', label: 'ADMIN', desc: 'Full access to all features' },
  { value: 'RESTRICTED', label: 'RESTRICTED', desc: 'Custom permissions with selected access rights' },
];

export function UsersManagementView({ staffUsers, onAddStaff, onUpdateStaff, onDeleteStaff, onBack }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [page, setPage] = useState(0);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    permissionRole: 'VIEWER',
    permissions: [],
    active: true,
  });

  const openAdd = () => {
    setEditingUser(null);
    setForm({ fullName: '', phone: '', email: '', password: '', permissionRole: 'VIEWER', permissions: [], active: true });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    let perms = [];
    try { perms = u.restrictedPermissionsJson ? JSON.parse(u.restrictedPermissionsJson) : []; } catch { perms = []; }
    setEditingUser(u);
    setForm({
      fullName: u.fullName || '',
      phone: u.phone || '',
      email: u.email || '',
      password: '',
      permissionRole: u.permissionRole || 'VIEWER',
      permissions: perms,
      active: u.active !== false,
    });
    setModalOpen(true);
  };

  const togglePerm = (perm) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter((x) => x !== perm)
        : [...f.permissions, perm],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      fullName: form.fullName,
      phone: form.phone,
      email: form.email || '',
      password: form.password || '',
      permissionRole: form.permissionRole,
      restrictedPermissionsJson: form.permissionRole === 'RESTRICTED' ? JSON.stringify(form.permissions) : '[]',
      active: form.active,
    };
    try {
      if (editingUser) {
        await onUpdateStaff(editingUser.id, payload);
      } else {
        await onAddStaff(payload);
      }
      setModalOpen(false);
    } catch (err) {
      alert(err.message || 'Failed to save staff user.');
    }
  };

  const paginated = useMemo(
    () => (staffUsers || []).slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [staffUsers, page, rowsPerPage]
  );

  return (
    <div className="space-y-4">
      <BackHeader
        title="User Management"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            aria-label="Add User (Ctrl+N)"
            onClick={openAdd}
            className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            ADD USER
          </button>
        }
      />

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">Name</th>
                <th className="px-4 py-2 border-r border-white/25">Mobile Number</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            {paginated.length > 0 && (
              <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                {paginated.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold">
                      {s.fullName}
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                        {s.permissionRole}
                      </span>
                      {s.hasLogin && (
                        <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-800">
                          Login: {s.email}
                        </span>
                      )}
                      {s.active === false && (
                        <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{s.phone}</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-[#1976d2] text-xs font-bold cursor-pointer"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStaff(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-end gap-6 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(0); }}
              className="border border-slate-300 rounded px-1.5 py-0.5 bg-white"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <span>
            {(staffUsers || []).length === 0
              ? '0–0 of 0'
              : `${page * rowsPerPage + 1}–${Math.min((page + 1) * rowsPerPage, staffUsers.length)} of ${staffUsers.length}`}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronLeft size={16} />
            </button>
            <button type="button" disabled={(page + 1) * rowsPerPage >= (staffUsers || []).length} onClick={() => setPage((p) => p + 1)} className="p-1 rounded disabled:opacity-30 cursor-pointer">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[4px] shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="bg-[#2c4762] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-[18px] font-medium">{editingUser ? 'Edit User' : 'Add User'}</h3>
              <button type="button" aria-label="Close modal" onClick={() => setModalOpen(false)} className="text-white/90 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-sm text-[#223354]">
              <div>
                <label className="block text-xs font-semibold mb-1">Name</label>
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mobile *</label>
                <input
                  type="number"
                  required
                  placeholder="Mobile Number"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Login Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="staff@company.com"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {editingUser?.hasLogin ? 'New Password (Optional)' : 'Login Password (min 6 chars)'}
                  </label>
                  <input
                    type="password"
                    minLength={form.password ? 6 : undefined}
                    placeholder={editingUser?.hasLogin ? 'Leave blank to keep' : 'Set password for login'}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">User Level</label>
                <select
                  value={form.permissionRole}
                  onChange={(e) => setForm((f) => ({ ...f, permissionRole: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                >
                  {USER_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>
                      {lvl.label} — {lvl.desc}
                    </option>
                  ))}
                </select>
              </div>

              {form.permissionRole === 'RESTRICTED' && (
                <div>
                  <div className="text-xs font-bold mb-1.5">Restricted Permissions:</div>
                  <div className="border border-slate-200 rounded-[4px] p-3 max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {RESTRICTED_PERMISSIONS.map((perm) => (
                      <label key={perm} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(perm)}
                          onChange={() => togglePerm(perm)}
                          className="w-4 h-4 accent-[#2c4762]"
                        />
                        <span>{perm}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs uppercase px-6 py-2.5 rounded-[4px] cursor-pointer"
                >
                  {editingUser ? 'SAVE USER' : 'ADD USER'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. SOFTWARE USAGE BILLS (/management/profile/due_invoices) & CONTACT SUPPORT (/support/contact)
 * ==========================================================================*/
export function UsageBillsAndSupportView({ mode, usageBills, onBack }) {
  const { brandName, whatsappNumber, whatsappDirectUrl, phoneDisplay, telHref, supportEmail } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';

  if (mode === 'usage-bills') {
    return (
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 space-y-4">
        <BackHeader title="Software usage bills" onBack={onBack} />

        <div className="p-3.5 rounded-[4px] bg-[#e5f6fd] border border-[#b3e5fc] text-[#014361] text-xs font-medium">
          Going forward, all invoices will be issued by {displayBrand}. Applicable invoices will include 18% GST as per current tax rules.
        </div>

        <div className="border border-[#e0e0e0] rounded-[4px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">Billing Month</th>
                <th className="px-4 py-2 border-r border-white/25">Total Billing (Usage)</th>
                <th className="px-4 py-2 border-r border-white/25">App Charges</th>
                <th className="px-4 py-2 border-r border-white/25">Due Date</th>
                <th className="px-4 py-2 border-r border-white/25">Payment Date</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {(usageBills || []).map((b) => (
                <tr key={b.billMonth} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold">{b.billMonth}</td>
                  <td className="px-4 py-3">₹{Number(b.totalBilling || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 font-bold">₹{Number(b.amount || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-xs">{b.dueDate || '—'}</td>
                  <td className="px-4 py-3 text-xs">{b.paymentDate || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[4px] border border-[#e0e0e0] p-6 max-w-3xl space-y-5 text-[#223354]">
      <BackHeader title="Contact US" onBack={onBack} />
      <p className="text-sm text-slate-600 leading-relaxed">
        We would love to hear from you! If you have any questions, comments, or inquiries, please don&apos;t hesitate to get in touch with us. You can reach us using the contact details provided below, or by filling out the contact form. Our team will respond to your message as soon as possible.
      </p>
      <div className="divide-y divide-slate-200 border border-slate-200 rounded-[4px]">
        {whatsappNumber && (
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 transition"
          >
            <MessageCircle size={22} className="text-[#25D366] shrink-0" />
            <span className="font-semibold text-sm">{(phoneDisplay || whatsappNumber).replace(/\s+/g, '')}</span>
          </a>
        )}
        {phoneDisplay && (
          <a
            href={telHref}
            className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 transition"
          >
            <Phone size={20} className="text-[#2c4762] shrink-0" />
            <span className="font-semibold text-sm">{phoneDisplay.replace(/\s+/g, '')}</span>
          </a>
        )}
        {supportEmail && (
          <a
            href={`mailto:${supportEmail}`}
            className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 transition"
          >
            <Mail size={20} className="text-[#2c4762] shrink-0" />
            <span className="font-semibold text-sm">{supportEmail}</span>
          </a>
        )}
      </div>
    </div>
  );
}
