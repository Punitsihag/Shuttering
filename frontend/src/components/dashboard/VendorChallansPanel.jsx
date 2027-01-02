import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { buildVendorChallanExport, compareChallanNumberDesc, exportChallanExcel, exportChallanPdf } from '../../utils/challanExport';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { formatLookupAddress } from '../../utils/gstinHelper';
import GstinLookupInput from './GstinLookupInput';
import DuplicateChallanNoticeModal, { isDuplicateChallanEntry } from './DuplicateChallanNoticeModal';
import SearchableItemSelect from './SearchableItemSelect';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { useDriverDirectory } from '../../utils/driverDirectory';
import FinancialYearDateBar from './FinancialYearDateBar';
import { showConfirmPopup, showTopToast } from './TopToast';
import {
  countByFinancialYear,
  getFinancialYearForDate,
  getFinancialYearOptions,
  getFinancialYearRange,
  getFyLabelForDate,
  matchesFyAndDateRange,
} from '../../utils/financialYear';

const TYPE_META = {
  PURCHASE: { label: 'Purchased Material', docTitle: 'PURCHASED MATERIAL', prefix: 'PC-', badge: 'bg-blue-100 text-blue-800' },
  RENTAL_IN: { label: 'Rental Material', docTitle: 'RENTAL MATERIAL', prefix: 'RM-', badge: 'bg-amber-100 text-amber-800' },
  RETURN_VENDOR: { label: 'Issue to Vendor', docTitle: 'ISSUE TO VENDOR', prefix: 'IV-', badge: 'bg-rose-100 text-rose-800' },
};

function extractCode(gstin, stateText, addrText) {
  const g = String(gstin || '').trim();
  if (/^\d{2}/.test(g)) return g.slice(0, 2);
  const paren = `${stateText || ''} ${addrText || ''}`.match(/\((\d{2})\)/);
  return paren ? paren[1] : '';
}

function partyToAddr(p) {
  const addr = [p.billingAddress || p.address, p.billingAddressLine2, p.place || p.city, p.state, p.pincode]
    .filter(Boolean)
    .join(', ');
  const gstin = p.gstin && p.gstin !== 'Non-GST' ? p.gstin : '';
  return {
    name: p.name || '',
    address: addr,
    gstin,
    stateCode: extractCode(gstin, p.state, addr),
  };
}

function getVendorAddrDefaults(vendor, type, settings, user) {
  const isIssue = type === 'RETURN_VENDOR';
  const billAddr = [vendor?.address, vendor?.addressLine2, vendor?.place, vendor?.state, vendor?.pincode]
    .filter(Boolean)
    .join(', ');
  const billGstin = vendor?.gstin && vendor.gstin !== 'Non-GST' ? vendor.gstin : '';
  const bill = {
    name: vendor?.name || '',
    address: billAddr,
    gstin: billGstin,
    stateCode: extractCode(billGstin, vendor?.state, billAddr),
  };

  const shipAddr = [vendor?.shipAddress, vendor?.shipAddressLine2, vendor?.shipPlace, vendor?.shipState, vendor?.shipPincode]
    .filter(Boolean)
    .join(', ');
  const shipGstin = vendor?.shipGstin && vendor.shipGstin !== 'Non-GST' ? vendor.shipGstin : billGstin;
  const s = settings || {};
  const godownAddr = [
    s.godownAddress1 || s.officeAddress1,
    s.godownAddress2 || s.officeAddress2,
    s.godownPlace || s.officePlace,
    s.godownState || s.officeState,
    s.godownPincode || s.officePincode,
  ].filter(Boolean).join(', ');
  const companyGstin = user?.gstin || '03AFMFS9648M1Z5';
  const companyName = user?.companyName || 'SKYWINN SCAFFOLDING AND SHUTTERING';

  const ship = isIssue
    ? {
        name: shipAddr ? (vendor?.shipName || vendor?.name || '') : bill.name,
        address: shipAddr || billAddr,
        gstin: shipAddr ? shipGstin : billGstin,
        stateCode: extractCode(shipAddr ? shipGstin : billGstin, shipAddr ? vendor?.shipState : vendor?.state, shipAddr || billAddr),
      }
    : {
        name: companyName,
        address: godownAddr,
        gstin: companyGstin,
        stateCode: extractCode(companyGstin, s.godownState || s.officeState, godownAddr),
      };

  return { bill, ship };
}

