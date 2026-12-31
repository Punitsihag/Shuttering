import React, { useMemo, useState } from 'react';
import { ArrowDownUp, ArrowLeft, CheckCircle2, Mail, Printer, Plus, Trash2, X } from 'lucide-react';

const INDIAN_STATES = [
  'ANDHRA PRADESH (37)', 'ASSAM (18)', 'BIHAR (10)', 'CHHATTISGARH (22)', 'DELHI (07)',
  'GOA (30)', 'GUJARAT (24)', 'HARYANA (06)', 'HIMACHAL PRADESH (02)', 'JHARKHAND (20)',
  'KARNATAKA (29)', 'KERALA (32)', 'MADHYA PRADESH (23)', 'MAHARASHTRA (27)', 'ODISHA (21)',
  'PUNJAB (03)', 'RAJASTHAN (08)', 'TAMIL NADU (33)', 'TELANGANA (36)', 'UTTAR PRADESH (09)',
  'UTTARAKHAND (05)', 'WEST BENGAL (19)',
];

const DATE_PRESETS = [
  'This Month', 'Previous Month', 'Last 1 Month', 'Last 3 Months',
  'Last 6 Months', 'Last 1 Year', 'FY 2026-27', 'FY 2025-26', 'Custom',
];

function localIsoDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatDMY(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB');
}

