import React, { useState } from 'react';
import { FileText, MapPin, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { matchStateDropdown } from '../../utils/gstinHelper';
import GstinLookupInput from './GstinLookupInput';
import { showDataPopup } from './TopToast';
import {
  formatTons,
  normalizeChequeBlankStatus,
  normalizeYesNoFlag,
  parsePartyWorkOrders,
} from '../../utils/partyDetailsHelper';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal',
];

const BILL_TYPES = [
  'Per Pc Only',
  'Per Pc + Sqft Area (Deprecated: Do not use, will be removed)',
  'Per Pc + Sqft Area + Flat Rate (Deprecated: Do not use, will be removed)',
  'Rate Slabs(X for first N days)',
  'Plate Area',
  'Per Pc + Plate Area + Flat Rate (Deprecated: Do not use, will be removed)',
];

function NavyModal({ title, onClose, maxWidth = 'max-w-lg', children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className={`bg-white rounded shadow-2xl ${maxWidth} w-full max-h-[92vh] flex flex-col overflow-hidden`}>
        <div className="bg-[#314d67] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h3 className="text-[18px] font-normal leading-tight">{title}</h3>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="text-white/90 hover:text-white p-0.5 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function OpenNewSiteModal({ initialSite, parties, agreements, onClose, onSubmit, onOpenNewParty }) {
  const isEdit = Boolean(initialSite?.id);
  const [partySearch, setPartySearch] = useState('');
  const [selectedPartyId, setSelectedPartyId] = useState(() => {
    if (initialSite?.partyId) return String(initialSite.partyId);
    if (initialSite?.partyName) {
      const match = (parties || []).find((p) => p.name === initialSite.partyName);
      if (match) return String(match.id);
    }
    return parties[0]?.id ? String(parties[0].id) : '';
  });
  const [form, setForm] = useState({
    siteName: initialSite?.siteName || '',
    addressLine2: initialSite?.addressLine2 || '',
    openingBalance: initialSite?.openingBalance !== undefined && initialSite?.openingBalance !== null ? String(initialSite.openingBalance) : '',
    rentalType: initialSite?.rentalType || 'Per Pc Only',
    agreementId: initialSite?.agreementId ? String(initialSite.agreementId) : '',
    accountType: initialSite?.accountType || 'RENT_OUT',
    recurringBills: initialSite?.recurringBills !== false,
    gstMode: initialSite?.gstMode || 'NO_GST',
    additionalInfo: initialSite?.additionalInfo || '',
  });

  const filteredParties = (parties || []).filter((p) => {
    const q = partySearch.trim().toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || (p.phone || '').includes(q);
  });

  const selectedParty = (parties || []).find((p) => String(p.id) === selectedPartyId);

  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!selectedParty && !isEdit) {
      alert('Please select a Party (or create a New Party first).');
      return;
    }
    const selAg = (agreements || []).find((a) => String(a.id) === String(form.agreementId));
    const url = isEdit ? `/api/company/sites/${initialSite.id}` : '/api/company/sites';
    const method = isEdit ? 'PUT' : 'POST';
    setSaving(true);
    try {
      await onSubmit(url, method, {
        partyId: selectedParty ? selectedParty.id : initialSite?.partyId || null,
        partyName: selectedParty ? selectedParty.name : initialSite?.partyName || '',
        siteName: form.siteName,
        addressLine2: form.addressLine2,
        openingBalance: form.openingBalance === '' ? 0 : Number(form.openingBalance),
        rentalType: form.rentalType,
        agreementId: selAg ? selAg.id : null,
        agreementTitle: selAg ? selAg.title : '',
        accountType: form.accountType,
        recurringBills: form.recurringBills,
        gstMode: form.gstMode,
        gstin: selectedParty?.gstin || initialSite?.gstin || 'Non-GST',
        phone: selectedParty?.phone || initialSite?.phone || '',
        address: form.siteName,
        additionalInfo: form.additionalInfo,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <NavyModal title={isEdit ? 'Edit Site' : 'Open New Site'} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-3.5 text-sm text-[#223354]">
        <div>
          <label className="block text-xs font-semibold mb-1">Select Party *</label>
          <div className="flex gap-2">
            <select
              required
              value={selectedPartyId}
              onChange={(e) => {
                if (e.target.value === '__NEW__') {
                  onOpenNewParty();
                  return;
                }
                setSelectedPartyId(e.target.value);
              }}
              className="flex-1 px-3 py-2 border border-slate-300 rounded text-sm bg-white focus:outline-none focus:border-[#314d67]"
            >
              <option value="">Select Party...</option>
              <option value="__NEW__">+ New Party</option>
              {filteredParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.phone ? `(${p.phone})` : ''}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Filter party..."
              value={partySearch}
              onChange={(e) => setPartySearch(e.target.value)}
              className="w-32 px-2.5 py-2 border border-slate-300 rounded text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Site/Shipping Address *</label>
          <input
            type="text"
            required
            placeholder="Enter site or shipping address"
            value={form.siteName}
            onChange={(e) => setForm({ ...form, siteName: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Site/Shipping Address Line 2</label>
          <input
            type="text"
            placeholder="Landmark / Sector (optional)"
            value={form.addressLine2}
            onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Opening Balance(Optional)</label>
            <input
              type="number"
              step="0.01"
              placeholder="0"
              value={form.openingBalance}
              onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Select bill type *</label>
            <select
              required
              value={form.rentalType}
              onChange={(e) => setForm({ ...form, rentalType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              {BILL_TYPES.map((bt) => (
                <option key={bt} value={bt}>{bt}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select Agreement</label>
            <select
              value={form.agreementId}
              onChange={(e) => setForm({ ...form, agreementId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value="">None (Optional)</option>
              {(agreements || []).map((a) => (
                <option key={a.id} value={a.id}>{a.agreementNumber} – {a.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Account Type *</label>
            <select
              required
              value={form.accountType}
              onChange={(e) => setForm({ ...form, accountType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value="RENT_OUT">Rent Out (to Party)</option>
              <option value="HIRE_IN">Hire In (from Partner)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={form.recurringBills}
            onChange={(e) => setForm({ ...form, recurringBills: e.target.checked })}
            className="w-4 h-4 accent-[#314d67]"
          />
          <span className="text-sm font-medium">Recurring Bills (Monthly/Fortnightly/Weekly)</span>
        </label>

        <div>
          <div className="text-xs font-semibold mb-1.5">Apply GST on this account?</div>
          <div className="flex flex-wrap gap-4">
            {[
              { value: 'SGST_CGST', label: 'Yes (SGST+CGST)' },
              { value: 'IGST', label: 'Yes (IGST)' },
              { value: 'NO_GST', label: 'No GST' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-sm">
                <input
                  type="radio"
                  name="gstMode"
                  checked={form.gstMode === opt.value}
                  onChange={() => setForm({ ...form, gstMode: opt.value })}
                  className="accent-[#314d67]"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Additional Info</label>
          <textarea
            rows={2}
            placeholder="Any notes or site reference..."
            value={form.additionalInfo}
            onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-[#314d67] hover:bg-[#24394d] text-white font-bold text-[14px] px-5 h-[40.5px] rounded-[4px] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'SAVING...' : isEdit ? 'UPDATE SITE' : 'SAVE SITE'}
          </button>
        </div>
      </form>
    </NavyModal>
  );
}

function resolveModalPartyStatus(p) {
  const raw = String(p?.status || '').trim().toUpperCase();
  if (raw === 'INTERNAL_BRANCH' || raw === 'INACTIVE' || raw === 'ACTIVE') return raw;
  return p?.active === false ? 'INACTIVE' : 'ACTIVE';
}

function normalizeGstinKey(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function AddPartyModal({ initialParty, parties = [], sites = [], onClose, onSubmit }) {
  const [form, setForm] = useState({
    gstRegistrationType: initialParty?.gstRegistrationType || 'REGISTERED',
    gstin: initialParty?.gstin || '',
    pan: initialParty?.pan || '',
    name: initialParty?.name || '',
    billingAddress: initialParty?.billingAddress || initialParty?.address || '',
    billingAddressLine2: initialParty?.billingAddressLine2 || '',
    place: initialParty?.place || initialParty?.city || '',
    pincode: initialParty?.pincode || '',
    state: initialParty?.state || '',
    phone: initialParty?.phone || '',
    status: resolveModalPartyStatus(initialParty),
    agreementSigned: normalizeYesNoFlag(initialParty?.agreementSigned),
    securityAmount:
      initialParty?.securityAmount !== undefined && initialParty?.securityAmount !== null && Number(initialParty.securityAmount) > 0
        ? String(initialParty.securityAmount)
        : '',
    securityCheque: normalizeYesNoFlag(initialParty?.securityCheque),
    securityChequeBlank: normalizeChequeBlankStatus(initialParty?.securityChequeBlank, initialParty?.securityCheque),
    securityChequeExpiryDate: initialParty?.securityChequeExpiryDate || '',
  });
  const [workOrders, setWorkOrders] = useState(() => {
    const parsed = parsePartyWorkOrders(initialParty);
    return parsed.map((w) => ({
      woNo: w.woNo || '',
      startDate: w.startDate || '',
      expiryDate: w.expiryDate || '',
      tons: w.tons > 0 ? String(w.tons) : '',
    }));
  });
  const [extraSites, setExtraSites] = useState([]);
  const isRegistered = form.gstRegistrationType === 'REGISTERED';
  const [saving, setSaving] = useState(false);

  const totalWoTons = Math.round(
    workOrders.reduce((sum, row) => {
      const val = parseFloat(row.tons);
      return sum + (Number.isFinite(val) && val > 0 ? val : 0);
    }, 0) * 1000
  ) / 1000;

  const existingLinkedSites = initialParty
    ? (sites || []).filter((s) => {
        if (initialParty.id != null && s?.partyId != null && String(s.partyId) === String(initialParty.id)) return true;
        return initialParty.name && String(s?.partyName || '').trim().toLowerCase() === String(initialParty.name).trim().toLowerCase();
      })
    : [];

  const duplicateGstinParty = (() => {
    if (!isRegistered) return null;
    const key = normalizeGstinKey(form.gstin);
    if (!key) return null;
    return (parties || []).find((p) => {
      if (initialParty?.id != null && p?.id === initialParty.id) return false;
      if (String(p?.gstRegistrationType || '').toUpperCase() === 'UNREGISTERED') return false;
      return normalizeGstinKey(p?.gstin) === key;
    }) || null;
  })();

  const addWorkOrderRow = () => {
    setWorkOrders((prev) => [...prev, { woNo: '', startDate: '', expiryDate: '', tons: '' }]);
  };

  const updateWorkOrderRow = (idx, field, value) => {
    setWorkOrders((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const removeWorkOrderRow = (idx) => {
    setWorkOrders((prev) => prev.filter((_, i) => i !== idx));
  };

  const addExtraSiteRow = () => {
    setExtraSites((prev) => [...prev, { siteName: '', addressLine2: '' }]);
  };

  const updateExtraSiteRow = (idx, field, value) => {
    setExtraSites((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const removeExtraSiteRow = (idx) => {
    setExtraSites((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (isRegistered && duplicateGstinParty) {
      showDataPopup(
        'error',
        'DUPLICATE GST NUMBER',
        `GST Number "${normalizeGstinKey(form.gstin)}" is already assigned to party "${duplicateGstinParty.name}".\n\nTwo parties cannot have the same GST Number. Please enter a unique GSTIN.`
      );
      return;
    }

    const url = initialParty ? `/api/company/parties/${initialParty.id}` : '/api/company/parties';
    const method = initialParty ? 'PUT' : 'POST';
    const cleanSites = extraSites
      .map((s) => ({
        siteName: String(s.siteName || '').trim(),
        addressLine2: String(s.addressLine2 || '').trim(),
      }))
      .filter((s) => s.siteName);

    const cleanWorkOrders = workOrders
      .map((w) => {
        const tonsNum = parseFloat(w.tons);
        return {
          woNo: String(w.woNo || '').trim(),
          startDate: String(w.startDate || '').trim(),
          expiryDate: String(w.expiryDate || '').trim(),
          tons: Number.isFinite(tonsNum) && tonsNum > 0 ? Math.round(tonsNum * 1000) / 1000 : 0,
        };
      })
      .filter((w) => w.woNo || w.startDate || w.expiryDate || w.tons > 0);

    const computedTons = Math.round(
      cleanWorkOrders.reduce((s, w) => s + w.tons, 0) * 1000
    ) / 1000;

    const secAmountNum = parseFloat(form.securityAmount);
    const hasCheque = form.securityCheque === 'YES' && form.securityChequeBlank !== 'NOT_GIVEN';
    const chequeBlankVal = hasCheque
      ? (form.securityChequeBlank === 'YES' ? 'YES' : 'NO')
      : 'NOT_GIVEN';

    const payload = {
      ...form,
      gstin: isRegistered ? normalizeGstinKey(form.gstin) : '',
      pan: isRegistered ? String(form.pan || '').trim().toUpperCase() : '',
      active: form.status !== 'INACTIVE',
      status: form.status,
      workOrdersJson: JSON.stringify(cleanWorkOrders),
      totalWorkOrderTons: computedTons,
      agreementSigned: form.agreementSigned === 'YES' ? 'YES' : 'NO',
      securityAmount: Number.isFinite(secAmountNum) && secAmountNum > 0 ? secAmountNum : 0,
      securityCheque: hasCheque ? 'YES' : 'NO',
      securityChequeBlank: chequeBlankVal,
      securityChequeExpiryDate: hasCheque ? String(form.securityChequeExpiryDate || '').trim() : '',
      ...(cleanSites.length > 0 ? { extraSites: cleanSites } : {}),
    };

    setSaving(true);
    try {
      await onSubmit(url, method, payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <NavyModal title={initialParty ? 'Edit Party' : 'Add Party'} onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-3.5 text-sm text-[#223354]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select GST Registration Type *</label>
            <select
              required
              value={form.gstRegistrationType}
              onChange={(e) => setForm({ ...form, gstRegistrationType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value="REGISTERED">Registered</option>
              <option value="UNREGISTERED">Unregistered (URP)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Party Status *</label>
            <select
              required
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white font-semibold"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="INTERNAL_BRANCH">Internal Branch</option>
            </select>
          </div>
        </div>

        {/* GSTIN & PAN dynamically hidden when Unregistered (URP) */}
        {isRegistered && (
          <>
            <div>
              <label className="block text-xs font-semibold mb-1">GSTIN * (auto-fills PAN, State &amp; Address)</label>
              <GstinLookupInput
                required
                buttonLabel="Fetch GST"
                value={form.gstin}
                onChange={(clean, decoded) => {
                  const matchedState = matchStateDropdown(decoded.stateName || decoded.stateWithCode, INDIAN_STATES);
                  setForm((prev) => ({
                    ...prev,
                    gstin: clean,
                    pan: decoded.pan || (clean.length < 3 ? '' : prev.pan),
                    state: matchedState || prev.state,
                  }));
                }}
                onResolved={(res) => {
                  const matchedState = matchStateDropdown(res.stateWithCode || res.stateName, INDIAN_STATES);
                  setForm((prev) => ({
                    ...prev,
                    gstin: res.gstin || prev.gstin,
                    pan: res.pan || prev.pan,
                    name: res.name || prev.name,
                    billingAddress: res.address || prev.billingAddress,
                    billingAddressLine2: res.addressLine2 || prev.billingAddressLine2,
                    place: res.place || prev.place,
                    pincode: res.pincode || prev.pincode,
                    state: matchedState || prev.state,
                  }));
                }}
              />
              {duplicateGstinParty && (
                <div className="mt-1.5 px-2.5 py-1.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  Duplicate GSTIN: Already registered under &ldquo;{duplicateGstinParty.name}&rdquo;. Two parties cannot share the same GST Number.
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">PAN Number</label>
              <input
                type="text"
                placeholder="e.g. AABCA1234C"
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">Name *</label>
          <input
            type="text"
            required
            placeholder="Party / Business Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Billing Address *</label>
          <input
            type="text"
            required
            placeholder="Street / Building / Area"
            value={form.billingAddress}
            onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Billing Address Line 2</label>
          <input
            type="text"
            placeholder="Address Line 2 (Optional)"
            value={form.billingAddressLine2}
            onChange={(e) => setForm({ ...form, billingAddressLine2: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Place (Optional)</label>
            <input
              type="text"
              placeholder="City / Town"
              value={form.place}
              onChange={(e) => setForm({ ...form, place: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Pincode (Optional)</label>
            <input
              type="text"
              placeholder="e.g. 560038"
              value={form.pincode}
              onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Select State</label>
          <select
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
          >
            <option value="">Select State (Optional)</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        {/* Agreement & Security Details */}
        <div className="border border-blue-200 rounded-md p-3 bg-blue-50/40 space-y-3">
          <div className="text-xs font-bold text-[#01276B] flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-[#01276B]" />
            Agreement &amp; Security Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Agreement Signed?</label>
              <select
                value={form.agreementSigned}
                onChange={(e) => setForm({ ...form, agreementSigned: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white font-semibold"
              >
                <option value="NO">No</option>
                <option value="YES">Yes</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Security Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 50000"
                value={form.securityAmount}
                onChange={(e) => setForm({ ...form, securityAmount: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Security Cheque?</label>
              <select
                value={form.securityCheque}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({
                    ...form,
                    securityCheque: val,
                    securityChequeBlank:
                      val === 'YES'
                        ? (form.securityChequeBlank === 'NOT_GIVEN' ? 'NO' : form.securityChequeBlank)
                        : 'NOT_GIVEN',
                    ...(val !== 'YES' ? { securityChequeExpiryDate: '' } : {}),
                  });
                }}
                className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white font-semibold"
              >
                <option value="NO">No</option>
                <option value="YES">Yes</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-blue-100">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Is Cheque Blank?</label>
              <select
                value={form.securityChequeBlank}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'NOT_GIVEN') {
                    setForm({
                      ...form,
                      securityCheque: 'NO',
                      securityChequeBlank: 'NOT_GIVEN',
                      securityChequeExpiryDate: '',
                    });
                  } else {
                    setForm({
                      ...form,
                      securityCheque: 'YES',
                      securityChequeBlank: val,
                    });
                  }
                }}
                className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white font-semibold"
              >
                <option value="NOT_GIVEN">No — Cheque Not Given</option>
                <option value="YES">Yes — Blank Cheque</option>
                <option value="NO">No — Filled Cheque</option>
              </select>
            </div>
            {form.securityCheque === 'YES' && form.securityChequeBlank !== 'NOT_GIVEN' && (
              <div>
                <label className="block text-[11px] font-semibold mb-1">Cheque Expiry Date</label>
                <input
                  type="date"
                  value={form.securityChequeExpiryDate}
                  onChange={(e) => setForm({ ...form, securityChequeExpiryDate: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white"
                />
              </div>
            )}
          </div>
        </div>

        {/* Work Orders (Multiple Allowed) */}
        <div className="border border-amber-200 rounded-md p-3 bg-amber-50/40 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#223354] flex items-center gap-1.5">
                <FileText size={13} className="text-amber-700" />
                Work Orders (Multiple Allowed)
              </div>
              <div className="text-[11px] text-slate-600">
                Add each Work Order with Start Date, Expiry Date &amp; Order Qty (Tons / MT). Expired orders trigger Expiry Alerts automatically.
              </div>
            </div>
            <button
              type="button"
              onClick={addWorkOrderRow}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
            >
              <Plus size={13} /> Add Work Order
            </button>
          </div>

          {workOrders.length === 0 ? (
            <div className="text-[11px] text-slate-500 bg-white/80 border border-dashed border-amber-200 rounded px-3 py-2 text-center">
              No Work Orders added yet. Click &ldquo;+ Add Work Order&rdquo; to add one.
            </div>
          ) : (
            <div className="space-y-2">
              {workOrders.map((wo, idx) => (
                <div key={idx} className="bg-white border border-amber-200 rounded p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-800">Work Order #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeWorkOrderRow(idx)}
                      aria-label={`Remove Work Order #${idx + 1}`}
                      className="text-red-600 hover:text-red-700 p-0.5 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">WO No. / Ref (optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. WO-2026-01"
                        value={wo.woNo}
                        onChange={(e) => updateWorkOrderRow(idx, 'woNo', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Order Qty (Tons / MT)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        placeholder="e.g. 55"
                        value={wo.tons}
                        onChange={(e) => updateWorkOrderRow(idx, 'tons', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Start Date</label>
                      <input
                        type="date"
                        value={wo.startDate}
                        onChange={(e) => updateWorkOrderRow(idx, 'startDate', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Expiry Date</label>
                      <input
                        type="date"
                        value={wo.expiryDate}
                        onChange={(e) => updateWorkOrderRow(idx, 'expiryDate', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between bg-[#01276B] text-white px-3 py-1.5 rounded text-xs font-bold">
                <span>Total Work Order Quantity ({workOrders.length} WO)</span>
                <span>{formatTons(totalWoTons)} MT (Tons)</span>
              </div>
            </div>
          )}
        </div>

        {/* Multiple Site Addresses per Party */}
        <div className="border border-slate-200 rounded-md p-3 bg-slate-50/70 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#223354] flex items-center gap-1.5">
                <MapPin size={13} className="text-blue-600" />
                Site Addresses (Multiple Sites Allowed)
              </div>
              <div className="text-[11px] text-slate-500">
                Add one or more project/shipping site addresses under this party.
              </div>
            </div>
            <button
              type="button"
              onClick={addExtraSiteRow}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
            >
              <Plus size={13} /> Add Site Address
            </button>
          </div>

          {existingLinkedSites.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Already Linked Sites ({existingLinkedSites.length})
              </div>
              {existingLinkedSites.map((s, idx) => (
                <div key={s.id || idx} className="text-xs bg-white border border-slate-200 rounded px-2.5 py-1.5 flex items-start gap-1.5">
                  <span className="font-bold text-slate-400">{idx + 1}.</span>
                  <span className="text-slate-700">{[s.siteName || s.address, s.addressLine2].filter(Boolean).join(', ')}</span>
                </div>
              ))}
            </div>
          )}

          {extraSites.map((row, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-blue-700">New Site #{existingLinkedSites.length + idx + 1}</span>
                <button
                  type="button"
                  onClick={() => removeExtraSiteRow(idx)}
                  aria-label="Remove site address"
                  className="text-red-600 hover:text-red-700 p-0.5 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <input
                type="text"
                placeholder="Site / Shipping Address *"
                value={row.siteName}
                onChange={(e) => updateExtraSiteRow(idx, 'siteName', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
              />
              <input
                type="text"
                placeholder="Site Address Line 2 / Landmark (optional)"
                value={row.addressLine2}
                onChange={(e) => updateExtraSiteRow(idx, 'addressLine2', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
              />
            </div>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving || Boolean(isRegistered && duplicateGstinParty)}
            className="bg-[#314d67] hover:bg-[#24394d] text-white font-bold text-[14px] px-6 py-2.5 rounded-[4px] cursor-pointer disabled:opacity-50"
          >
            {saving ? 'SAVING...' : initialParty ? 'UPDATE PARTY' : 'SAVE PARTY'}
          </button>
        </div>
      </form>
    </NavyModal>
  );
}

export function NewAgreementModal({ parties, onClose, onSubmit }) {
  const safeParties = parties || [];
  const [partyId, setPartyId] = useState(safeParties[0]?.id ? String(safeParties[0].id) : '');
  const [title, setTitle] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const sel = safeParties.find((p) => String(p.id) === partyId);
    if (!sel) {
      alert('Please create and select a Customer first.');
      return;
    }
    await onSubmit('/api/company/agreements', 'POST', {
      partyId: sel.id,
      partyName: sel.name,
      title: title.trim() || `${sel.name} Rental Agreement`,
      siteName: `${sel.name} Site`,
      rateSummary: 'Standard shuttering rental rates',
      terms: 'Standard rental agreement terms apply.',
    });
  };

  return (
    <NavyModal title="NEW AGREEMENT" onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4 text-sm text-[#223354]">
        <div>
          <label className="block text-xs font-semibold mb-1">Select Customer *</label>
          <select
            required
            value={partyId}
            onChange={(e) => setPartyId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
          >
            <option value="">
              {safeParties.length === 0 ? 'No customers yet — add a Party first' : 'Select Customer...'}
            </option>
            {safeParties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Title</label>
          <input
            type="text"
            placeholder="Agreement title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="bg-[#314d67] hover:bg-[#24394d] text-white font-bold text-[14px] px-6 py-2.5 rounded-[4px] cursor-pointer"
          >
            CONTINUE
          </button>
        </div>
      </form>
    </NavyModal>
  );
}

export function CreateTableConfigModal({ onClose, onSubmit }) {
  const [tableTypeName, setTableTypeName] = useState('');
  const [columnCount, setColumnCount] = useState(4);
  const [columns, setColumns] = useState([
    { header: 'Item Description', type: 'Text', formula: '' },
    { header: 'Quantity', type: 'Number', formula: '' },
    { header: 'Rate', type: 'Decimal', formula: '' },
    { header: 'Amount', type: 'Decimal', formula: 'c2*c3' },
  ]);

  const handleColCountChange = (count) => {
    setColumnCount(count);
    setColumns((prev) => {
      const next = [...prev];
      while (next.length < count) {
        next.push({ header: `Column ${next.length + 1}`, type: 'Decimal', formula: '' });
      }
      return next.slice(0, count);
    });
  };

  const updateCol = (idx, key, val) => {
    setColumns((prev) => prev.map((c, i) => (i === idx ? { ...c, [key]: val } : c)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit('/api/company/table-configurations', 'POST', {
      tableTypeName,
      columnCount,
      columnsJson: JSON.stringify(columns),
    });
  };

  return (
    <NavyModal title="Create Table Configuration" onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4 text-sm text-[#223354]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Table Type Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Standard Plate Rental"
              value={tableTypeName}
              onChange={(e) => setTableTypeName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Number of Columns</label>
            <select
              value={columnCount}
              onChange={(e) => handleColCountChange(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              {[2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>{n} Columns</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="text-xs font-bold text-[#223354] mb-2">Configure Column Headers</div>
          <div className="space-y-2.5">
            {columns.map((col, idx) => {
              const isLast = idx === columns.length - 1;
              return (
                <div key={idx} className="p-3 rounded border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      COLUMN {idx + 1} {isLast ? '(FORMULA)' : ''}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Header"
                      value={col.header}
                      onChange={(e) => updateCol(idx, 'header', e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Type</label>
                    <select
                      value={col.type}
                      onChange={(e) => updateCol(idx, 'type', e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="Text">Text</option>
                      <option value="Number">Number</option>
                      <option value="Decimal">Decimal</option>
                    </select>
                  </div>
                  {isLast && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Formula (c1, c2, etc.)</label>
                      <input
                        type="text"
                        placeholder="e.g. c2*c3"
                        value={col.formula}
                        onChange={(e) => updateCol(idx, 'formula', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm bg-white font-mono"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="bg-[#314d67] hover:bg-[#24394d] text-white font-bold text-sm px-5 py-2 rounded-[4px] cursor-pointer"
          >
            Save Table Type
          </button>
        </div>
      </form>
    </NavyModal>
  );
}