function AddressPairEditor({ addrs, setAddrs, parties = [] }) {
  const pickParty = (target, partyId) => {
    const p = parties.find((x) => String(x.id) === String(partyId));
    if (!p) return;
    const mapped = partyToAddr(p);
    if (target === 'bill') {
      setAddrs((prev) => ({
        ...prev,
        billToName: mapped.name,
        billToAddress: mapped.address,
        billToGstin: mapped.gstin,
        billToStateCode: mapped.stateCode,
      }));
    } else {
      setAddrs((prev) => ({
        ...prev,
        placeOfSupplyName: mapped.name,
        placeOfSupplyAddress: mapped.address,
        placeOfSupplyGstin: mapped.gstin,
        placeOfSupplyStateCode: mapped.stateCode,
      }));
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      {/* Bill To */}
      <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wide text-[#0b2c59]">Bill To Address</span>
          {parties.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) pickParty('bill', e.target.value);
                e.target.value = '';
              }}
              className="px-2 py-0.5 border border-blue-200 rounded bg-white text-[11px] font-semibold text-[#0b2c59]"
            >
              <option value="">Pick from Party...</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>
        <input
          type="text"
          placeholder="Bill To Name"
          value={addrs.billToName}
          onChange={(e) => setAddrs((p) => ({ ...p, billToName: e.target.value }))}
          className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
        />
        <textarea
          rows={2}
          placeholder="Bill To Full Address"
          value={addrs.billToAddress}
          onChange={(e) => setAddrs((p) => ({ ...p, billToAddress: e.target.value }))}
          className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
        />
        <div className="space-y-2">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Bill To GSTIN (auto-fills Name &amp; Address)</label>
            <GstinLookupInput
              compact
              value={addrs.billToGstin}
              placeholder="Bill To GSTIN"
              onChange={(clean, decoded) =>
                setAddrs((p) => ({
                  ...p,
                  billToGstin: clean,
                  billToStateCode: decoded.stateCode || p.billToStateCode,
                }))
              }
              onResolved={(res) =>
                setAddrs((p) => ({
                  ...p,
                  billToGstin: res.gstin || p.billToGstin,
                  billToName: res.name || p.billToName,
                  billToAddress: formatLookupAddress(res) || p.billToAddress,
                  billToStateCode: res.stateCode || p.billToStateCode,
                }))
              }
            />
          </div>
          <input
            type="text"
            placeholder="State Code (e.g. 03)"
            value={addrs.billToStateCode}
            onChange={(e) => setAddrs((p) => ({ ...p, billToStateCode: e.target.value }))}
            className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
          />
        </div>
      </div>

      {/* Ship To / Place of Supply */}
      <div className="border border-blue-200 rounded-lg p-3 bg-blue-50/40 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wide text-[#0b2c59]">Ship To / Place of Supply</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setAddrs((prev) => ({
                  ...prev,
                  placeOfSupplyName: prev.billToName,
                  placeOfSupplyAddress: prev.billToAddress,
                  placeOfSupplyGstin: prev.billToGstin,
                  placeOfSupplyStateCode: prev.billToStateCode,
                }))
              }
              className="px-2 py-0.5 border border-slate-300 rounded bg-white text-[10px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Copy Bill To
            </button>
            {parties.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) pickParty('ship', e.target.value);
                  e.target.value = '';
                }}
                className="px-2 py-0.5 border border-blue-200 rounded bg-white text-[11px] font-semibold text-[#0b2c59]"
              >
                <option value="">Pick from Party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>
        <input
          type="text"
          placeholder="Ship To / Site Name"
          value={addrs.placeOfSupplyName}
          onChange={(e) => setAddrs((p) => ({ ...p, placeOfSupplyName: e.target.value }))}
          className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
        />
        <textarea
          rows={2}
          placeholder="Ship To / Place of Supply Full Address"
          value={addrs.placeOfSupplyAddress}
          onChange={(e) => setAddrs((p) => ({ ...p, placeOfSupplyAddress: e.target.value }))}
          className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
        />
        <div className="space-y-2">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Ship To GSTIN (auto-fills Name &amp; Address)</label>
            <GstinLookupInput
              compact
              value={addrs.placeOfSupplyGstin}
              placeholder="Ship To GSTIN"
              onChange={(clean, decoded) =>
                setAddrs((p) => ({
                  ...p,
                  placeOfSupplyGstin: clean,
                  placeOfSupplyStateCode: decoded.stateCode || p.placeOfSupplyStateCode,
                }))
              }
              onResolved={(res) =>
                setAddrs((p) => ({
                  ...p,
                  placeOfSupplyGstin: res.gstin || p.placeOfSupplyGstin,
                  placeOfSupplyName: res.name || p.placeOfSupplyName,
                  placeOfSupplyAddress: formatLookupAddress(res) || p.placeOfSupplyAddress,
                  placeOfSupplyStateCode: res.stateCode || p.placeOfSupplyStateCode,
                }))
              }
            />
          </div>
          <input
            type="text"
            placeholder="State Code (e.g. 03)"
            value={addrs.placeOfSupplyStateCode}
            onChange={(e) => setAddrs((p) => ({ ...p, placeOfSupplyStateCode: e.target.value }))}
            className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
          />
        </div>
      </div>
    </div>
  );
}