function computeDateRange(preset, customFrom, customTo) {
  const today = new Date();
  const end = localIsoDate(today);
  if (preset === 'This Month') return { from: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: end };
  if (preset === 'Previous Month') {
    return {
      from: localIsoDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      to: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  if (preset === 'Last 1 Month') { const d = new Date(today); d.setMonth(d.getMonth() - 1); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 3 Months') { const d = new Date(today); d.setMonth(d.getMonth() - 3); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 6 Months') { const d = new Date(today); d.setMonth(d.getMonth() - 6); return { from: localIsoDate(d), to: end }; }
  if (preset === 'Last 1 Year') { const d = new Date(today); d.setFullYear(d.getFullYear() - 1); return { from: localIsoDate(d), to: end }; }
  if (preset === 'FY 2026-27') return { from: '2026-04-01', to: '2027-03-31' };
  if (preset === 'FY 2025-26') return { from: '2025-04-01', to: '2026-03-31' };
  return { from: customFrom || end, to: customTo || end };
}

import { exportBrandedExcel, exportBrandedPdf } from '../../utils/exportUtils';

function exportCsv(filename, headers, rows) {
  return exportBrandedExcel(filename, headers, rows);
}

function exportPrintPdf(title, headers, rows) {
  return exportBrandedPdf(title, headers, rows);
}

/* ============================================================================
 * 1. CREATE SALE INVOICE MODAL
 * ==========================================================================*/
export function CreateSaleInvoiceModal({
  parties,
  inventory,
  saleCount = 0,
  onClose,
  onSubmit,
}) {
  const [step, setStep] = useState(1); // 1 = Form, 2 = Review & Save
  const [partyName, setPartyName] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [saleDate, setSaleDate] = useState(localIsoDate);
  const [invoiceNo, setInvoiceNo] = useState(String(saleCount + 1).padStart(4, '0'));

  // Ship To
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [place, setPlace] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');

  // Item builder
  const [draftItem, setDraftItem] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftRate, setDraftRate] = useState('');
  const [items, setItems] = useState([]);

  // Totals / Tax
  const [discount, setDiscount] = useState('0');
  const [gstType, setGstType] = useState('NO GST');
  const [gstRate, setGstRate] = useState('18');
  const [submitting, setSubmitting] = useState(false);

  const handlePartyChange = (val) => {
    setPartyName(val);
    const matched = (parties || []).find((p) => p.name.toLowerCase() === val.trim().toLowerCase());
    if (matched) {
      setCustomerGstin(matched.gstin || '');
      setAddress1(matched.billingAddress || matched.address || '');
      setAddress2(matched.billingAddressLine2 || '');
      setPlace(matched.place || matched.city || '');
      setState(matched.state || '');
      setPincode(matched.pincode || '');
    }
  };

  const handleItemSelectChange = (val) => {
    setDraftItem(val);
    const matched = (inventory || []).find((i) => i.itemName.toLowerCase() === val.trim().toLowerCase());
    if (matched && !draftRate && Number(matched.unitValue) > 0) {
      setDraftRate(String(matched.unitValue));
    }
  };

  const canAddLine = Boolean(draftItem.trim() && Number(draftQty) > 0 && draftRate !== '' && Number(draftRate) >= 0);

  const handleAddItem = () => {
    if (!canAddLine) return;
    const qty = Number(draftQty);
    const rate = Number(draftRate);
    setItems((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        itemName: draftItem.trim(),
        quantity: qty,
        rate,
        amount: Number((qty * rate).toFixed(2)),
      },
    ]);
    setDraftItem('');
    setDraftQty('');
    setDraftRate('');
  };

  const getEffectiveItems = () => {
    if (items.length > 0) return items;
    if (canAddLine) {
      const qty = Number(draftQty);
      const rate = Number(draftRate);
      return [{ uid: 'draft', itemName: draftItem.trim(), quantity: qty, rate, amount: Number((qty * rate).toFixed(2)) }];
    }
    return [];
  };

  const subtotal = useMemo(() => {
    return items.reduce((s, i) => s + Number(i.amount || 0), 0);
  }, [items]);

  const effectiveItems = getEffectiveItems();
  const effectiveSubtotal = effectiveItems.reduce((s, i) => s + Number(i.amount || 0), 0);
  const discNum = Math.max(0, Number(discount || 0));
  const netBase = Math.max(0, effectiveSubtotal - discNum);
  const effectiveGstPct = gstType === 'NO GST' ? 0 : Math.max(0, Number(gstRate || 0));
  const gstAmount = Number(((netBase * effectiveGstPct) / 100).toFixed(2));
  const grandTotal = Number((netBase + gstAmount).toFixed(2));

  const handleNext = () => {
    if (!partyName.trim()) {
      alert('Please select or enter a Party.');
      return;
    }
    if (effectiveItems.length === 0) {
      alert('Please add at least one item.');
      return;
    }
    if (items.length === 0 && canAddLine) {
      setItems(effectiveItems);
      setDraftItem('');
      setDraftQty('');
      setDraftRate('');
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await onSubmit('/api/company/sale-invoices', 'POST', {
        partyName: partyName.trim(),
        customerGstin: customerGstin.trim(),
        customInvoiceNumber: invoiceNo.trim(),
        saleDate,
        address1,
        address2,
        place,
        state,
        pincode,
        gstType,
        gstPercent: effectiveGstPct,
        discountAmount: discNum,
        itemsJson: JSON.stringify(effectiveItems.map(({ itemName, quantity, rate, amount }) => ({ itemName, quantity, rate, amount }))),
        items: effectiveItems.map((it) => ({
          itemName: it.itemName,
          quantity: it.quantity,
          rate: it.rate,
        })),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-[4px] shadow-2xl max-w-[920px] w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-[#2c4762] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h3 className="text-[19px] font-medium">Create Sale Invoice</h3>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="text-white/90 hover:text-white p-0.5 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 text-sm text-[#223354] space-y-4">
          {step === 1 ? (
            <>
              {/* Top Row: Party *, Invoice Date, Invoice No */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Party *</label>
                  <input
                    list="sale-party-list"
                    required
                    placeholder="Select or type Party *"
                    value={partyName}
                    onChange={(e) => handlePartyChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                  />
                  <datalist id="sale-party-list">
                    {(parties || []).map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Invoice Date</label>
                  <input
                    type="date"
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Invoice No</label>
                  <input
                    type="text"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
              </div>

              {/* Ship To Section */}
              <div>
                <div className="text-xs font-bold uppercase text-slate-500 mb-1.5">Ship To</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    placeholder="Address 1"
                    value={address1}
                    onChange={(e) => setAddress1(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Address 2"
                    value={address2}
                    onChange={(e) => setAddress2(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Place"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <input
                    list="sale-state-list"
                    placeholder="State"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <datalist id="sale-state-list">
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
              </div>

              {/* Item Builder Row */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold mb-1">Item</label>
                  <input
                    list="sale-inventory-list"
                    placeholder="Select or type Item"
                    value={draftItem}
                    onChange={(e) => handleItemSelectChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                  <datalist id="sale-inventory-list">
                    {(inventory || []).map((i) => (
                      <option key={i.id} value={i.itemName} />
                    ))}
                  </datalist>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={draftQty}
                    onChange={(e) => setDraftQty(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold mb-1">Rate</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Rate"
                    value={draftRate}
                    onChange={(e) => setDraftRate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddItem}
                    disabled={!canAddLine}
                    className="w-full h-[38px] bg-[#2c4762] hover:bg-[#1f3448] disabled:opacity-50 text-white font-bold text-xs rounded-[4px] uppercase cursor-pointer"
                  >
                    + ADD
                  </button>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-[4px] overflow-hidden min-h-[140px]">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-[#f9f9f9] text-[#223354] text-xs font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                          No items added yet
                        </td>
                      </tr>
                    ) : (
                      items.map((it) => (
                        <tr key={it.uid}>
                          <td className="px-4 py-2 font-semibold">{it.itemName}</td>
                          <td className="px-4 py-2 text-right">{it.quantity}</td>
                          <td className="px-4 py-2 text-right">₹{Number(it.rate).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2 text-right font-bold">₹{Number(it.amount).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setItems((prev) => prev.filter((x) => x.uid !== it.uid))}
                              className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {items.length > 0 && (
                <div className="flex justify-end text-xs font-semibold text-slate-600 gap-6">
                  <span>Subtotal: ₹{subtotal.toLocaleString('en-IN')}</span>
                  <span>Total Estimate: ₹{grandTotal.toLocaleString('en-IN')}</span>
                </div>
              )}

              {/* Footer Tax / Discount Controls */}
              <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-200">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-32">
                    <label className="block text-xs font-semibold mb-1">Discount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                    />
                  </div>
                  <div className="w-40">
                    <label className="block text-xs font-semibold mb-1">GST</label>
                    <select
                      value={gstType}
                      onChange={(e) => setGstType(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
                    >
                      <option value="NO GST">NO GST</option>
                      <option value="SGST + CGST">SGST + CGST</option>
                      <option value="IGST">IGST</option>
                    </select>
                  </div>
                  {gstType !== 'NO GST' && (
                    <div className="w-28">
                      <label className="block text-xs font-semibold mb-1">GST Rate (%)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={gstRate}
                        onChange={(e) => setGstRate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold text-[#223354] hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-6 py-2 bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-sm rounded-[4px] uppercase cursor-pointer"
                  >
                    NEXT
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Party</div>
                  <div className="font-bold">{partyName}</div>
                  {customerGstin && <div className="text-xs font-mono text-slate-500">GSTIN: {customerGstin}</div>}
                </div>
                <div className="sm:text-right">
                  <div className="text-xs text-slate-500">Invoice # &amp; Date</div>
                  <div className="font-bold">{invoiceNo} • {formatDMY(saleDate)}</div>
                  {(address1 || place || state) && (
                    <div className="text-xs text-slate-500">{[address1, address2, place, state, pincode].filter(Boolean).join(', ')}</div>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden">
                <table className="w-full text-left text-sm border-collapse">
                  <thead className="bg-[#2c4762] text-white text-xs font-bold">
                    <tr>
                      <th className="px-4 py-2">Item</th>
                      <th className="px-4 py-2 text-right">Qty</th>
                      <th className="px-4 py-2 text-right">Rate</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {effectiveItems.map((it) => (
                      <tr key={it.uid}>
                        <td className="px-4 py-2 font-semibold">{it.itemName}</td>
                        <td className="px-4 py-2 text-right">{it.quantity}</td>
                        <td className="px-4 py-2 text-right">₹{Number(it.rate).toLocaleString('en-IN')}</td>
                        <td className="px-4 py-2 text-right font-bold">₹{Number(it.amount).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col items-end gap-1 text-sm">
                <div>Subtotal: <strong>₹{effectiveSubtotal.toLocaleString('en-IN')}</strong></div>
                {discNum > 0 && <div>Discount: <strong>-₹{discNum.toLocaleString('en-IN')}</strong></div>}
                <div>{gstType} ({effectiveGstPct}%): <strong>₹{gstAmount.toLocaleString('en-IN')}</strong></div>
                <div className="text-lg font-bold text-[#2e7d32]">Grand Total: ₹{grandTotal.toLocaleString('en-IN')}</div>
              </div>

              <div className="flex justify-between pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="px-6 py-2 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-sm rounded-[4px] uppercase cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Creating...' : 'Create Sale Invoice'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. SALE INVOICES REGISTER VIEW (/reports/sale-invoices)
 * ==========================================================================*/
export function SaleInvoiceRegisterView({
  saleInvoices,
  onBack,
  onOpenCreateSaleInvoice,
  onMarkPaid,
  onDeleteSaleInvoice,
}) {
  const [gstFilter, setGstFilter] = useState('All'); // GST | Non GST | All
  const [preset, setPreset] = useState('Last 3 Months');
  const [customFrom, setCustomFrom] = useState(localIsoDate);
  const [customTo, setCustomTo] = useState(localIsoDate);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortMode, setSortMode] = useState('INV_DESC');
  const [search, setSearch] = useState('');

  const range = useMemo(() => computeDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = (saleInvoices || []).filter((s) => {
      const d = s.saleDate || '';
      const inRange = (!range.from || d >= range.from) && (!range.to || d <= range.to);
      if (!inRange) return false;
      const isGst = Number(s.gstPercent || 0) > 0 && s.gstType !== 'NO GST';
      if (gstFilter === 'GST' && !isGst) return false;
      if (gstFilter === 'Non GST' && isGst) return false;
      if (q) {
        return (
          (s.invoiceNumber || '').toLowerCase().includes(q) ||
          (s.partyName || '').toLowerCase().includes(q) ||
          (s.itemName || '').toLowerCase().includes(q) ||
          (s.customerGstin || '').toLowerCase().includes(q) ||
          (s.status || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortMode === 'DATE_DESC') {
      list = [...list].sort((a, b) => {
        const cmp = String(b.saleDate || '').localeCompare(String(a.saleDate || ''));
        if (cmp !== 0) return cmp;
        const invCmp = String(b.invoiceNumber || '').localeCompare(String(a.invoiceNumber || ''), undefined, { numeric: true, sensitivity: 'base' });
        return invCmp !== 0 ? invCmp : Number(b.id) - Number(a.id);
      });
    } else {
      list = [...list].sort((a, b) => {
        const invCmp = String(b.invoiceNumber || '').localeCompare(String(a.invoiceNumber || ''), undefined, { numeric: true, sensitivity: 'base' });
        return invCmp !== 0 ? invCmp : Number(b.id) - Number(a.id);
      });
    }
    return list;
  }, [saleInvoices, range, gstFilter, sortMode, search]);

  return (
    <div className="space-y-4">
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
          <h1 className="text-[24px] font-bold text-[#223354]">Sale Invoice Register</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          <input
            type="text"
            placeholder="Search invoice, party, item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-[4px] w-48 sm:w-56 focus:outline-none focus:border-[#2c4762]"
          />
          <button
            type="button"
            title="Sort Options"
            aria-label="Sort Options"
            onClick={() => setSortOpen((p) => !p)}
            className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowDownUp size={15} />
          </button>
          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() =>
              exportCsv(
                'sale-invoices.csv',
                ['Inv. No', 'Inv. Date', 'Party Name', 'Items', 'Total', 'Status'],
                filtered.map((s) => [s.invoiceNumber, s.saleDate, s.partyName, s.itemName, s.totalAmount, s.status])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[12px] font-bold flex items-center justify-center cursor-pointer"
          >
            xl
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() =>
              exportPrintPdf(
                'Sale Invoice Register',
                ['Inv. No', 'Inv. Date', 'Party Name', 'Items', 'Total', 'Status'],
                filtered.map((s) => [
                  s.invoiceNumber,
                  formatDMY(s.saleDate),
                  s.partyName,
                  `${s.itemName} (×${s.quantity})`,
                  `₹${Number(s.totalAmount || 0).toLocaleString('en-IN')}`,
                  s.status,
                ])
              )
            }
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            PDF
          </button>
          <button
            type="button"
            title="Actions"
            disabled={filtered.length === 0}
            className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 disabled:opacity-45 flex items-center justify-center"
          >
            <Mail size={15} />
          </button>

          <select
            aria-label="GST Filter"
            value={gstFilter}
            onChange={(e) => setGstFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
          >
            <option value="All">All</option>
            <option value="GST">GST</option>
            <option value="Non GST">Non GST</option>
          </select>

          <div className="flex flex-col items-end">
            <select
              aria-label="Date Range"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatDMY(range.from)} - {formatDMY(range.to)}
            </div>
          </div>

          {preset === 'Custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1.5 border rounded text-xs bg-white" />
            </div>
          )}

          {onOpenCreateSaleInvoice && (
            <button
              type="button"
              aria-label="Create Invoice (Ctrl+N)"
              onClick={onOpenCreateSaleInvoice}
              className="h-[40px] px-5 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              INVOICE
            </button>
          )}

          {sortOpen && (
            <div className="absolute right-36 top-12 z-30 bg-white rounded shadow-xl border border-slate-200 p-3.5 w-60 text-xs space-y-2">
              <div className="font-bold text-[#223354]">Sort Options</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={sortMode === 'INV_DESC'} onChange={() => setSortMode('INV_DESC')} />
                <span>Invoice No (Newest First)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" checked={sortMode === 'DATE_DESC'} onChange={() => setSortMode('DATE_DESC')} />
                <span>Invoice Date (Newest First)</span>
              </label>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setSortOpen(false)}
                  className="px-3 py-1 bg-[#2c4762] text-white rounded font-bold cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-[44px] bg-[#2c4762] text-white text-[13px] font-bold">
                <th className="px-4 py-2 border-r border-white/25">Inv. No</th>
                <th className="px-4 py-2 border-r border-white/25">Inv. Date</th>
                <th className="px-4 py-2 border-r border-white/25">Party Name</th>
                <th className="px-4 py-2 text-right border-r border-white/25">Total</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                    No sale invoices found
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold">
                      {s.invoiceNumber}
                      <span
                        className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.status === 'PAID' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">{formatDMY(s.saleDate)}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{s.partyName}</div>
                      <div className="text-xs text-slate-500">
                        {s.itemName} (×{s.quantity}) • {s.gstType || `${s.gstPercent}% GST`}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      ₹{Number(s.totalAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {onMarkPaid && s.status !== 'PAID' && (
                        <button
                          type="button"
                          onClick={() => onMarkPaid(s.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2ea043] text-white rounded text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 size={12} /> Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          exportPrintPdf(
                            `Sale Invoice #${s.invoiceNumber} — ${s.partyName}`,
                            ['Item', 'Qty', 'GST %', 'Total'],
                            [[s.itemName, s.quantity, `${s.gstPercent}%`, `₹${Number(s.totalAmount || 0).toLocaleString('en-IN')}`]]
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-[#1976d2] rounded text-xs font-bold cursor-pointer"
                      >
                        <Printer size={12} /> Print
                      </button>
                      {onDeleteSaleInvoice && (
                        <button
                          type="button"
                          onClick={() => onDeleteSaleInvoice(s.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-700 rounded text-xs font-bold cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
