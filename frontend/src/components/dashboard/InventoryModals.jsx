import React, { useRef, useState } from 'react';
import { Loader2, Search, Trash2, X } from 'lucide-react';
import { decodeGstin, fetchGstinDetails, matchStateDropdown } from '../../utils/gstinHelper';

const INDIAN_STATE_CODES = [
  'ANDAMAN AND NICOBAR ISLANDS (35)',
  'ANDHRA PRADESH (37)',
  'ARUNACHAL PRADESH (12)',
  'ASSAM (18)',
  'BIHAR (10)',
  'CHANDIGARH (04)',
  'CHHATTISGARH (22)',
  'DADRA AND NAGAR HAVELI AND DAMAN AND DIU (26)',
  'DELHI (07)',
  'GOA (30)',
  'GUJARAT (24)',
  'HARYANA (06)',
  'HIMACHAL PRADESH (02)',
  'JAMMU AND KASHMIR (01)',
  'JHARKHAND (20)',
  'KARNATAKA (29)',
  'KERALA (32)',
  'LADAKH (38)',
  'LAKSHADWEEP (31)',
  'MADHYA PRADESH (23)',
  'MAHARASHTRA (27)',
  'MANIPUR (14)',
  'MEGHALAYA (17)',
  'MIZORAM (15)',
  'NAGALAND (13)',
  'ODISHA (21)',
  'PUDUCHERRY (34)',
  'PUNJAB (03)',
  'RAJASTHAN (08)',
  'SIKKIM (11)',
  'TAMIL NADU (33)',
  'TELANGANA (36)',
  'TRIPURA (16)',
  'UTTAR PRADESH (09)',
  'UTTARAKHAND (05)',
  'WEST BENGAL (19)',
];

function nowDateTimeLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function NavyModal({ title, maxWidth = 'max-w-lg', onClose, footer, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className={`bg-white rounded-[4px] shadow-2xl ${maxWidth} w-full max-h-[92vh] flex flex-col overflow-hidden`}>
        <div className="bg-[#2c4762] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h3 className="text-[18px] font-medium leading-tight">{title}</h3>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="text-white/90 hover:text-white p-0.5 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 text-sm text-[#223354]">{children}</div>
        {footer && (
          <div className="px-5 py-3 bg-white border-t border-slate-200 flex justify-end shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. ADD / EDIT VENDOR MODAL
 * ==========================================================================*/
function matchIndianStateOption(rawState) {
  const s = String(rawState || '').trim().toUpperCase();
  if (!s) return '';
  return INDIAN_STATE_CODES.find((opt) => opt.toUpperCase() === s || opt.toUpperCase().startsWith(s)) || '';
}

export function AddVendorModal({ initialVendor, parties = [], onClose, onSubmit }) {
  const hasExistingShip = Boolean(
    initialVendor?.shipName
    || initialVendor?.shipAddress
    || initialVendor?.shipAddressLine2
    || initialVendor?.shipPlace
    || initialVendor?.shipPincode
    || initialVendor?.shipState
    || initialVendor?.shipGstin
  );
  const [sameAsBill, setSameAsBill] = useState(!hasExistingShip);
  const [form, setForm] = useState({
    gstRegistrationType: initialVendor?.gstRegistrationType || 'Unregistered (URP)',
    gstin: initialVendor?.gstin || '',
    pan: initialVendor?.pan || '',
    name: initialVendor?.name || '',
    address: initialVendor?.address || '',
    addressLine2: initialVendor?.addressLine2 || '',
    place: initialVendor?.place || '',
    pincode: initialVendor?.pincode || '',
    state: initialVendor?.state || '',
    phone: initialVendor?.phone || '',
    shipName: initialVendor?.shipName || '',
    shipAddress: initialVendor?.shipAddress || '',
    shipAddressLine2: initialVendor?.shipAddressLine2 || '',
    shipPlace: initialVendor?.shipPlace || '',
    shipPincode: initialVendor?.shipPincode || '',
    shipState: initialVendor?.shipState || '',
    shipGstin: initialVendor?.shipGstin || '',
  });

  const isRegistered = form.gstRegistrationType === 'Registered';
  const [billGstLoading, setBillGstLoading] = useState(false);
  const [billGstStatus, setBillGstStatus] = useState(null);
  const [shipGstLoading, setShipGstLoading] = useState(false);
  const [shipGstStatus, setShipGstStatus] = useState(null);
  const lastBillFetchedRef = useRef('');
  const lastShipFetchedRef = useRef('');

  const runBillGstLookup = async (rawVal) => {
    const clean = String(rawVal || '').trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 2) return;
    lastBillFetchedRef.current = clean;
    setBillGstLoading(true);
    setBillGstStatus(null);
    try {
      const res = await fetchGstinDetails(clean);
      const matchedState = matchStateDropdown(res.stateWithCode || res.stateName, INDIAN_STATE_CODES);
      const matchedShipState = matchStateDropdown(res.shipState || '', INDIAN_STATE_CODES);
      const hasShip = Boolean(res.shipAddress || res.shipName);
      setForm((prev) => ({
        ...prev,
        gstin: res.gstin || prev.gstin,
        pan: res.pan || prev.pan,
        name: res.name || prev.name,
        address: res.address || prev.address,
        addressLine2: res.addressLine2 || prev.addressLine2,
        place: res.place || prev.place,
        pincode: res.pincode || prev.pincode,
        state: matchedState || prev.state,
        phone: res.phone || prev.phone,
        ...(hasShip
          ? {
              shipName: res.shipName || prev.shipName,
              shipAddress: res.shipAddress || prev.shipAddress,
              shipAddressLine2: res.shipAddressLine2 || prev.shipAddressLine2,
              shipPlace: res.shipPlace || prev.shipPlace,
              shipPincode: res.shipPincode || prev.shipPincode,
              shipState: matchedShipState || prev.shipState,
              shipGstin: res.shipGstin || prev.shipGstin,
            }
          : {}),
      }));
      if (hasShip) setSameAsBill(false);
      setBillGstStatus({ ok: Boolean(res.found), text: res.message || 'GSTIN details processed.' });
    } catch (err) {
      setBillGstStatus({ ok: false, text: err.message || 'Could not fetch GSTIN details. Edit manually.' });
    } finally {
      setBillGstLoading(false);
    }
  };

  const handleBillGstinChange = (raw) => {
    const clean = raw.toUpperCase().replace(/\s+/g, '').slice(0, 15);
    const decoded = decodeGstin(clean);
    const matchedState = matchStateDropdown(decoded.stateWithCode || decoded.stateName, INDIAN_STATE_CODES);
    setForm((prev) => ({
      ...prev,
      gstin: clean,
      pan: decoded.pan || (clean.length < 3 ? '' : prev.pan),
      state: matchedState || prev.state,
    }));
    if (clean.length < 15) {
      lastBillFetchedRef.current = '';
      setBillGstStatus(null);
    } else if (decoded.isValidFormat && lastBillFetchedRef.current !== clean) {
      runBillGstLookup(clean);
    }
  };

  const runShipGstLookup = async (rawVal) => {
    const clean = String(rawVal || '').trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 2) return;
    lastShipFetchedRef.current = clean;
    setShipGstLoading(true);
    setShipGstStatus(null);
    try {
      const res = await fetchGstinDetails(clean);
      const matchedState = matchStateDropdown(res.stateWithCode || res.stateName, INDIAN_STATE_CODES);
      setForm((prev) => ({
        ...prev,
        shipGstin: res.gstin || prev.shipGstin,
        shipName: res.name || prev.shipName,
        shipAddress: res.address || prev.shipAddress,
        shipAddressLine2: res.addressLine2 || prev.shipAddressLine2,
        shipPlace: res.place || prev.shipPlace,
        shipPincode: res.pincode || prev.shipPincode,
        shipState: matchedState || prev.shipState,
      }));
      setShipGstStatus({ ok: Boolean(res.found), text: res.message || 'Ship To GSTIN details processed.' });
    } catch (err) {
      setShipGstStatus({ ok: false, text: err.message || 'Could not fetch Ship To GSTIN details.' });
    } finally {
      setShipGstLoading(false);
    }
  };

  const handleShipGstinChange = (raw) => {
    const clean = raw.toUpperCase().replace(/\s+/g, '').slice(0, 15);
    const decoded = decodeGstin(clean);
    const matchedState = matchStateDropdown(decoded.stateWithCode || decoded.stateName, INDIAN_STATE_CODES);
    setForm((prev) => ({
      ...prev,
      shipGstin: clean,
      shipState: matchedState || prev.shipState,
    }));
    if (clean.length < 15) {
      lastShipFetchedRef.current = '';
      setShipGstStatus(null);
    } else if (decoded.isValidFormat && lastShipFetchedRef.current !== clean) {
      runShipGstLookup(clean);
    }
  };

  const applyPartyToBill = (partyId) => {
    const p = (parties || []).find((x) => String(x.id) === String(partyId));
    if (!p) return;
    setForm((prev) => ({
      ...prev,
      address: p.billingAddress || p.address || '',
      addressLine2: p.billingAddressLine2 || '',
      place: p.place || p.city || '',
      pincode: p.pincode || '',
      state: matchIndianStateOption(p.state) || prev.state,
      gstin: prev.gstin || (p.gstin && p.gstin !== 'Non-GST' ? p.gstin : ''),
      phone: prev.phone || p.phone || '',
    }));
  };

  const applyPartyToShip = (partyId) => {
    const p = (parties || []).find((x) => String(x.id) === String(partyId));
    if (!p) return;
    setSameAsBill(false);
    setForm((prev) => ({
      ...prev,
      shipName: p.name || '',
      shipAddress: p.billingAddress || p.address || '',
      shipAddressLine2: p.billingAddressLine2 || '',
      shipPlace: p.place || p.city || '',
      shipPincode: p.pincode || '',
      shipState: matchIndianStateOption(p.state) || '',
      shipGstin: p.gstin && p.gstin !== 'Non-GST' ? p.gstin : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = initialVendor ? `/api/company/vendors/${initialVendor.id}` : '/api/company/vendors';
    const method = initialVendor ? 'PUT' : 'POST';
    const payload = sameAsBill
      ? {
          ...form,
          shipName: form.name,
          shipAddress: form.address,
          shipAddressLine2: form.addressLine2,
          shipPlace: form.place,
          shipPincode: form.pincode,
          shipState: form.state,
          shipGstin: isRegistered ? form.gstin : '',
        }
      : form;
    await onSubmit(url, method, payload);
  };

  return (
    <NavyModal
      title={initialVendor ? 'Edit Vendor' : 'Add Vendor'}
      maxWidth="max-w-2xl"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="vendor-modal-form"
          className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-6 py-2.5 rounded-[4px] uppercase tracking-wide cursor-pointer"
        >
          SUBMIT
        </button>
      }
    >
      <form id="vendor-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select GST Registration Type *</label>
            <select
              required
              value={form.gstRegistrationType}
              onChange={(e) => setForm({ ...form, gstRegistrationType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="Unregistered (URP)">Unregistered (URP)</option>
              <option value="Registered">Registered</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mobile (Optional)</label>
            <input
              type="text"
              placeholder="10-digit mobile number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Vendor Name *</label>
          <input
            type="text"
            required
            placeholder="Vendor Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>

        {isRegistered && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">GSTIN * (auto-fills PAN, State &amp; Address)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    placeholder="e.g. 03AABCA1234C1Z5"
                    value={form.gstin}
                    onChange={(e) => handleBillGstinChange(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-mono uppercase"
                  />
                  <button
                    type="button"
                    disabled={billGstLoading || form.gstin.length < 2}
                    onClick={() => runBillGstLookup(form.gstin)}
                    className="px-2.5 py-2 rounded-[4px] bg-[#0b2c59] hover:bg-[#1261d4] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {billGstLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                    Fetch
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">PAN Number</label>
                <input
                  type="text"
                  placeholder="e.g. AABCA1234C"
                  value={form.pan}
                  onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-mono"
                />
              </div>
            </div>
            {billGstStatus && (
              <div
                className={`px-2.5 py-1.5 rounded text-[11px] font-medium border ${
                  billGstStatus.ok
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {billGstStatus.text}
              </div>
            )}
          </div>
        )}

        {/* Section 1: Bill To Address */}
        <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[#0b2c59]">Bill To Address</span>
            {parties.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) applyPartyToBill(e.target.value);
                  e.target.value = '';
                }}
                className="px-2.5 py-1 border border-blue-200 rounded bg-white text-[11px] font-semibold text-[#0b2c59]"
              >
                <option value="">Pick from Party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Bill To Address *</label>
            <input
              type="text"
              required
              placeholder="Street / Building / Area"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Address Line 2</label>
            <input
              type="text"
              placeholder="Address Line 2"
              value={form.addressLine2}
              onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Place</label>
              <input
                type="text"
                placeholder="City / Place"
                value={form.place}
                onChange={(e) => setForm({ ...form, place: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Pincode</label>
              <input
                type="text"
                placeholder="Pincode"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">State</label>
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
              >
                <option value="">Select State</option>
                {INDIAN_STATE_CODES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Ship To Address */}
        <div className="border border-blue-200 rounded-lg p-3.5 bg-blue-50/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wide text-[#0b2c59]">Ship To / Place of Supply Address</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameAsBill}
                  onChange={(e) => setSameAsBill(e.target.checked)}
                />
                Same as Bill To
              </label>
            </div>
            {parties.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) applyPartyToShip(e.target.value);
                  e.target.value = '';
                }}
                className="px-2.5 py-1 border border-blue-200 rounded bg-white text-[11px] font-semibold text-[#0b2c59]"
              >
                <option value="">Pick from Party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
          </div>

          {!sameAsBill && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Ship To Name</label>
                  <input
                    type="text"
                    placeholder="Receiver / Site / Party Name"
                    value={form.shipName}
                    onChange={(e) => setForm({ ...form, shipName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Ship To GSTIN (Optional)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. 03AABCA1234C1Z5"
                      value={form.shipGstin}
                      onChange={(e) => handleShipGstinChange(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white font-mono uppercase"
                    />
                    <button
                      type="button"
                      disabled={shipGstLoading || form.shipGstin.length < 2}
                      onClick={() => runShipGstLookup(form.shipGstin)}
                      className="px-2.5 py-2 rounded-[4px] bg-[#0b2c59] hover:bg-[#1261d4] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {shipGstLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                      Fetch
                    </button>
                  </div>
                  {shipGstStatus && (
                    <div
                      className={`mt-1 px-2 py-1 rounded text-[11px] font-medium border ${
                        shipGstStatus.ok
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {shipGstStatus.text}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Ship To Address</label>
                <input
                  type="text"
                  placeholder="Street / Site / Building / Area"
                  value={form.shipAddress}
                  onChange={(e) => setForm({ ...form, shipAddress: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Ship To Address Line 2</label>
                <input
                  type="text"
                  placeholder="Address Line 2 (Optional)"
                  value={form.shipAddressLine2}
                  onChange={(e) => setForm({ ...form, shipAddressLine2: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Place</label>
                  <input
                    type="text"
                    placeholder="City / Place"
                    value={form.shipPlace}
                    onChange={(e) => setForm({ ...form, shipPlace: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Pincode</label>
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={form.shipPincode}
                    onChange={(e) => setForm({ ...form, shipPincode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">State</label>
                  <select
                    value={form.shipState}
                    onChange={(e) => setForm({ ...form, shipState: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  >
                    <option value="">Select State</option>
                    {INDIAN_STATE_CODES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      </form>
    </NavyModal>
  );
}

/* ============================================================================
 * 2. ADD STOCK QUANTITY MODAL
 * ==========================================================================*/
export function AddStockQuantityModal({
  vendors,
  inventory,
  stockTransactionsCount = 0,
  preselectedItemId = '',
  onOpenAddVendor,
  onClose,
  onSubmit,
}) {
  const defaultInvNo = `SI-${String(stockTransactionsCount + 1).padStart(5, '0')}`;
  const [vendorId, setVendorId] = useState(vendors?.[0]?.id ? String(vendors[0].id) : '');
  const [type, setType] = useState('Purchase');
  const [txDateTime, setTxDateTime] = useState(nowDateTimeLocal);
  const [invoiceNo, setInvoiceNo] = useState(defaultInvNo);
  const [invoiceValue, setInvoiceValue] = useState('');
  const [notes, setNotes] = useState('');

  const [draftItemId, setDraftItemId] = useState(preselectedItemId ? String(preselectedItemId) : '');
  const [draftQty, setDraftQty] = useState('');
  const [addedItems, setAddedItems] = useState([]);

  const canAddLine = Boolean(draftItemId && Number(draftQty) > 0);

  const handleAddLine = () => {
    if (!canAddLine) return;
    const item = inventory.find((i) => String(i.id) === String(draftItemId));
    if (!item) return;
    setAddedItems((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        inventoryItemId: item.id,
        itemName: item.itemName,
        quantity: Number(draftQty),
      },
    ]);
    setDraftItemId('');
    setDraftQty('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let finalItems = [...addedItems];
    if (finalItems.length === 0 && canAddLine) {
      const item = inventory.find((i) => String(i.id) === String(draftItemId));
      if (item) {
        finalItems = [{ inventoryItemId: item.id, itemName: item.itemName, quantity: Number(draftQty) }];
      }
    }
    if (!vendorId) {
      alert('Please select a Vendor (or add a Vendor first).');
      return;
    }
    if (finalItems.length === 0) {
      alert('Please add at least one item.');
      return;
    }
    await onSubmit('/api/company/stock-transactions/batch', 'POST', {
      vendorId: Number(vendorId),
      type: type.toUpperCase(),
      transactionDate: txDateTime ? txDateTime.slice(0, 10) : null,
      transactionDateTime: txDateTime ? new Date(txDateTime).toISOString() : null,
      invoiceNo,
      invoiceValue: invoiceValue ? Number(invoiceValue) : 0,
      notes,
      items: finalItems.map((it) => ({
        inventoryItemId: it.inventoryItemId,
        quantity: it.quantity,
      })),
    });
  };

  return (
    <NavyModal
      title="Add Stock Quantity"
      maxWidth="max-w-3xl"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="add-stock-qty-form"
          className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-6 py-2.5 rounded-[4px] uppercase tracking-wide cursor-pointer"
        >
          SUBMIT
        </button>
      }
    >
      <form id="add-stock-qty-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Row 1 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select Vendor *</label>
            <select
              required
              value={vendorId}
              onChange={(e) => {
                if (e.target.value === '__NEW_VENDOR__') {
                  onOpenAddVendor?.();
                  return;
                }
                setVendorId(e.target.value);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="">Select Vendor *</option>
              <option value="__NEW_VENDOR__">+ Add Vendor</option>
              {(vendors || []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Type *</label>
            <select
              required
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="Purchase">Purchase (Received)</option>
              <option value="Production">Production (Workshop)</option>
              <option value="Adjustment">Adjustment (+ Stock)</option>
              <option value="Scrap">Scrap</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Transaction date &amp; time</label>
            <input
              type="datetime-local"
              value={txDateTime}
              onChange={(e) => setTxDateTime(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Invoice No (optional)</label>
            <input
              type="text"
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Invoice Value (optional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="0"
              value={invoiceValue}
              onChange={(e) => setInvoiceValue(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reference/Note</label>
            <input
              type="text"
              placeholder="Reference/Note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>

        {/* Row 3: Item Builder */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
          <div className="sm:col-span-6">
            <label className="block text-xs font-semibold mb-1">Select Item *</label>
            <select
              value={draftItemId}
              onChange={(e) => setDraftItemId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="">Select Item *</option>
              {(inventory || []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.itemName} (Avail: {i.availableQty})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold mb-1">Quantity *</label>
            <input
              type="number"
              min={1}
              placeholder="Quantity *"
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              aria-label="Add item to list"
              onClick={handleAddLine}
              disabled={!canAddLine}
              className="w-full h-[38px] bg-[#2c4762] hover:bg-[#1f3448] disabled:opacity-50 text-white font-bold text-xs rounded-[4px] uppercase cursor-pointer"
            >
              ADD
            </button>
          </div>
        </div>

        {/* Added Items Box */}
        <div className="min-h-[120px] max-h-[200px] overflow-y-auto border border-slate-200 rounded-[4px] p-3 bg-slate-50/40">
          {addedItems.length === 0 ? (
            <div className="text-center text-xs text-slate-500 py-8">
              No items added yet. Select an item, enter quantity, then click ADD.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 bg-white rounded border border-slate-200">
              {addedItems.map((it) => (
                <div key={it.uid} className="px-3 py-2.5 flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#223354]">{it.itemName}</span>
                  <span className="text-slate-600 font-medium">Qty: {it.quantity}</span>
                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => setAddedItems((prev) => prev.filter((x) => x.uid !== it.uid))}
                    className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </NavyModal>
  );
}

/* ============================================================================
 * 3. ADD / EDIT ITEM CATEGORY MODAL
 * ==========================================================================*/
export function AddEditCategoryModal({ initialCategory, onClose, onSubmit }) {
  const [name, setName] = useState(initialCategory?.name || '');
  const [oneDayDiscount, setOneDayDiscount] = useState(Boolean(initialCategory?.oneDayDiscount));
  const [isPlate, setIsPlate] = useState(Boolean(initialCategory?.isPlate));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = initialCategory
      ? `/api/company/item-categories/${initialCategory.id}`
      : '/api/company/item-categories';
    const method = initialCategory ? 'PUT' : 'POST';
    await onSubmit(url, method, { name, oneDayDiscount, isPlate });
  };

  return (
    <NavyModal
      title={initialCategory ? 'Edit Item Category' : 'Add Item Category'}
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="category-modal-form"
          className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-6 py-2.5 rounded-[4px] uppercase tracking-wide cursor-pointer"
        >
          SUBMIT
        </button>
      }
    >
      <form id="category-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Category Name (eg: Plate, Ledger) *</label>
          <input
            type="text"
            required
            placeholder="e.g. Plate"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
          />
          <p className="text-xs text-amber-600 font-medium mt-1.5">
            Please write item category name only, do not include size of the item here.
          </p>
        </div>

        <div>
          <div className="text-xs font-semibold mb-1.5">Give one day discount on this category?</div>
          <div className="flex gap-5">
            <label className="flex items-center gap-1.5 cursor-pointer text-sm">
              <input
                type="radio"
                name="oneDayDiscount"
                checked={oneDayDiscount === true}
                onChange={() => setOneDayDiscount(true)}
                className="accent-[#2c4762]"
              />
              <span>Yes</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-sm">
              <input
                type="radio"
                name="oneDayDiscount"
                checked={oneDayDiscount === false}
                onChange={() => setOneDayDiscount(false)}
                className="accent-[#2c4762]"
              />
              <span>No</span>
            </label>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold mb-1.5">Is it a Plate?</div>
          <div className="flex gap-5">
            <label className="flex items-center gap-1.5 cursor-pointer text-sm">
              <input
                type="radio"
                name="isPlate"
                checked={isPlate === true}
                onChange={() => setIsPlate(true)}
                className="accent-[#2c4762]"
              />
              <span>Yes</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-sm">
              <input
                type="radio"
                name="isPlate"
                checked={isPlate === false}
                onChange={() => setIsPlate(false)}
                className="accent-[#2c4762]"
              />
              <span>No</span>
            </label>
          </div>
        </div>
      </form>
    </NavyModal>
  );
}

/* ============================================================================
 * 4. ADD CATEGORY SIZES MODAL ("Add <Category> sizes")
 * ==========================================================================*/
export function AddCategorySizesModal({ category, onClose, onSubmit }) {
  const catName = category?.name || '';
  const [draft, setDraft] = useState({
    itemSize: '',
    availableQty: '',
    dailyRate: '',
    unitWeightKg: '',
    unitValue: '',
    rentType: 'STANDARD',
    lengthMtr: '',
  });
  const [rows, setRows] = useState([]);

  const previewName = draft.itemSize.trim() ? `${catName} ${draft.itemSize.trim()}` : catName;
  const isRunningLength = draft.rentType === 'RUNNING_LENGTH';
  const canAdd = Boolean(
    draft.itemSize.trim() &&
      draft.availableQty !== '' &&
      Number(draft.availableQty) >= 0 &&
      draft.dailyRate !== '' &&
      Number(draft.dailyRate) >= 0 &&
      (!isRunningLength || Number(draft.lengthMtr) > 0)
  );

  const handleAddRow = () => {
    if (!canAdd) return;
    setRows((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        itemSize: draft.itemSize.trim(),
        itemName: `${catName} ${draft.itemSize.trim()}`,
        availableQty: Number(draft.availableQty),
        dailyRate: Number(draft.dailyRate),
        unitWeightKg: draft.unitWeightKg ? Number(draft.unitWeightKg) : 0,
        unitValue: draft.unitValue ? Number(draft.unitValue) : 0,
        runningLengthMode: isRunningLength,
        lengthMtr: isRunningLength ? Number(draft.lengthMtr) : null,
      },
    ]);
    setDraft({
      itemSize: '',
      availableQty: '',
      dailyRate: '',
      unitWeightKg: '',
      unitValue: '',
      rentType: 'STANDARD',
      lengthMtr: '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    let finalRows = [...rows];
    if (finalRows.length === 0 && canAdd) {
      finalRows = [
        {
          itemSize: draft.itemSize.trim(),
          itemName: `${catName} ${draft.itemSize.trim()}`,
          availableQty: Number(draft.availableQty),
          dailyRate: Number(draft.dailyRate),
          unitWeightKg: draft.unitWeightKg ? Number(draft.unitWeightKg) : 0,
          unitValue: draft.unitValue ? Number(draft.unitValue) : 0,
          runningLengthMode: isRunningLength,
          lengthMtr: isRunningLength ? Number(draft.lengthMtr) : null,
        },
      ];
    }
    if (finalRows.length === 0) {
      alert('Fill size details and click ADD first.');
      return;
    }
    await onSubmit('/api/company/inventory/batch', 'POST', {
      category: catName,
      items: finalRows,
    });
  };

  return (
    <NavyModal
      title={`Add ${catName} sizes`}
      maxWidth="max-w-3xl"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="add-sizes-form"
          className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-6 py-2.5 rounded-[4px] uppercase tracking-wide cursor-pointer"
        >
          SAVE NOW
        </button>
      }
    >
      <form id="add-sizes-form" onSubmit={handleSave} className="space-y-4">
        <p className="text-xs text-slate-600">Fill details and click add button.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Size (eg: 2M) *</label>
            <input
              type="text"
              placeholder="e.g. 2M"
              value={draft.itemSize}
              onChange={(e) => setDraft({ ...draft, itemSize: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Item Name</label>
            <input
              type="text"
              disabled
              value={previewName}
              className="w-full px-3 py-2 border border-slate-200 rounded-[4px] text-sm bg-slate-100 text-slate-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Available Stock *</label>
            <input
              type="number"
              min={0}
              value={draft.availableQty}
              onChange={(e) => setDraft({ ...draft, availableQty: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Rent/Day *</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={draft.dailyRate}
              onChange={(e) => setDraft({ ...draft, dailyRate: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Weight(kg)/Pc</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={draft.unitWeightKg}
              onChange={(e) => setDraft({ ...draft, unitWeightKg: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Price/Pc</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={draft.unitValue}
              onChange={(e) => setDraft({ ...draft, unitValue: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className={isRunningLength ? 'sm:col-span-6' : 'sm:col-span-10'}>
            <label className="block text-xs font-semibold mb-1">Rent Type *</label>
            <select
              value={draft.rentType}
              onChange={(e) => setDraft({ ...draft, rentType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              <option value="STANDARD">Standard (Per Item / Area / Rate Slabs)</option>
              <option value="RUNNING_LENGTH">Running Length (Per Meter / Foot)</option>
            </select>
          </div>

          {isRunningLength && (
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold mb-1">Length(MTR) *</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={draft.lengthMtr}
                onChange={(e) => setDraft({ ...draft, lengthMtr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleAddRow}
              disabled={!canAdd}
              className="w-full h-[38px] bg-[#2c4762] hover:bg-[#1f3448] disabled:opacity-50 text-white font-bold text-xs rounded-[4px] uppercase cursor-pointer"
            >
              ADD
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="border border-slate-200 rounded-[4px] overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f9f9f9] text-[#1565c0] font-semibold border-b">
                <tr>
                  <th className="px-3 py-2">Item Name</th>
                  <th className="px-3 py-2">Stock</th>
                  <th className="px-3 py-2">Rent/Day</th>
                  <th className="px-3 py-2">Weight</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.uid}>
                    <td className="px-3 py-2 font-bold">{r.itemName}</td>
                    <td className="px-3 py-2">{r.availableQty}</td>
                    <td className="px-3 py-2">₹{r.dailyRate}</td>
                    <td className="px-3 py-2">{r.unitWeightKg} kg</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((x) => x.uid !== r.uid))}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </form>
    </NavyModal>
  );
}

/* ============================================================================
 * 5. EDIT INVENTORY ITEM MODAL ("Edit Item In <Category>")
 * ==========================================================================*/
export function EditInventoryItemModal({ item, onClose, onSubmit }) {
  const catName = item?.category || '';
  const initialSize =
    item?.itemSize ||
    (item?.itemName?.startsWith(`${catName} `)
      ? item.itemName.slice(catName.length + 1)
      : item?.itemName || '');

  const [form, setForm] = useState({
    itemSize: initialSize,
    availableQty: String(item?.availableQty ?? 0),
    runningLengthMode: Boolean(item?.runningLengthMode),
    lengthMtr: item?.lengthMtr ? String(item.lengthMtr) : '',
    dailyRate: String(item?.dailyRate ?? 0),
    unitWeightKg: String(item?.unitWeightKg ?? 0),
    unitValue: String(item?.unitValue ?? 0),
    description: item?.description || '',
  });

  const computedName = form.itemSize.trim() ? `${catName} ${form.itemSize.trim()}` : catName;

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit(`/api/company/inventory/${item.id}`, 'PUT', {
      category: catName,
      itemSize: form.itemSize.trim(),
      itemName: computedName,
      availableQty: Number(form.availableQty),
      unitWeightKg: Number(form.unitWeightKg || 0),
      dailyRate: Number(form.dailyRate || 0),
      unitValue: Number(form.unitValue || 0),
      runningLengthMode: form.runningLengthMode,
      lengthMtr: form.runningLengthMode && form.lengthMtr ? Number(form.lengthMtr) : null,
      description: form.description,
    });
  };

  return (
    <NavyModal
      title={`Edit Item In ${catName}`}
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="edit-item-form"
          className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-xs px-6 py-2.5 rounded-[4px] uppercase tracking-wide cursor-pointer"
        >
          EDIT ITEM
        </button>
      }
    >
      <form id="edit-item-form" onSubmit={handleSubmit} className="space-y-3.5">
        <p className="text-xs text-amber-600 font-medium">
          Please enter item size only in below field. Item name will be automcatically created.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Item Size *</label>
            <input
              type="text"
              required
              value={form.itemSize}
              onChange={(e) => setForm({ ...form, itemSize: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Item Name</label>
            <input
              type="text"
              disabled
              value={computedName}
              className="w-full px-3 py-2 border border-slate-200 rounded-[4px] text-sm bg-slate-100 text-slate-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Available Quantity *</label>
          <input
            type="number"
            min={0}
            required
            value={form.availableQty}
            onChange={(e) => setForm({ ...form, availableQty: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium">
          <input
            type="checkbox"
            checked={form.runningLengthMode}
            onChange={(e) => setForm({ ...form, runningLengthMode: e.target.checked })}
            className="w-4 h-4 accent-[#2c4762]"
          />
          <span>Enable running feet/meter rate (Item length based rate)</span>
        </label>

        {form.runningLengthMode && (
          <div>
            <label className="block text-xs font-semibold mb-1">Length(MTR)</label>
            <input
              type="number"
              min={0.01}
              step="0.01"
              value={form.lengthMtr}
              onChange={(e) => setForm({ ...form, lengthMtr: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Rental Rate(Optional) *</label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.dailyRate}
              onChange={(e) => setForm({ ...form, dailyRate: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Weight(Optional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.unitWeightKg}
              onChange={(e) => setForm({ ...form, unitWeightKg: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Estimated Price(Optional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.unitValue}
              onChange={(e) => setForm({ ...form, unitValue: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Description</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>
      </form>
    </NavyModal>
  );
}