function VendorChallanModal({ type, vendors, parties = [], inventory, settings, user, existingChallans, onClose, onSaved }) {
  const meta = TYPE_META[type];
  const initVendor = vendors[0] || null;
  const initDefaults = getVendorAddrDefaults(initVendor, type, settings, user);
  const [vendorId, setVendorId] = useState(initVendor?.id ? String(initVendor.id) : '');
  const [vendorName, setVendorName] = useState(initVendor?.name || '');
  const [addrs, setAddrs] = useState({
    billToName: initDefaults.bill.name,
    billToAddress: initDefaults.bill.address,
    billToGstin: initDefaults.bill.gstin,
    billToStateCode: initDefaults.bill.stateCode,
    placeOfSupplyName: initDefaults.ship.name,
    placeOfSupplyAddress: initDefaults.ship.address,
    placeOfSupplyGstin: initDefaults.ship.gstin,
    placeOfSupplyStateCode: initDefaults.ship.stateCode,
  });
  const [returnSourceType, setReturnSourceType] = useState('PURCHASE');
  const [challanNumber, setChallanNumber] = useState(() => {
    const used = new Set(existingChallans.map((c) => c.challanNumber));
    let i = 1;
    while (used.has(`${meta.prefix}${String(i).padStart(3, '0')}`)) i += 1;
    return `${meta.prefix}${String(i).padStart(3, '0')}`;
  });
  const [challanDate, setChallanDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hsnCode, setHsnCode] = useState('730890');
  const [cartage, setCartage] = useState('');
  const [estimateValue, setEstimateValue] = useState('');
  const [estimateWeight, setEstimateWeight] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [ewayBillNo, setEwayBillNo] = useState('');
  const [draftItemId, setDraftItemId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftRate, setDraftRate] = useState('');
  const [rows, setRows] = useState([]);
  const [editingRowUid, setEditingRowUid] = useState(null);
  const [editRowQty, setEditRowQty] = useState('');
  const [editRowRate, setEditRowRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDupRows, setPendingDupRows] = useState(null);
  const [dupMatch, setDupMatch] = useState(null);
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory([existingChallans]);

  const addLine = () => {
    const inv = inventory.find((i) => String(i.id) === draftItemId);
    if (!inv || Number(draftQty) <= 0) return;
    setRows((prev) => [
      ...prev,
      { uid: `${Date.now()}-${Math.random()}`, inventoryItemId: inv.id, itemName: inv.itemName, quantity: Number(draftQty), ratePerUnit: Number(draftRate || 0) },
    ]);
    setDraftItemId('');
    setDraftQty('');
    setDraftRate('');
  };

  const checkDuplicate = () => {
    if (saving) return null;
    return isDuplicateChallanEntry(existingChallans, challanNumber, challanDate, { matchType: type });
  };

  const performSave = async (finalRows) => {
    setSaving(true);
    try {
      await apiRequest('/api/company/vendor-challans/batch', {
        method: 'POST',
        body: JSON.stringify({
          vendorId: vendorId ? Number(vendorId) : null,
          vendorName: vendorName || 'Vendor',
          challanType: type,
          returnSourceType,
          challanNumber: challanNumber.trim() || undefined,
          challanDate,
          hsnCode: hsnCode || '730890',
          transportCharge: cartage ? Number(cartage) : 0,
          estimateValue: estimateValue !== '' ? Number(estimateValue) : null,
          estimateWeight: estimateWeight !== '' ? Number(estimateWeight) : null,
          vehicleNo,
          transporterName,
          driverMobile,
          ewayBillNo,
          ...addrs,
          items: finalRows.map((r) => ({ inventoryItemId: r.inventoryItemId, quantity: r.quantity, ratePerUnit: r.ratePerUnit })),
        }),
      });
      if (vehicleNo && vehicleNo.trim()) {
        saveDriver({ vehicleNo, driverName: transporterName, driverMobile });
      }
      setPendingDupRows(null);
      setDupMatch(null);
      showTopToast('success', `${meta.label || 'Vendor'} Challan ${challanNumber.trim() || ''} saved!`);
      onClose();
      onSaved();
    } catch (err) {
      showTopToast('error', err.message || 'Failed to save vendor challan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let finalRows = [...rows];
    if (finalRows.length === 0 && draftItemId && Number(draftQty) > 0) {
      const inv = inventory.find((i) => String(i.id) === draftItemId);
      if (inv) {
        finalRows = [{ inventoryItemId: inv.id, itemName: inv.itemName, quantity: Number(draftQty), ratePerUnit: Number(draftRate || 0) }];
      }
    }
    if (finalRows.length === 0) {
      alert('Please add at least one item.');
      return;
    }
    const match = checkDuplicate();
    if (match) {
      setDupMatch(match);
      setPendingDupRows(finalRows);
      return;
    }
    await performSave(finalRows);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-[#0b2c59] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-bold">{meta.docTitle} CHALLAN</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-sm text-[#223354]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Select Vendor / Party</label>
              <select
                value={vendorId}
                onChange={(e) => {
                  const id = e.target.value;
                  setVendorId(id);
                  const found = vendors.find((v) => String(v.id) === id);
                  if (found) {
                    setVendorName(found.name);
                    const next = getVendorAddrDefaults(found, type, settings, user);
                    setAddrs({
                      billToName: next.bill.name,
                      billToAddress: next.bill.address,
                      billToGstin: next.bill.gstin,
                      billToStateCode: next.bill.stateCode,
                      placeOfSupplyName: next.ship.name,
                      placeOfSupplyAddress: next.ship.address,
                      placeOfSupplyGstin: next.ship.gstin,
                      placeOfSupplyStateCode: next.ship.stateCode,
                    });
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Manual Name...</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Vendor / Party Name *</label>
              <input type="text" required value={vendorName} onChange={(e) => setVendorName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                Date
                {getFinancialYearForDate(challanDate) && (
                  <span
                    title={getFinancialYearRange(getFinancialYearForDate(challanDate)).displayRange}
                    className="ml-1.5 px-1.5 py-0.2 rounded bg-blue-100 text-[#0b2c59] text-[9.5px] font-extrabold"
                  >
                    FY {getFinancialYearForDate(challanDate)}
                  </span>
                )}
              </label>
              <input type="date" value={challanDate} onChange={(e) => setChallanDate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          <AddressPairEditor addrs={addrs} setAddrs={setAddrs} parties={parties} />

          {type === 'RETURN_VENDOR' && (
            <div className="flex items-center gap-4 text-xs font-bold bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              <span>Issuing which material?</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={returnSourceType === 'PURCHASE'} onChange={() => setReturnSourceType('PURCHASE')} />
                Purchased Material
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={returnSourceType === 'RENTAL_IN'} onChange={() => setReturnSourceType('RENTAL_IN')} />
                Rental / Hired Material
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div>
              <label className="block text-xs font-bold mb-1">Challan No.</label>
              <input
                type="text"
                value={challanNumber}
                onChange={(e) => setChallanNumber(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">HSN Code</label>
              <input type="text" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Cartage (₹)</label>
              <input type="number" min="0" step="0.01" value={cartage} onChange={(e) => setCartage(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                Estimate Value (₹)
                {type !== 'PURCHASE' && <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>}
              </label>
              <input type="number" min="0" step="0.01" placeholder={type !== 'PURCHASE' ? 'Auto from Kata Wt × 82.6' : 'Manual value'} value={estimateValue} onChange={(e) => setEstimateValue(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Kata Parchi Wt (KG)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={estimateWeight}
                onChange={(e) => {
                  const val = e.target.value;
                  setEstimateWeight(val);
                  if (type !== 'PURCHASE') {
                    if (val === '') {
                      setEstimateValue('');
                    } else {
                      const wt = Number(val);
                      if (Number.isFinite(wt) && wt >= 0) {
                        setEstimateValue(String(Math.round(wt * 82.6 * 100) / 100));
                      }
                    }
                  }
                }}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-bold mb-1">Select Item *</label>
              <SearchableItemSelect
                items={inventory}
                value={draftItemId}
                onChange={setDraftItemId}
                placeholder="Choose item... (type e.g. 24)"
                inputClassName="rounded-lg"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold mb-1">Qty *</label>
              <input type="number" min="1" value={draftQty} onChange={(e) => setDraftQty(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Rate (₹)</label>
              <input type="number" min="0" step="0.01" value={draftRate} onChange={(e) => setDraftRate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-2">
              <button type="button" onClick={addLine} className="w-full h-[38px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold cursor-pointer">+ Add</button>
            </div>
          </div>

          {rows.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2">Rate</th>
                    <th className="px-3 py-2 text-right">Edit / Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => {
                    const isEditing = editingRowUid === r.uid;
                    const saveEdit = () => {
                      const nextQty = Number(editRowQty);
                      if (!Number.isFinite(nextQty) || nextQty <= 0) {
                        showTopToast('warning', 'Enter a valid positive quantity.');
                        return;
                      }
                      const nextRate = editRowRate !== '' ? Math.max(0, Number(editRowRate) || 0) : 0;
                      setRows((p) =>
                        p.map((x) => (x.uid === r.uid ? { ...x, quantity: nextQty, ratePerUnit: nextRate } : x))
                      );
                      setEditingRowUid(null);
                    };
                    return (
                      <tr key={r.uid} className={isEditing ? 'bg-blue-50/60' : ''}>
                        <td className="px-3 py-1.5 font-semibold">{r.itemName}</td>
                        <td className="px-3 py-1.5">
                          {isEditing ? (
                            <input
                              type="number"
                              min="1"
                              autoFocus
                              value={editRowQty}
                              onChange={(e) => setEditRowQty(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEdit();
                                } else if (e.key === 'Escape') {
                                  setEditingRowUid(null);
                                }
                              }}
                              className="w-20 px-2 py-1 border border-[#1261d4] rounded text-xs font-bold bg-white"
                            />
                          ) : (
                            <span className="font-semibold">{r.quantity}</span>
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editRowRate}
                              onChange={(e) => setEditRowRate(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEdit();
                                } else if (e.key === 'Escape') {
                                  setEditingRowUid(null);
                                }
                              }}
                              className="w-20 px-2 py-1 border border-[#1261d4] rounded text-xs bg-white"
                            />
                          ) : (
                            `₹${r.ratePerUnit}`
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button type="button" title="Save Qty" onClick={saveEdit} className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"><Check size={13} /></button>
                              <button type="button" title="Cancel" onClick={() => setEditingRowUid(null)} className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"><X size={13} /></button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Edit Qty"
                                onClick={() => {
                                  setEditingRowUid(r.uid);
                                  setEditRowQty(String(r.quantity));
                                  setEditRowRate(String(r.ratePerUnit ?? 0));
                                }}
                                className="px-2 py-1 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                              >
                                <Edit2 size={11} />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingRowUid === r.uid) setEditingRowUid(null);
                                  setRows((p) => p.filter((x) => x.uid !== r.uid));
                                }}
                                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <VehicleNoAutocomplete
              value={vehicleNo}
              onChange={setVehicleNo}
              drivers={savedDrivers}
              onSelectDriver={(d) => {
                setVehicleNo(d.vehicleNo || '');
                if (d.driverName) setTransporterName(d.driverName);
                if (d.driverMobile) setDriverMobile(d.driverMobile);
              }}
              onExactMatch={(d) => {
                if (!transporterName && d.driverName) setTransporterName(d.driverName);
                if (!driverMobile && d.driverMobile) setDriverMobile(d.driverMobile);
              }}
              placeholder="Vehicle No. (e.g. CH)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
            <input type="text" placeholder="Driver Name" value={transporterName} onChange={(e) => setTransporterName(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-lg" />
            <input type="text" placeholder="Driver Mobile" value={driverMobile} onChange={(e) => setDriverMobile(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-lg" />
            <input type="text" placeholder="E-Way Bill No." value={ewayBillNo} onChange={(e) => setEwayBillNo(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-lg" />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1261d4] hover:bg-[#0e4ead] text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60">
              {saving ? 'SAVING...' : 'SAVE CHALLAN'}
            </button>
          </div>
        </form>
      </div>
      <DuplicateChallanNoticeModal
        open={Boolean(pendingDupRows && dupMatch)}
        challanNumber={challanNumber.trim()}
        challanDate={challanDate}
        existingLabel={dupMatch?.vendorName || '—'}
        entityKind="Vendor"
        confirmLabel="I want to add this challan"
        submitting={saving}
        onCancel={() => { setPendingDupRows(null); setDupMatch(null); }}
        onConfirm={() => performSave(pendingDupRows || [])}
      />
    </div>
  );
}

function EditVendorChallanModal({ lines, type, vendors = [], parties = [], inventory = [], existingChallans = [], settings, user, onClose, onSaved }) {
  const first = lines[0] || {};
  const meta = TYPE_META[type] || TYPE_META.PURCHASE;
  const lineIds = useMemo(() => new Set(lines.map((l) => l.id)), [lines]);
  const matchedVendor = vendors.find(
    (v) => (first.vendorId != null && String(v.id) === String(first.vendorId))
      || (first.vendorName && String(v.name || '').trim().toLowerCase() === String(first.vendorName).trim().toLowerCase())
  ) || null;
  const fallback = getVendorAddrDefaults(matchedVendor, type, settings, user);
  const [addrs, setAddrs] = useState({
    billToName: first.billToName || fallback.bill.name,
    billToAddress: first.billToAddress || fallback.bill.address,
    billToGstin: first.billToGstin || fallback.bill.gstin,
    billToStateCode: first.billToStateCode || fallback.bill.stateCode,
    placeOfSupplyName: first.placeOfSupplyName || fallback.ship.name,
    placeOfSupplyAddress: first.placeOfSupplyAddress || fallback.ship.address,
    placeOfSupplyGstin: first.placeOfSupplyGstin || fallback.ship.gstin,
    placeOfSupplyStateCode: first.placeOfSupplyStateCode || fallback.ship.stateCode,
  });
  const firstEstVal = lines.find((x) => x.estimateValue != null && Number(x.estimateValue) > 0)?.estimateValue ?? '';
  const firstEstWt = lines.find((x) => x.estimateWeight != null && Number(x.estimateWeight) > 0)?.estimateWeight ?? '';
  const [header, setHeader] = useState({
    challanNumber: first.challanNumber || '',
    challanDate: first.challanDate || '',
    hsnCode: '730890',
    transportCharge: lines.find((x) => Number(x.transportCharge || 0) > 0)?.transportCharge ?? (first.transportCharge ?? ''),
    estimateValue: firstEstVal,
    estimateWeight: firstEstWt,
    vehicleNo: first.vehicleNo || '',
    transporterName: first.transporterName || '',
    driverMobile: first.driverMobile || '',
    ewayBillNo: first.ewayBillNo || '',
    returnSourceType: first.returnSourceType || 'PURCHASE',
    notes: first.notes || '',
  });
  const [itemRows, setItemRows] = useState(() =>
    lines.map((l) => ({
      id: l.id,
      inventoryItemId: l.inventoryItemId,
      itemName: l.itemName,
      quantity: l.quantity,
      ratePerUnit: l.ratePerUnit ?? 0,
      isNew: false,
    }))
  );
  const [draftItemId, setDraftItemId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftRate, setDraftRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [dupMatch, setDupMatch] = useState(null);
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory([existingChallans]);

  const handleAddNewLine = () => {
    const inv = inventory.find((i) => String(i.id) === String(draftItemId));
    if (!inv || Number(draftQty) <= 0) return;
    setItemRows((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}-${Math.random()}`,
        inventoryItemId: inv.id,
        itemName: inv.itemName,
        quantity: Number(draftQty),
        ratePerUnit: Number(draftRate || 0),
        isNew: true,
      },
    ]);
    setDraftItemId('');
    setDraftQty('');
    setDraftRate('');
  };

  const checkDuplicate = () => {
    if (saving) return null;
    return isDuplicateChallanEntry(existingChallans, header.challanNumber, header.challanDate, {
      excludeIds: lineIds,
      matchType: type,
    });
  };

  const performSave = async () => {
    let allRows = [...itemRows];
    if (draftItemId && Number(draftQty) > 0) {
      const inv = inventory.find((i) => String(i.id) === String(draftItemId));
      if (inv) {
        allRows.push({
          id: `new-${Date.now()}-${Math.random()}`,
          inventoryItemId: inv.id,
          itemName: inv.itemName,
          quantity: Number(draftQty),
          ratePerUnit: Number(draftRate || 0),
          isNew: true,
        });
      }
    }
    const existingRows = allRows.filter((r) => !r.isNew);
    const newRows = allRows.filter((r) => r.isNew);
    if (allRows.length === 0) {
      alert('Please keep or add at least one item.');
      return;
    }

    setSaving(true);
    try {
      const estValNum = header.estimateValue !== '' ? Number(header.estimateValue) : null;
      const estWtNum = header.estimateWeight !== '' ? Number(header.estimateWeight) : null;
      const finalChallanNo = header.challanNumber.trim() || first.challanNumber;
      const finalDate = header.challanDate || first.challanDate;
      const finalHsn = header.hsnCode.trim() || '730890';
      const finalTransport = header.transportCharge === '' ? 0 : Number(header.transportCharge);

      for (let i = 0; i < existingRows.length; i += 1) {
        const row = existingRows[i];
        await apiRequest(`/api/company/vendor-challans/${row.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            challanNumber: finalChallanNo,
            challanDate: finalDate,
            hsnCode: finalHsn,
            transportCharge: i === 0 ? finalTransport : 0,
            estimateValue: estValNum,
            estimateWeight: estWtNum,
            vehicleNo: header.vehicleNo,
            transporterName: header.transporterName,
            driverMobile: header.driverMobile,
            ewayBillNo: header.ewayBillNo,
            returnSourceType: header.returnSourceType,
            notes: header.notes,
            ...addrs,
            quantity: Number(row.quantity),
            ratePerUnit: Number(row.ratePerUnit || 0),
          }),
        });
      }

      if (newRows.length > 0) {
        await apiRequest('/api/company/vendor-challans/batch', {
          method: 'POST',
          body: JSON.stringify({
            vendorId: first.vendorId ? Number(first.vendorId) : null,
            vendorName: first.vendorName || addrs.billToName || 'Vendor',
            challanType: type,
            returnSourceType: header.returnSourceType,
            challanNumber: finalChallanNo,
            challanDate: finalDate,
            hsnCode: finalHsn,
            transportCharge: existingRows.length === 0 ? finalTransport : 0,
            estimateValue: estValNum,
            estimateWeight: estWtNum,
            vehicleNo: header.vehicleNo,
            transporterName: header.transporterName,
            driverMobile: header.driverMobile,
            ewayBillNo: header.ewayBillNo,
            notes: header.notes,
            ...addrs,
            items: newRows.map((r) => ({
              inventoryItemId: r.inventoryItemId,
              quantity: Number(r.quantity),
              ratePerUnit: Number(r.ratePerUnit || 0),
            })),
          }),
        });
      }

      if (header.vehicleNo && header.vehicleNo.trim()) {
        saveDriver({
          vehicleNo: header.vehicleNo,
          driverName: header.transporterName,
          driverMobile: header.driverMobile,
        });
      }
      setDupMatch(null);
      showTopToast('success', `Vendor Challan ${header.challanNumber || ''} updated!`);
      onClose();
      onSaved();
    } catch (err) {
      showTopToast('error', err.message || 'Failed to update vendor challan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const match = checkDuplicate();
    if (match) {
      setDupMatch(match);
      return;
    }
    await performSave();
  };

  const handleDeleteLine = async (row) => {
    if (row.isNew) {
      setItemRows((prev) => prev.filter((r) => r.id !== row.id));
      return;
    }
    if (!await showConfirmPopup('Delete this line item from the vendor challan and restore godown stock?')) return;
    try {
      await apiRequest(`/api/company/vendor-challans/${row.id}`, { method: 'DELETE' });
      const next = itemRows.filter((r) => r.id !== row.id);
      await onSaved();
      if (next.length === 0) onClose();
      else setItemRows(next);
    } catch (err) {
      alert(err.message || 'Failed to delete line item.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-[#0b2c59] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-bold">Edit {meta.label} — {first.challanNumber}</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div>
              <label className="block font-bold mb-1">Challan No.</label>
              <input type="text" required value={header.challanNumber} onChange={(e) => setHeader({ ...header, challanNumber: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold bg-white" />
            </div>
            <div>
              <label className="block font-bold mb-1">
                Date
                {getFinancialYearForDate(header.challanDate) && (
                  <span
                    title={getFinancialYearRange(getFinancialYearForDate(header.challanDate)).displayRange}
                    className="ml-1.5 px-1.5 py-0.2 rounded bg-blue-100 text-[#0b2c59] text-[9.5px] font-extrabold"
                  >
                    FY {getFinancialYearForDate(header.challanDate)}
                  </span>
                )}
              </label>
              <input type="date" value={header.challanDate} onChange={(e) => setHeader({ ...header, challanDate: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block font-bold mb-1">HSN Code</label>
              <input type="text" value={header.hsnCode} onChange={(e) => setHeader({ ...header, hsnCode: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block font-bold mb-1">Cartage (₹)</label>
              <input type="number" min="0" step="0.01" value={header.transportCharge} onChange={(e) => setHeader({ ...header, transportCharge: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block font-bold mb-1">
                Estimate Value (₹)
                {type !== 'PURCHASE' && <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>}
              </label>
              <input type="number" min="0" step="0.01" placeholder={type !== 'PURCHASE' ? 'Auto from Kata Wt × 82.6' : 'Manual value'} value={header.estimateValue} onChange={(e) => setHeader({ ...header, estimateValue: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white" />
            </div>
            <div>
              <label className="block font-bold mb-1">Kata Parchi Wt (KG)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={header.estimateWeight}
                onChange={(e) => {
                  const val = e.target.value;
                  if (type !== 'PURCHASE') {
                    let nextEst = header.estimateValue;
                    if (val === '') {
                      nextEst = '';
                    } else {
                      const wt = Number(val);
                      if (Number.isFinite(wt) && wt >= 0) {
                        nextEst = String(Math.round(wt * 82.6 * 100) / 100);
                      }
                    }
                    setHeader({ ...header, estimateWeight: val, estimateValue: nextEst });
                  } else {
                    setHeader({ ...header, estimateWeight: val });
                  }
                }}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
          </div>

          <AddressPairEditor addrs={addrs} setAddrs={setAddrs} parties={parties} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <VehicleNoAutocomplete
              value={header.vehicleNo}
              onChange={(val) => setHeader((prev) => ({ ...prev, vehicleNo: val }))}
              drivers={savedDrivers}
              onSelectDriver={(d) =>
                setHeader((prev) => ({
                  ...prev,
                  vehicleNo: d.vehicleNo || prev.vehicleNo,
                  transporterName: d.driverName || prev.transporterName,
                  driverMobile: d.driverMobile || prev.driverMobile,
                }))
              }
              onExactMatch={(d) =>
                setHeader((prev) => ({
                  ...prev,
                  transporterName: prev.transporterName || d.driverName || '',
                  driverMobile: prev.driverMobile || d.driverMobile || '',
                }))
              }
              placeholder="Vehicle No. (e.g. CH)"
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
            />
            <input type="text" placeholder="Driver Name" value={header.transporterName} onChange={(e) => setHeader({ ...header, transporterName: e.target.value })} className="px-2.5 py-1.5 border border-slate-300 rounded" />
            <input type="text" placeholder="Driver Mobile" value={header.driverMobile} onChange={(e) => setHeader({ ...header, driverMobile: e.target.value })} className="px-2.5 py-1.5 border border-slate-300 rounded" />
            <input type="text" placeholder="E-Way Bill No." value={header.ewayBillNo} onChange={(e) => setHeader({ ...header, ewayBillNo: e.target.value })} className="px-2.5 py-1.5 border border-slate-300 rounded" />
          </div>

          {type === 'RETURN_VENDOR' && (
            <div>
              <label className="block font-bold mb-1">Issued Material Source</label>
              <select value={header.returnSourceType} onChange={(e) => setHeader({ ...header, returnSourceType: e.target.value })} className="px-3 py-1.5 border border-slate-300 rounded bg-white font-semibold">
                <option value="PURCHASE">Issued Purchased Material</option>
                <option value="RENTAL_IN">Issued Rented Material</option>
              </select>
            </div>
          )}

          {/* Add Missing Item Builder */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 space-y-2">
            <div className="text-[11px] font-bold text-emerald-900 uppercase">+ Add Forgotten Item to This Challan</div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold mb-1">Choose Item</label>
                <SearchableItemSelect
                  items={inventory}
                  value={draftItemId}
                  onChange={setDraftItemId}
                  placeholder="Search item... (e.g. 24)"
                  inputClassName="rounded py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold mb-1">Qty (PCS)</label>
                <input
                  type="number"
                  min="1"
                  value={draftQty}
                  onChange={(e) => setDraftQty(e.target.value)}
                  placeholder="Qty"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold mb-1">Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draftRate}
                  onChange={(e) => setDraftRate(e.target.value)}
                  placeholder="Rate"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddNewLine}
                  disabled={!draftItemId || Number(draftQty) <= 0}
                  className="w-full h-[32px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white rounded font-bold text-xs cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#2c4762] text-white uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2">Item Name</th>
                  <th className="px-3 py-2 w-28">Qty (PCS)</th>
                  <th className="px-3 py-2 w-28">Rate (₹)</th>
                  <th className="px-3 py-2 text-right w-16">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemRows.map((r, idx) => (
                  <tr key={r.id} className={r.isNew ? 'bg-emerald-50/40' : ''}>
                    <td className="px-3 py-2 font-semibold">
                      {r.itemName}
                      {r.isNew && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9.5px] font-bold">
                          NEW
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        min="1"
                        required
                        value={r.quantity}
                        onChange={(e) => setItemRows((prev) => prev.map((x, j) => (j === idx ? { ...x, quantity: e.target.value } : x)))}
                        className="w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={r.ratePerUnit}
                        onChange={(e) => setItemRows((prev) => prev.map((x, j) => (j === idx ? { ...x, ratePerUnit: e.target.value } : x)))}
                        className="w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <button type="button" onClick={() => handleDeleteLine(r)} className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <input type="text" placeholder="Notes (optional)" value={header.notes} onChange={(e) => setHeader({ ...header, notes: e.target.value })} className="w-full px-3 py-1.5 border border-slate-300 rounded" />

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-slate-300 rounded-lg font-bold cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="px-5 py-2 bg-[#1261d4] hover:bg-[#0e4ead] text-white rounded-lg font-bold cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
      <DuplicateChallanNoticeModal
        open={Boolean(dupMatch)}
        challanNumber={header.challanNumber.trim()}
        challanDate={header.challanDate}
        existingLabel={dupMatch?.vendorName || '—'}
        entityKind="Vendor"
        confirmLabel="I want to add this challan"
        submitting={saving}
        onCancel={() => setDupMatch(null)}
        onConfirm={performSave}
      />
    </div>
  );
}

export default function VendorChallansPanel({
  type, // 'PURCHASE' | 'RENTAL_IN' | 'RETURN_VENDOR'
  user,
  vendors = [],
  parties = [],
  inventory = [],
  settings,
  onInventoryChanged,
}) {
  const [list, setList] = useState([]);
  const [fy, setFy] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingLines, setEditingLines] = useState(null);
  const [expandedChallans, setExpandedChallans] = useState(() => new Set());
  const [collapsedYears, setCollapsedYears] = useState(() => new Set());

  const toggleYear = (fyKey) => {
    setCollapsedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fyKey)) next.delete(fyKey);
      else next.add(fyKey);
      return next;
    });
  };
  const canAdd = hasTaskPermission(user, 'VENDOR_CHALLANS_ADD');
  const canEdit = hasTaskPermission(user, 'VENDOR_CHALLANS_EDIT');
  const canDelete = hasTaskPermission(user, 'VENDOR_CHALLANS_DELETE');
  const meta = TYPE_META[type];

  const toggleChallan = (key) => {
    setExpandedChallans((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/company/vendor-challans?type=${type}`);
      setList((data || []).map((row) => (row?.itemName != null ? { ...row, itemName: String(row.itemName).toUpperCase() } : row)));
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => { loadList(); }, [loadList]);

  const allGroups = useMemo(() => {
    const map = new Map();
    for (const c of list) {
      const k = c.challanNumber || String(c.id);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(c);
    }
    return Array.from(map.values());
  }, [list]);

  const fyOptions = useMemo(
    () => getFinancialYearOptions(allGroups, (lines) => lines[0]?.challanDate),
    [allGroups]
  );

  const fyCounts = useMemo(
    () => countByFinancialYear(allGroups, (lines) => lines[0]?.challanDate),
    [allGroups]
  );

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fyGroups = allGroups.filter((lines) =>
      matchesFyAndDateRange(lines[0]?.challanDate, { fy, fromDate, toDate })
    );
    const filteredGroups = q
      ? fyGroups.filter((lines) =>
          lines.some((c) =>
            `${c.challanNumber || ''} ${c.vendorName || ''} ${c.itemName || ''} ${c.vehicleNo || ''} ${c.challanDate || ''} ${c.hsnCode || ''}`
              .toLowerCase()
              .includes(q)
          )
        )
      : fyGroups;
    return filteredGroups.sort((a, b) => {
      const fyA = getFinancialYearForDate(a[0]?.challanDate) || '0000-00';
      const fyB = getFinancialYearForDate(b[0]?.challanDate) || '0000-00';
      if (fyA !== fyB) return fyB.localeCompare(fyA);
      return compareChallanNumberDesc(a[0]?.challanNumber, b[0]?.challanNumber);
    });
  }, [allGroups, fy, fromDate, toDate, search]);

  const invMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  const handleDeleteGroup = async (challanNumber) => {
    if (!await showConfirmPopup(`Delete ${meta.label} challan ${challanNumber} and restore godown stock?`)) return;
    try {
      await apiRequest(`/api/company/vendor-challans/group?challanNumber=${encodeURIComponent(challanNumber)}&type=${type}`, { method: 'DELETE' });
      await loadList();
      await onInventoryChanged?.();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearAll = async () => {
    if (!await showConfirmPopup(`Delete ALL ${meta.label} challans and restore godown stock?`)) return;
    try {
      const res = await apiRequest(`/api/company/vendor-challans/clear?type=${type}`, { method: 'DELETE' });
      if (res?.message) alert(res.message);
      await loadList();
      await onInventoryChanged?.();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${meta.badge}`}>{meta.docTitle}</span>
          <span className="text-xs text-slate-500">{grouped.length} challan(s)</span>
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search challan, vendor, item, vehicle..."
              className="pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white w-60"
            />
          </div>
          {grouped.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const allKeys = grouped.map((lines) => lines[0].challanNumber || String(lines[0].id));
                if (expandedChallans.size === allKeys.length) setExpandedChallans(new Set());
                else setExpandedChallans(new Set(allKeys));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#0b2c59]/10 hover:bg-[#0b2c59]/20 text-[#0b2c59] text-xs font-bold cursor-pointer"
            >
              {expandedChallans.size === grouped.length ? 'Collapse All' : 'Expand All'}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canDelete && (
            <button type="button" disabled={list.length === 0} onClick={handleClearAll} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 text-xs font-bold cursor-pointer">
              <Trash2 size={13} /> Delete All
            </button>
          )}
          {canAdd && (
            <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2ea043] hover:bg-[#27893a] text-white text-xs font-bold cursor-pointer">
              <Plus size={14} /> Add {meta.label}
            </button>
          )}
        </div>
      </div>

      <FinancialYearDateBar
        compact
        fy={fy}
        fromDate={fromDate}
        toDate={toDate}
        fyOptions={fyOptions}
        counts={fyCounts}
        onSelectFy={(nextFy, from, to) => {
          setFy(nextFy);
          setFromDate(from);
          setToDate(to);
        }}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onReset={() => {
          setFy('ALL');
          setFromDate('');
          setToDate('');
        }}
      />

      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#0b2c59] text-white text-xs font-bold uppercase">
                <th className="px-2 py-2.5 w-8"></th>
                <th className="px-4 py-2.5">Challan No</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Vendor / Party</th>
                <th className="px-4 py-2.5 text-right">Total Qty / Wt</th>
                <th className="px-4 py-2.5 text-right">Est. Value</th>
                <th className="px-4 py-2.5 text-right">Kata Wt</th>
                <th className="px-4 py-2.5 text-right">Actions &amp; Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {grouped.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-400">No {meta.label} challans found for the selected year/date range.</td></tr>
              ) : (
                grouped.map((lines, idx) => {
                  const f = lines[0];
                  const rowKey = f.challanNumber || String(f.id);
                  const isOpen = expandedChallans.has(rowKey);
                  const rowFy = getFinancialYearForDate(f.challanDate) || 'UNDATED';
                  const prevFy = idx > 0 ? (getFinancialYearForDate(grouped[idx - 1][0]?.challanDate) || 'UNDATED') : null;
                  const showFyHeader = rowFy !== prevFy;
                  const isYearCollapsed = collapsedYears.has(rowFy);
                  const fyInfo = rowFy === 'UNDATED' ? { label: 'Undated', displayRange: 'No Date Recorded' } : getFinancialYearRange(rowFy);
                  const fyGroupCount = grouped.filter((g) => (getFinancialYearForDate(g[0]?.challanDate) || 'UNDATED') === rowFy).length;
                  const totQty = lines.reduce((s, x) => s + Number(x.quantity || 0), 0);
                  const totWt = Math.round(
                    lines.reduce((s, x) => s + Number(x.quantity || 0) * Number(invMap.get(x.inventoryItemId)?.unitWeightKg || 0), 0) * 100
                  ) / 100;
                  const estVal = lines.find((x) => x.estimateValue != null && Number(x.estimateValue) > 0)?.estimateValue;
                  const estWt = lines.find((x) => x.estimateWeight != null && Number(x.estimateWeight) > 0)?.estimateWeight;
                  const { stdLines, ctx: exportCtx } = buildVendorChallanExport(lines, type, vendors, settings, user, invMap);
                  return (
                    <React.Fragment key={rowKey}>
                      {showFyHeader && (
                        <tr
                          onClick={() => toggleYear(rowFy)}
                          className="bg-blue-50 hover:bg-blue-100/80 border-y border-blue-200 cursor-pointer transition-colors"
                        >
                          <td colSpan={8} className="px-3 py-2 text-[11px] font-extrabold text-[#0b2c59] uppercase tracking-wide">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={isYearCollapsed ? `Expand ${fyInfo.label}` : `Collapse ${fyInfo.label}`}
                                  className="p-0.5 rounded hover:bg-blue-200/70 text-[#0b2c59] cursor-pointer"
                                >
                                  {isYearCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                </button>
                                <span className="px-2 py-0.5 rounded bg-[#0b2c59] text-white text-[10px]">{fyInfo.label}</span>
                                <span>{fyInfo.displayRange}</span>
                                <span className="font-semibold normal-case text-blue-700">({fyGroupCount} {fyGroupCount === 1 ? 'challan' : 'challans'})</span>
                              </span>
                              <span className="text-[10px] font-semibold normal-case text-blue-600">
                                {isYearCollapsed ? 'Click to expand' : 'Click to collapse'}
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                      {!isYearCollapsed && (
                      <>
                      <tr
                        onClick={() => toggleChallan(rowKey)}
                        className="bg-slate-50/70 hover:bg-blue-50/60 cursor-pointer transition-colors"
                      >
                        <td className="px-2 py-2.5 text-[#0d2c54] align-middle">
                          <button
                            type="button"
                            aria-label={isOpen ? 'Collapse items' : 'Expand items'}
                            className="p-0.5 rounded hover:bg-slate-200/70 cursor-pointer"
                          >
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#0d2c54] align-top">
                          {f.challanNumber}
                          <div className="text-[10px] font-sans font-semibold text-slate-500 mt-0.5">
                            {lines.length} {lines.length === 1 ? 'item' : 'items'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs whitespace-nowrap align-top">
                          <div>{f.challanDate}</div>
                          {getFyLabelForDate(f.challanDate) && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-[#0b2c59] text-[9.5px] font-bold">
                              {getFyLabelForDate(f.challanDate)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 align-top">
                          <div className="font-bold text-[#0d2c54]">{f.vendorName}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right align-top whitespace-nowrap">
                          <div className="font-bold text-[#0d2c54]">{totQty} PCS</div>
                          <div className="text-[11px] text-slate-500">{totWt > 0 ? `${totWt.toLocaleString('en-IN')} KG` : '—'}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs align-top whitespace-nowrap">{estVal ? `₹${Number(estVal).toLocaleString('en-IN')}` : '—'}</td>
                        <td className="px-4 py-2.5 text-right text-xs align-top whitespace-nowrap">{estWt ? `${estWt} KG` : '—'}</td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap align-top" onClick={(e) => e.stopPropagation()}>
                          {canEdit && (
                            <button type="button" onClick={() => setEditingLines(lines)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[#0d2c54] border border-slate-300 text-xs font-bold cursor-pointer"><Edit2 size={12} /> Edit</button>
                          )}
                          <button type="button" onClick={() => exportChallanExcel(stdLines, exportCtx)} className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer">Excel</button>
                          <button type="button" onClick={() => exportChallanPdf(stdLines, exportCtx)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#0d2c54] border border-blue-200 text-xs font-bold cursor-pointer"><Printer size={12} /> PDF</button>
                          {canDelete && (
                            <button type="button" onClick={() => handleDeleteGroup(f.challanNumber)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"><Trash2 size={12} /> Delete</button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-white">
                          <td colSpan={8} className="px-4 pb-2.5 pt-1">
                            <div className="ml-6 pl-3 border-l-2 border-[#0b2c59]/30 overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-100">
                                    <th className="py-1 pr-2 text-left w-8">#</th>
                                    <th className="py-1 pr-2 text-left">Item Name</th>
                                    <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                    <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                    <th className="py-1 px-2 text-right">Total Wt (KG)</th>
                                    <th className="py-1 pl-2 text-right">Rate (₹)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {lines.map((ln, idx) => {
                                    const wtPerPc = Number(invMap.get(ln.inventoryItemId)?.unitWeightKg || 0);
                                    const lineWt = Math.round(Number(ln.quantity || 0) * wtPerPc * 100) / 100;
                                    return (
                                      <tr key={ln.id}>
                                        <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                        <td className="py-1 pr-2 font-semibold text-slate-800">{ln.itemName}</td>
                                        <td className="py-1 px-2 text-right font-bold text-[#0d2c54]">{ln.quantity}</td>
                                        <td className="py-1 px-2 text-right text-slate-600">{wtPerPc > 0 ? wtPerPc.toFixed(2) : '—'}</td>
                                        <td className="py-1 px-2 text-right text-slate-700">{lineWt > 0 ? lineWt.toLocaleString('en-IN') : '—'}</td>
                                        <td className="py-1 pl-2 text-right text-slate-600">{Number(ln.ratePerUnit || 0) > 0 ? `₹${Number(ln.ratePerUnit).toFixed(2)}` : '—'}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                      </>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && (
        <VendorChallanModal
          type={type}
          vendors={vendors}
          parties={parties}
          inventory={inventory}
          settings={settings}
          user={user}
          existingChallans={list}
          onClose={() => setShowAdd(false)}
          onSaved={async () => {
            await loadList();
            await onInventoryChanged?.();
          }}
        />
      )}

      {editingLines && (
        <EditVendorChallanModal
          lines={editingLines}
          type={type}
          vendors={vendors}
          parties={parties}
          inventory={inventory}
          existingChallans={list}
          settings={settings}
          user={user}
          onClose={() => setEditingLines(null)}
          onSaved={async () => {
            await loadList();
            await onInventoryChanged?.();
          }}
        />
      )}
    </div>
  );
}
