import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function isDuplicateChallanEntry(existingList, challanNumber, challanDate, { excludeIds = null, matchType = null } = {}) {
  const num = String(challanNumber || '').trim().toLowerCase();
  const date = String(challanDate || '').trim().slice(0, 10);
  if (!num || !date) return null;
  const typeUpper = matchType ? String(matchType).trim().toUpperCase() : null;
  const excludeStr = excludeIds ? new Set(Array.from(excludeIds, (id) => String(id))) : null;

  return (existingList || []).find((c) => {
    if (excludeStr && excludeStr.has(String(c.id))) return false;
    if (typeUpper) {
      const cType = String(c.type || c.challanType || '').trim().toUpperCase();
      if (cType !== typeUpper) return false;
    }
    const cNum = String(c.challanNumber || '').trim().toLowerCase();
    const cDate = String(c.challanDate || '').trim().slice(0, 10);
    return cNum === num && cDate === date;
  }) || null;
}

export default function DuplicateChallanNoticeModal({
  open,
  challanNumber,
  challanDate,
  existingLabel,
  entityKind = 'Party',
  confirmLabel = 'I want to add this challan',
  submitting = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-amber-300 overflow-hidden">
        <div className="bg-amber-600 text-white px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm">
            <AlertTriangle size={18} />
            Duplicate Entry Notification
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="text-white/80 hover:text-white cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-3 text-sm text-slate-700">
          <p className="font-semibold text-[#0d2c54]">
            A challan with the <span className="text-red-700">same Challan No.</span> and{' '}
            <span className="text-red-700">same Date</span> is already entered.
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs space-y-1">
            <div><span className="font-bold text-slate-600">Challan No.:</span> <span className="font-mono font-bold text-[#0d2c54]">{challanNumber}</span></div>
            <div><span className="font-bold text-slate-600">Date:</span> <span className="font-bold text-[#0d2c54]">{challanDate}</span></div>
            <div><span className="font-bold text-slate-600">Existing {entityKind}:</span> <span className="font-bold text-[#0d2c54]">{existingLabel || '—'}</span></div>
          </div>
          <p className="text-xs text-slate-600">
            Do you want to enter this challan again? Click the button below to continue adding it.
          </p>
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#0b2c59] hover:bg-[#082447] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
