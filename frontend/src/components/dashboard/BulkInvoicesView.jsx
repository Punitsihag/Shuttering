import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';

function monthStartDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

export function BulkInvoicesView({ sites, settings, onBack, onGenerateBulk }) {
  const [step, setStep] = useState(1); // 1: Select Sites, 2: Invoices Date, 3: Create Invoices
  const [selectedIds, setSelectedIds] = useState([]);
  const [billingFrom, setBillingFrom] = useState(monthStartDate);
  const [billingTo, setBillingTo] = useState(todayDate);
  const [gstPercent, setGstPercent] = useState(String(settings?.defaultGstPercent ?? 18));
  const [discountPercent, setDiscountPercent] = useState('0');
  const [toastError, setToastError] = useState('');
  const [creating, setCreating] = useState(false);

  const eligibleSites = useMemo(
    () => (sites || []).filter((s) => s.status === 'CURRENT'),
    [sites]
  );

  const allChecked =
    eligibleSites.length > 0 && eligibleSites.every((s) => selectedIds.includes(s.id));

  const toggleAll = () => {
    setToastError('');
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleSites.map((s) => s.id));
    }
  };

  const toggleOne = (id) => {
    setToastError('');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleNextFromStep1 = () => {
    if (selectedIds.length === 0) {
      setToastError('Please select at least one site to continue.');
      return;
    }
    setToastError('');
    setStep(2);
  };

  const selectedSitesList = eligibleSites.filter((s) => selectedIds.includes(s.id));

  const handleCreate = async () => {
    setCreating(true);
    try {
      await onGenerateBulk({
        siteIds: selectedIds,
        billingFrom,
        billingTo,
        gstPercent: Number(gstPercent || 0),
        discountPercent: Number(discountPercent || 0),
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5 relative">
      {/* Top-center Red Snackbar/Alert matching live site */}
      {toastError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#e53935] text-white px-4 py-2.5 rounded-[4px] shadow-lg flex items-center gap-3 text-sm font-medium">
          <span>{toastError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setToastError('')}
            className="text-white/90 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-[25px] font-bold leading-[1.2] text-[#223354]">
          Create Bulk Invoices
        </h1>
      </div>

      {/* 3-Step Horizontal Stepper */}
      <div className="bg-white rounded-[4px] border border-black/8 p-5">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          {[
            { num: 1, label: 'Select Sites' },
            { num: 2, label: 'Invoices Date' },
            { num: 3, label: 'Create Invoices' },
          ].map((s, idx) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <React.Fragment key={s.num}>
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
                      active || done
                        ? 'bg-[#314d67] text-white'
                        : 'bg-slate-300 text-white'
                    }`}
                  >
                    {done ? <Check size={14} /> : s.num}
                  </div>
                  <span
                    className={`text-sm font-semibold ${
                      active || done ? 'text-[#223354]' : 'text-slate-400'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < 2 && <div className="flex-1 h-[1px] bg-slate-200 mx-4" />}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Step 1: Select Sites Table */}
      {step === 1 && (
        <div className="bg-white rounded-[4px] border border-black/8 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="h-[44px] bg-[#314d67] text-white text-[13px] font-bold">
                  <th className="px-4 py-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="select all sites"
                      checked={allChecked}
                      onChange={toggleAll}
                      className="w-4 h-4 accent-[#37a239] cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-2">S.N.</th>
                  <th className="px-4 py-2">Party Name</th>
                  <th className="px-4 py-2">Site</th>
                  <th className="px-4 py-2">From – To</th>
                  <th className="px-4 py-2">Created On</th>
                  <th className="px-4 py-2">Amount</th>
                  <th className="px-4 py-2">Unbilled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm text-[#223354]">
                {eligibleSites.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 border-b border-slate-200 text-center text-slate-400 text-sm">
                      {/* Clean horizontal empty state matching live */}
                    </td>
                  </tr>
                ) : (
                  eligibleSites.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={() => toggleOne(s.id)}
                          className="w-4 h-4 accent-[#314d67] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 font-semibold">{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold">{s.partyName}</td>
                      <td className="px-4 py-3">
                        ({s.siteNumber || s.id}) {s.siteName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {billingFrom} – {billingTo}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        ₹{Number(s.balanceDue || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#1565c0]">
                        {s.pendingQty || 0} pcs
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 flex justify-end border-t border-slate-200">
            <button
              type="button"
              onClick={handleNextFromStep1}
              className="bg-[#314d67] hover:bg-[#24394d] text-white font-semibold text-sm px-6 py-2 rounded-[4px] cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Invoices Date */}
      {step === 2 && (
        <div className="bg-white rounded-[4px] border border-black/8 p-6 max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-[#223354]">Configure Billing Dates &amp; Tax</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Billing From *</label>
              <input
                type="date"
                value={billingFrom}
                onChange={(e) => setBillingFrom(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Billing To *</label>
              <input
                type="date"
                value={billingTo}
                onChange={(e) => setBillingTo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Default GST %</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discount %</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-5 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold text-[#223354] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="bg-[#314d67] hover:bg-[#24394d] text-white font-semibold text-sm px-6 py-2 rounded-[4px] cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Confirm & Create Invoices */}
      {step === 3 && (
        <div className="bg-white rounded-[4px] border border-black/8 p-6 max-w-3xl space-y-4">
          <h2 className="text-lg font-bold text-[#223354]">
            Ready to Generate Invoices ({selectedSitesList.length} Sites)
          </h2>
          <p className="text-xs text-slate-600">
            Period: <strong>{billingFrom}</strong> to <strong>{billingTo}</strong> • GST:{' '}
            <strong>{gstPercent}%</strong> • Discount: <strong>{discountPercent}%</strong>
          </p>
          <ul className="divide-y divide-slate-200 border border-slate-200 rounded-[4px] text-sm">
            {selectedSitesList.map((s) => (
              <li key={s.id} className="px-4 py-2.5 flex items-center justify-between">
                <span>
                  <strong>({s.siteNumber || s.id}) {s.siteName}</strong> – {s.partyName}
                </span>
                <span className="text-xs text-slate-500">{s.pendingQty || 0} pending pcs</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-5 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold text-[#223354] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={handleCreate}
              className="bg-[#37a239] hover:bg-[#2e8b30] text-white font-bold text-sm px-6 py-2 rounded-[4px] cursor-pointer disabled:opacity-60"
            >
              {creating ? 'Creating Invoices...' : 'Create Invoices'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
