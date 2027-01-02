import React, { useEffect, useMemo, useState } from 'react';
import { Check, Edit3, RefreshCw, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { formatLookupAddress } from '../../utils/gstinHelper';
import GstinLookupInput from './GstinLookupInput';
import DuplicateChallanNoticeModal, { isDuplicateChallanEntry } from './DuplicateChallanNoticeModal';
import SearchableItemSelect from './SearchableItemSelect';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { useDriverDirectory } from '../../utils/driverDirectory';
import { getFinancialYearForDate, getFinancialYearRange } from '../../utils/financialYear';
import { showTopToast } from './TopToast';

function nowDateTimeLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function monthStartDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function ActionDialogShell({ title, maxWidth = 'max-w-[950px]', onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className={`bg-white rounded-[4px] shadow-2xl ${maxWidth} w-full max-h-[92vh] flex flex-col overflow-hidden`}>
        <div className="bg-[#314d67] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h3 className="text-[19px] font-medium tracking-wide">{title}</h3>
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

function normalizePartyKey(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function SiteSelectRow({
  label = 'Select Party',
  value,
  onChange,
  sites,
  onRefresh,
  onAddNewSite,
  showRefresh = true,
}) {
  // Group sites by normalized party name so each party appears ONCE (no WINNTUS (1), WINNTUS (2) duplicates!)
  const partyGroups = useMemo(() => {
    const map = new Map();
    for (const s of sites || []) {
      const displayName = String(s.partyName || s.siteName || 'Unnamed Party').trim();
      const key = normalizePartyKey(displayName);
      if (!map.has(key)) {
        map.set(key, { key, partyName: displayName, sites: [] });
      }
      map.get(key).sites.push(s);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.partyName.localeCompare(b.partyName, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [sites]);

  const selectedSite = useMemo(
    () => (sites || []).find((s) => String(s.id) === String(value)) || null,
    [sites, value]
  );

  const selectedPartyKey = selectedSite
    ? normalizePartyKey(selectedSite.partyName || selectedSite.siteName || 'Unnamed Party')
    : '';

  const activeGroup = useMemo(
    () => partyGroups.find((g) => g.key === selectedPartyKey) || null,
    [partyGroups, selectedPartyKey]
  );

  const handlePartyChange = (e) => {
    const val = e.target.value;
    if (val === '__ADD_SITE__') {
      onAddNewSite?.();
      return;
    }
    if (!val) {
      onChange('');
      return;
    }
    const group = partyGroups.find((g) => g.key === val);
    if (!group || group.sites.length === 0) return;
    // Prefer an active (CURRENT) site automatically so one click selects the party cleanly
    const preferred = group.sites.find((s) => s.status === 'CURRENT') || group.sites[0];
    onChange(String(preferred.id));
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-2">
        <div className="flex-1">
          <label className="block text-xs font-bold text-[#223354] mb-1">
            {label === 'Select a Site' ? 'Select Party *' : label}
          </label>
          <select
            required
            value={selectedPartyKey}
            onChange={handlePartyChange}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#314d67]"
          >
            <option value="">{label === 'Select a Site' ? 'Choose Party...' : label}</option>
            <option value="__ADD_SITE__">+ Add New Party / Site</option>
            {partyGroups.map((g) => (
              <option key={g.key} value={g.key}>
                {g.partyName.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        {/* Only show Site / Delivery Address picker when the selected party has 2+ sites */}
        {activeGroup && activeGroup.sites.length > 1 && (
          <div className="flex-1">
            <label className="block text-xs font-bold text-[#0b2c59] mb-1">
              Delivery Site / Address ({activeGroup.sites.length})
            </label>
            <select
              required
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="w-full px-3 py-2.5 border border-blue-300 rounded-[4px] text-sm bg-blue-50/40 focus:outline-none focus:border-[#1261d4]"
            >
              {activeGroup.sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.siteName}{s.addressLine2 ? `, ${s.addressLine2}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {showRefresh && (
          <button
            type="button"
            title="Refresh Parties, Sites & Inventory"
            onClick={onRefresh}
            className="w-10 h-10 rounded-[4px] bg-[#008000] hover:bg-[#006400] text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <RefreshCw size={18} />
          </button>
        )}
      </div>
      {selectedSite && (
        <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <span>
            <strong className="text-[#0b2c59]">Site:</strong> {selectedSite.siteName}
            {selectedSite.addressLine2 ? `, ${selectedSite.addressLine2}` : ''}
          </span>
          {selectedSite.phone && (
            <span><strong className="text-[#0b2c59]">Ph:</strong> {selectedSite.phone}</span>
          )}
          {selectedSite.gstin && selectedSite.gstin !== 'Non-GST' && (
            <span className="font-mono"><strong className="text-[#0b2c59] font-sans">GST:</strong> {selectedSite.gstin}</span>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MULTI-ITEM CHALLAN MODAL:
 * - challan-issue    -> DELIVERY CHALLAN
 * - challan-receive  -> RECEIVING CHALLAN
 * - challan-excess   -> Excess Quantity
 * - challan-lost     -> LOST OR DAMAGE
 * - site-transfer    -> SITE TRANSFER
 * ==========================================================================*/
function suggestNextChallanNo(modalType, challans, settings) {
  let prefix = 'IH-';
  if (modalType === 'challan-receive' || modalType === 'challan-excess') {
    const raw = (settings?.receivingPrefix || '').trim();
    prefix = !raw || raw.toUpperCase() === 'RC' ? 'RH-' : raw;
  } else if (modalType === 'challan-lost') {
    prefix = 'LC-';
  } else if (modalType === 'site-transfer') {
    prefix = 'TR-';
  } else {
    const raw = (settings?.challanPrefix || '').trim();
    prefix = !raw || raw.toUpperCase() === 'DC' ? 'IH-' : raw;
  }
  const existing = new Set((challans || []).map((c) => String(c.challanNumber || '').trim()).filter(Boolean));
  let seq = 1;
  while (seq < 100000) {
    const cand = `${prefix}${String(seq).padStart(3, '0')}`;
    if (!existing.has(cand)) return cand;
    seq += 1;
  }
  return `${prefix}001`;
}

function MultiChallanModal({
  modalType,
  sites,
  inventory,
  challans,
  settings,
  preselectedSiteId,
  onClose,
  onRefreshData,
  onQuickAddSite,
  onQuickAddItem,
  onSubmit,
}) {
  const isTransfer = modalType === 'site-transfer';
  const isReceive = modalType === 'challan-receive';
  const isExcess = modalType === 'challan-excess';
  const isLost = modalType === 'challan-lost';
  const isIssue = modalType === 'challan-issue';

  const config = {
    'challan-issue': {
      title: 'DELIVERY CHALLAN',
      type: 'ISSUE',
      moneyLabel: 'Advance Payment',
      defaultTime: 'Morning',
      timeOptions: ['Morning', 'Evening (The day is not counted)'],
    },
    'challan-receive': {
      title: 'RECEIVING CHALLAN',
      type: 'RECEIVE',
      moneyLabel: 'Enter deposit',
      defaultTime: 'Evening',
      timeOptions: ['Morning (The day is not counted)', 'Evening'],
    },
    'challan-excess': {
      title: 'Excess Quantity',
      type: 'RECEIVE_EXCESS',
      moneyLabel: 'Advance Payment',
      defaultTime: 'Morning',
      timeOptions: ['Morning', 'Evening (The day is not counted)'],
    },
    'challan-lost': {
      title: 'LOST OR DAMAGE',
      type: 'LOST',
      moneyLabel: 'Enter deposit',
      defaultTime: 'Evening',
      timeOptions: ['Morning (The day is not counted)', 'Evening'],
    },
    'site-transfer': {
      title: 'SITE TRANSFER',
      type: 'TRANSFER',
      moneyLabel: 'Advance Payment',
      defaultTime: 'Morning',
      timeOptions: ['Morning', 'Evening (The day is not counted)'],
    },
  }[modalType];

  const [siteId, setSiteId] = useState(preselectedSiteId ? String(preselectedSiteId) : '');
  const [toSiteId, setToSiteId] = useState('');
  const [challanNumber, setChallanNumber] = useState(() =>
    isTransfer ? '' : suggestNextChallanNo(modalType, challans, settings)
  );
  const [challanDate, setChallanDate] = useState(() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [pendingDupRows, setPendingDupRows] = useState(null);
  const [draftItemId, setDraftItemId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [draftExtra, setDraftExtra] = useState(''); // Rate, Excess Quantity, or Total Cost
  const [rows, setRows] = useState([]);
  const [pendingByItem, setPendingByItem] = useState({});

  const [advanceOrDeposit, setAdvanceOrDeposit] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [ewayBillNo, setEwayBillNo] = useState('');
  const [hsnCode, setHsnCode] = useState('730890');
  const [editingRowUid, setEditingRowUid] = useState(null);
  const [editRowQty, setEditRowQty] = useState('');
  const [editRowExtra, setEditRowExtra] = useState('');
  const [cartage, setCartage] = useState('');
  const [estimateValue, setEstimateValue] = useState('');
  const [estimateWeight, setEstimateWeight] = useState('');
  const [placeOfSupplyName, setPlaceOfSupplyName] = useState('');
  const [placeOfSupplyAddress, setPlaceOfSupplyAddress] = useState('');
  const [placeOfSupplyStateCode, setPlaceOfSupplyStateCode] = useState('');
  const [placeOfSupplyGstin, setPlaceOfSupplyGstin] = useState('');
  const [timeSlot, setTimeSlot] = useState(config.defaultTime);
  const [submitting, setSubmitting] = useState(false);
  const [dupMatch, setDupMatch] = useState(null);
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory([challans]);

  const checkDuplicate = () => {
    if (isTransfer || submitting) return null;
    return isDuplicateChallanEntry(challans, challanNumber, challanDate, { matchType: config.type });
  };

  // Auto-fill Place of Supply from selected site (still freely editable separately from Party Bill To)
  useEffect(() => {
    const s = sites.find((x) => String(x.id) === String(siteId));
    if (!s || isTransfer) return;
    setPlaceOfSupplyName(s.partyName || '');
    setPlaceOfSupplyAddress([s.siteName, s.addressLine2, s.address].filter(Boolean).join(', '));
    setPlaceOfSupplyGstin(s.gstin && s.gstin !== 'Non-GST' ? s.gstin : '');
    const g = String(s.gstin || '').trim();
    if (/^\d{2}/.test(g) && g.slice(0, 2) >= '01' && g.slice(0, 2) <= '38') {
      setPlaceOfSupplyStateCode(g.slice(0, 2));
    }
  }, [siteId, sites, isTransfer]);

  // Fetch site pending items for receive / lost / transfer context
  useEffect(() => {
    let cancelled = false;
    async function loadPending() {
      if (!siteId || isIssue || isExcess) {
        setPendingByItem({});
        return;
      }
      try {
        const list = await apiRequest(`/api/company/sites/${siteId}/pending-items`);
        if (!cancelled) {
          const map = {};
          for (const entry of list || []) {
            map[String(entry.inventoryItemId)] = entry;
          }
          setPendingByItem(map);
        }
      } catch {
        if (!cancelled) setPendingByItem({});
      }
    }
    loadPending();
    return () => {
      cancelled = true;
    };
  }, [siteId, isIssue, isExcess]);

  const handleSelectItemChange = (val) => {
    if (val === '__ADD_ITEM__') {
      onQuickAddItem?.();
      return;
    }
    setDraftItemId(val);
    const inv = inventory.find((i) => String(i.id) === val);
    if ((isIssue || isTransfer) && inv && !draftExtra) {
      setDraftExtra(String(inv.dailyRate || ''));
    }
  };

  const canAddLine = Boolean(draftItemId && Number(draftQty) > 0);

  const handleAddLine = () => {
    if (!canAddLine) return;
    const inv = inventory.find((i) => String(i.id) === draftItemId);
    if (!inv) return;
    setRows((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        inventoryItemId: inv.id,
        itemName: inv.itemName,
        quantity: Number(draftQty),
        excessQuantity: isReceive ? Number(draftExtra || 0) : 0,
        ratePerDay: isIssue || isTransfer ? Number(draftExtra || inv.dailyRate || 0) : Number(inv.dailyRate || 0),
        totalCost: isLost ? Number(draftExtra || 0) : 0,
      },
    ]);
    setDraftItemId('');
    setDraftQty('');
    setDraftExtra('');
  };

  const handleReceiveAll = async () => {
    if (!siteId) return;
    try {
      const list = await apiRequest(`/api/company/sites/${siteId}/pending-items`);
      if (!list || list.length === 0) return;
      setRows(
        list.map((p) => ({
          uid: `all-${p.inventoryItemId}`,
          inventoryItemId: p.inventoryItemId,
          itemName: p.itemName,
          quantity: p.pendingQty,
          excessQuantity: 0,
          ratePerDay: Number(p.dailyRate || 0),
          totalCost: 0,
        }))
      );
    } catch {
      // ignore if empty
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!siteId) {
      showTopToast('warning', isTransfer ? 'Please select From party.' : 'Please select a Party.');
      return;
    }
    if (isTransfer && !toSiteId) {
      showTopToast('warning', 'Please select To party.');
      return;
    }

    // If user entered a draft line without clicking + Add, include it cleanly
    let finalRows = [...rows];
    if (finalRows.length === 0 && canAddLine) {
      const inv = inventory.find((i) => String(i.id) === draftItemId);
      if (inv) {
        finalRows = [
          {
            inventoryItemId: inv.id,
            itemName: inv.itemName,
            quantity: Number(draftQty),
            excessQuantity: isReceive ? Number(draftExtra || 0) : 0,
            ratePerDay: isIssue || isTransfer ? Number(draftExtra || inv.dailyRate || 0) : Number(inv.dailyRate || 0),
            totalCost: isLost ? Number(draftExtra || 0) : 0,
          },
        ];
      }
    }

    if (finalRows.length === 0) {
      showTopToast('warning', 'Please add at least one item.');
      return;
    }

    const match = checkDuplicate();
    if (match) {
      setDupMatch(match);
      setPendingDupRows(finalRows);
      return;
    }

    await performSubmit(finalRows);
  };

  const performSubmit = async (finalRows) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      let ok = true;
      if (isTransfer) {
        ok = await onSubmit('/api/company/site-transfer/batch', 'POST', {
          fromSiteId: Number(siteId),
          toSiteId: Number(toSiteId),
          items: finalRows.map((r) => ({
            inventoryItemId: r.inventoryItemId,
            quantity: r.quantity,
            excessQuantity: 0,
            ratePerDay: r.ratePerDay,
            totalCost: 0,
          })),
          advanceOrDeposit: advanceOrDeposit ? Number(advanceOrDeposit) : 0,
          vehicleNo,
          transporterName,
          timeSlot,
        });
      } else {
        ok = await onSubmit('/api/company/challans/batch', 'POST', {
          siteId: Number(siteId),
          type: config.type,
          challanNumber: challanNumber.trim() || undefined,
          challanDate: challanDate || undefined,
          items: finalRows.map((r) => ({
            inventoryItemId: r.inventoryItemId,
            quantity: r.quantity,
            excessQuantity: r.excessQuantity,
            ratePerDay: r.ratePerDay,
            totalCost: r.totalCost,
          })),
          advanceOrDeposit: advanceOrDeposit ? Number(advanceOrDeposit) : 0,
          vehicleNo,
          transporterName,
          driverMobile,
          ewayBillNo,
          hsnCode: hsnCode || '730890',
          transportCharge: cartage ? Number(cartage) : 0,
          estimateValue: estimateValue !== '' ? Number(estimateValue) : null,
          estimateWeight: estimateWeight !== '' ? Number(estimateWeight) : null,
          placeOfSupplyName: placeOfSupplyName.trim(),
          placeOfSupplyAddress: placeOfSupplyAddress.trim(),
          placeOfSupplyStateCode: placeOfSupplyStateCode.trim(),
          placeOfSupplyGstin: placeOfSupplyGstin.trim(),
          timeSlot,
        });
      }
      if (ok === false) {
        return;
      }
      if (vehicleNo && vehicleNo.trim()) {
        saveDriver({ vehicleNo, driverName: transporterName, driverMobile });
      }
      setPendingDupRows(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    <ActionDialogShell
      title={config.title}
      maxWidth="max-w-[950px]"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="multi-challan-form"
          disabled={submitting}
          className="bg-[#1261d4] hover:bg-[#0e4ead] text-white font-bold text-xs uppercase tracking-wide px-6 py-2.5 rounded-[4px] cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'SAVING...' : 'SAVE CHALLAN'}
        </button>
      }
    >
      <form id="multi-challan-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Site Selector Row */}
        {isTransfer ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SiteSelectRow
              label="From site"
              value={siteId}
              onChange={setSiteId}
              sites={sites}
              onRefresh={onRefreshData}
              onAddNewSite={onQuickAddSite}
            />
            <SiteSelectRow
              label="To site"
              value={toSiteId}
              onChange={setToSiteId}
              sites={sites}
              onRefresh={onRefreshData}
              onAddNewSite={onQuickAddSite}
            />
          </div>
        ) : (
          <SiteSelectRow
            label="Select a Site"
            value={siteId}
            onChange={setSiteId}
            sites={sites}
            onRefresh={onRefreshData}
            onAddNewSite={onQuickAddSite}
            showRefresh={!isExcess}
          />
        )}

        {/* Prominent Manual Challan No. / Date / HSN / Cartage / Estimate Value / Kata Parchi Weight Strip */}
        {!isTransfer && (
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-slate-50 border border-slate-200 rounded-[6px] p-3">
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                Challan No. ({isReceive || isExcess ? 'RH-001' : isLost ? 'LC-001' : 'IH-001'})
              </label>
              <input
                type="text"
                placeholder={isReceive || isExcess ? 'RH-001' : isLost ? 'LC-001' : 'IH-001'}
                value={challanNumber}
                onChange={(e) => setChallanNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-mono font-bold text-[#0d2c54] bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                Challan Date
                {getFinancialYearForDate(challanDate) && (
                  <span
                    title={getFinancialYearRange(getFinancialYearForDate(challanDate)).displayRange}
                    className="ml-1.5 px-1.5 py-0.2 rounded bg-blue-100 text-[#0b2c59] text-[9.5px] font-extrabold"
                  >
                    FY {getFinancialYearForDate(challanDate)}
                  </span>
                )}
              </label>
              <input
                type="date"
                value={challanDate}
                onChange={(e) => setChallanDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">HSN Code</label>
              <input
                type="text"
                placeholder="730890"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">Cartage (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Freight / cartage"
                value={cartage}
                onChange={(e) => setCartage(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">
                Estimate Value (₹)
                {(isIssue || isReceive) && <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={(isIssue || isReceive) ? 'Auto from Kata Wt × 82.6' : 'Manual value'}
                value={estimateValue}
                onChange={(e) => setEstimateValue(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0d2c54] mb-1">Kata Parchi Wt (KG)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Kata parchi weight"
                value={estimateWeight}
                onChange={(e) => {
                  const val = e.target.value;
                  setEstimateWeight(val);
                  if (isIssue || isReceive) {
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
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm font-semibold bg-white focus:outline-none focus:border-[#1261d4]"
              />
            </div>

            <div className="sm:col-span-3 lg:col-span-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-200">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">Place of Supply — Name</label>
                <input
                  type="text"
                  placeholder="Consignee / Site party name"
                  value={placeOfSupplyName}
                  onChange={(e) => setPlaceOfSupplyName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white focus:outline-none focus:border-[#1261d4]"
                />
              </div>
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">Place of Supply — Address (if different from Party Bill To)</label>
                <input
                  type="text"
                  placeholder="Delivery site address"
                  value={placeOfSupplyAddress}
                  onChange={(e) => setPlaceOfSupplyAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white focus:outline-none focus:border-[#1261d4]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">POS State Code</label>
                <input
                  type="text"
                  placeholder="03 / 04"
                  value={placeOfSupplyStateCode}
                  onChange={(e) => setPlaceOfSupplyStateCode(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white focus:outline-none focus:border-[#1261d4]"
                />
              </div>
              <div className="sm:col-span-12">
                <label className="block text-[11px] font-bold text-[#0d2c54] mb-1">POS GSTIN (auto-fills Name, Address &amp; State Code + checks GSTIN)</label>
                <GstinLookupInput
                  compact
                  value={placeOfSupplyGstin}
                  placeholder="Optional 15-char GSTIN"
                  buttonLabel="Fetch GST"
                  onChange={(clean, decoded) => {
                    setPlaceOfSupplyGstin(clean);
                    if (decoded.stateCode) setPlaceOfSupplyStateCode(decoded.stateCode);
                  }}
                  onResolved={(res) => {
                    if (res.gstin) setPlaceOfSupplyGstin(res.gstin);
                    if (res.name) setPlaceOfSupplyName(res.name);
                    const fullAddr = formatLookupAddress(res);
                    if (fullAddr) setPlaceOfSupplyAddress(fullAddr);
                    if (res.stateCode) setPlaceOfSupplyStateCode(res.stateCode);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Receiving Challan helper link */}
        {isReceive && (
          <div className="text-xs text-[#223354]">
            Select Items or{' '}
            <button
              type="button"
              onClick={handleReceiveAll}
              className="text-[#1976d2] hover:underline font-semibold cursor-pointer"
            >
              receive all
            </button>
          </div>
        )}

        {/* Inline Item Entry Row */}
        <div className={`grid grid-cols-1 ${isExcess ? 'md:grid-cols-12' : 'md:grid-cols-12'} gap-3 items-end`}>
          <div className={isExcess ? 'md:col-span-6' : 'md:col-span-4'}>
            <label className="block text-xs font-semibold mb-1">Select Item *</label>
            <SearchableItemSelect
              items={inventory}
              value={draftItemId}
              onChange={(val) => handleSelectItemChange(val)}
              placeholder="Choose item... (type e.g. 24)"
              showAddNew
              onAddNew={() => handleSelectItemChange('__ADD_ITEM__')}
              getExtraMeta={(i) => {
                const pending = pendingByItem[String(i.id)]?.pendingQty;
                return pending !== undefined ? ` | Site Pending: ${pending}` : '';
              }}
            />
          </div>

          <div className={isExcess ? 'md:col-span-4' : 'md:col-span-3'}>
            <label className="block text-xs font-semibold mb-1">
              {isExcess ? 'Excess Quantity *' : 'Quantity *'}
            </label>
            <input
              type="number"
              min={1}
              placeholder={isExcess ? 'Excess Quantity *' : 'Quantity *'}
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canAddLine) {
                  e.preventDefault();
                  handleAddLine();
                }
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm focus:outline-none focus:border-[#314d67]"
            />
          </div>

          {!isExcess && (
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">
                {isReceive ? 'Excess Quantity' : isLost ? 'Total Cost' : 'Rate'}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder={isReceive ? 'Excess Quantity' : isLost ? 'Total Cost' : 'Rate'}
                value={draftExtra}
                onChange={(e) => setDraftExtra(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canAddLine) {
                    e.preventDefault();
                    handleAddLine();
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
          )}

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleAddLine}
              disabled={!canAddLine}
              className={`w-full h-[38px] rounded-[4px] font-bold text-sm text-white transition ${
                canAddLine
                  ? 'bg-[#37a239] hover:bg-[#2e8b30] cursor-pointer'
                  : 'bg-[#6fbf73]/75 cursor-not-allowed'
              }`}
            >
              + Add
            </button>
          </div>
        </div>

        {/* Scrollable Items Container */}
        <div className="min-h-[160px] max-h-[240px] overflow-y-auto border border-slate-200 rounded-[4px] bg-white">
          {rows.length > 0 && (
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#f9f9f9] text-[#1565c0] text-xs font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">{isExcess ? 'Excess Qty' : 'Qty'}</th>
                  {!isExcess && (
                    <th className="px-3 py-2">
                      {isReceive ? 'Excess Qty' : isLost ? 'Total Cost (₹)' : 'Rate / Day (₹)'}
                    </th>
                  )}
                  <th className="px-3 py-2 text-right">Edit / Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => {
                  const isEditingThis = editingRowUid === r.uid;
                  const saveInlineEdit = () => {
                    const nextQty = Number(editRowQty);
                    if (!Number.isFinite(nextQty) || nextQty <= 0) {
                      showTopToast('warning', 'Enter a valid positive quantity.');
                      return;
                    }
                    const nextExtra = editRowExtra !== '' ? Math.max(0, Number(editRowExtra) || 0) : 0;
                    setRows((prev) =>
                      prev.map((item) =>
                        item.uid === r.uid
                          ? {
                              ...item,
                              quantity: nextQty,
                              excessQuantity: isReceive ? nextExtra : item.excessQuantity,
                              ratePerDay: isIssue || isTransfer ? nextExtra : item.ratePerDay,
                              totalCost: isLost ? nextExtra : item.totalCost,
                            }
                          : item
                      )
                    );
                    setEditingRowUid(null);
                  };
                  return (
                    <tr key={r.uid} className={isEditingThis ? 'bg-blue-50/60' : ''}>
                      <td className="px-3 py-2 text-xs text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold">{r.itemName}</td>
                      <td className="px-3 py-2">
                        {isEditingThis ? (
                          <input
                            type="number"
                            min={1}
                            autoFocus
                            value={editRowQty}
                            onChange={(e) => setEditRowQty(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveInlineEdit();
                              } else if (e.key === 'Escape') {
                                setEditingRowUid(null);
                              }
                            }}
                            className="w-24 px-2 py-1 border border-[#1261d4] rounded text-sm font-bold bg-white focus:outline-none"
                          />
                        ) : (
                          <span className="font-semibold">{r.quantity}</span>
                        )}
                      </td>
                      {!isExcess && (
                        <td className="px-3 py-2">
                          {isEditingThis ? (
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={editRowExtra}
                              onChange={(e) => setEditRowExtra(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveInlineEdit();
                                } else if (e.key === 'Escape') {
                                  setEditingRowUid(null);
                                }
                              }}
                              className="w-24 px-2 py-1 border border-[#1261d4] rounded text-sm bg-white focus:outline-none"
                            />
                          ) : isReceive ? (
                            r.excessQuantity
                          ) : isLost ? (
                            `₹${r.totalCost}`
                          ) : (
                            `₹${r.ratePerDay}`
                          )}
                        </td>
                      )}
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {isEditingThis ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Save Qty"
                              onClick={saveInlineEdit}
                              className="p-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              title="Cancel Edit"
                              onClick={() => setEditingRowUid(null)}
                              className="p-1.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Edit Qty"
                              onClick={() => {
                                setEditingRowUid(r.uid);
                                setEditRowQty(String(r.quantity));
                                setEditRowExtra(
                                  String(isReceive ? r.excessQuantity ?? 0 : isLost ? r.totalCost ?? 0 : r.ratePerDay ?? 0)
                                );
                              }}
                              className="p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                            >
                              <Edit3 size={13} />
                              Edit
                            </button>
                            <button
                              type="button"
                              title="Remove Item"
                              onClick={() => {
                                if (editingRowUid === r.uid) setEditingRowUid(null);
                                setRows((prev) => prev.filter((item) => item.uid !== r.uid));
                              }}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Bottom 4 Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <div>
            <label className="block text-xs font-semibold mb-1">{config.moneyLabel}</label>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder={config.moneyLabel}
              value={advanceOrDeposit}
              onChange={(e) => setAdvanceOrDeposit(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Vehicle No</label>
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
              placeholder="Vehicle No (type e.g. CH)"
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Driver / Transporter Name</label>
            <input
              type="text"
              placeholder="e.g. Rajkumar / Sukhwinder"
              value={transporterName}
              onChange={(e) => setTransporterName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Driver Mobile No.</label>
            <input
              type="tel"
              placeholder="e.g. 9914676930"
              value={driverMobile}
              onChange={(e) => setDriverMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          {(isIssue || isReceive) && (
            <div>
              <label className="block text-xs font-semibold mb-1">E-Way Bill No.</label>
              <input
                type="text"
                placeholder="e.g. 392407925731"
                value={ewayBillNo}
                onChange={(e) => setEwayBillNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Select Time</label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {config.timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </ActionDialogShell>
    <DuplicateChallanNoticeModal
      open={Boolean(pendingDupRows && dupMatch)}
      challanNumber={challanNumber.trim()}
      challanDate={challanDate}
      existingLabel={dupMatch?.partyName || dupMatch?.siteName || '—'}
      entityKind="Party"
      confirmLabel="I want to add this challan"
      submitting={submitting}
      onCancel={() => { setPendingDupRows(null); setDupMatch(null); }}
      onConfirm={() => performSubmit(pendingDupRows || [])}
    />
    </>
  );
}

/* ============================================================================
 * RECEIVE PAYMENT MODAL (F8) — Narrow 600px Modal with Receive + TDS
 * ==========================================================================*/
function ReceivePaymentModal({
  sites,
  invoices,
  preselectedSiteId,
  onClose,
  onRefreshData,
  onQuickAddSite,
  onSubmit,
}) {
  const [siteId, setSiteId] = useState(preselectedSiteId ? String(preselectedSiteId) : '');
  const [paymentType, setPaymentType] = useState('Received');
  const [tdsSection, setTdsSection] = useState('');
  const [amountInclTds, setAmountInclTds] = useState('');
  const [tds, setTds] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [invoiceId, setInvoiceId] = useState('');
  const [selectDate, setSelectDate] = useState(nowDateTimeLocal);
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const isTds = paymentType === 'Receive + TDS';
  const computedTdsNet = useMemo(() => {
    const gross = parseFloat(amountInclTds);
    const tdsVal = parseFloat(tds);
    if (!Number.isFinite(gross)) return 0;
    const deduct = Number.isFinite(tdsVal) ? tdsVal : 0;
    return Math.max(0, Number((gross - deduct).toFixed(2)));
  }, [amountInclTds, tds]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!siteId) {
      showTopToast('warning', 'Please select a Party.');
      return;
    }
    const finalAmount = isTds ? computedTdsNet : Number(amount || 0);
    const finalTds = isTds ? Number(tds || 0) : 0;
    if (finalAmount + finalTds <= 0) {
      showTopToast('warning', 'Please enter a positive payment amount.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit('/api/company/payments', 'POST', {
        siteId: Number(siteId),
        invoiceId: invoiceId ? Number(invoiceId) : null,
        paymentType,
        tdsSection: isTds ? tdsSection : '',
        amount: finalAmount,
        tdsAmount: finalTds,
        paymentMode,
        referenceNo,
        notes: note,
        paymentDate: selectDate ? selectDate.slice(0, 10) : todayDate(),
      });
    } finally {
      setSaving(false);
    }
  };

  const unpaidSiteInvoices = (invoices || []).filter(
    (inv) => (!siteId || String(inv.siteId) === String(siteId)) && inv.status !== 'PAID'
  );

  return (
    <ActionDialogShell
      title="Receive Payment"
      maxWidth="max-w-[600px]"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="receive-payment-form"
          disabled={saving}
          className="bg-[#1261d4] hover:bg-[#0e4ead] text-white font-bold text-xs uppercase tracking-wide px-6 py-2.5 rounded-[4px] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'SAVING...' : 'SAVE PAYMENT'}
        </button>
      }
    >
      <form id="receive-payment-form" onSubmit={handleSubmit} className="space-y-4">
        <SiteSelectRow
          label="Select a Site"
          value={siteId}
          onChange={setSiteId}
          sites={sites}
          onRefresh={onRefreshData}
          onAddNewSite={onQuickAddSite}
        />

        {isTds ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm bg-white"
                >
                  <option value="Received">Received</option>
                  <option value="Refunded">Refunded</option>
                  <option value="Receive + TDS">Receive + TDS</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">TDS Section (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 194C / 194I"
                  value={tdsSection}
                  onChange={(e) => setTdsSection(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Amount including TDS</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={amountInclTds}
                  onChange={(e) => setAmountInclTds(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">TDS</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={tds}
                  onChange={(e) => setTds(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Amount</label>
              <input
                type="number"
                disabled
                value={computedTdsNet}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-[4px] text-sm bg-slate-100 text-slate-600"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm bg-white"
              >
                <option value="Received">Received</option>
                <option value="Refunded">Refunded</option>
                <option value="Receive + TDS">Receive + TDS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Amount</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select Date</label>
            <input
              type="datetime-local"
              value={selectDate}
              onChange={(e) => setSelectDate(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Payment Mode / Link Invoice</label>
            <div className="flex gap-2">
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-28 px-2 py-2.5 border border-slate-300 rounded-[4px] text-xs bg-white"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">CASH</option>
                <option value="NEFT_RTGS">NEFT/RTGS</option>
                <option value="CHEQUE">CHEQUE</option>
              </select>
              <select
                value={invoiceId}
                onChange={(e) => setInvoiceId(e.target.value)}
                className="flex-1 px-2 py-2.5 border border-slate-300 rounded-[4px] text-xs bg-white"
              >
                <option value="">General Site Payment</option>
                {unpaidSiteInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} (₹{inv.totalAmount})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Cheque no., UTR, transaction no., etc.</label>
          <input
            type="text"
            placeholder="Cheque no., UTR, transaction no., etc."
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Note</label>
          <textarea
            rows={3}
            placeholder="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>
      </form>
    </ActionDialogShell>
  );
}

/* ============================================================================
 * ADD OTHER CHARGES MODAL (F9) — Wide Modal with Multi-Charge List
 * ==========================================================================*/
const CHARGE_TYPES = ['Other Charge', 'Security Deposit', 'Security Refund', 'Material Loss'];

function AddOtherChargesModal({
  sites,
  preselectedSiteId,
  onClose,
  onRefreshData,
  onQuickAddSite,
  onSubmit,
}) {
  const [siteId, setSiteId] = useState(preselectedSiteId ? String(preselectedSiteId) : '');
  const [chargeType, setChargeType] = useState('Other Charge');
  const [chargeTitle, setChargeTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [charges, setCharges] = useState([]);

  const handleChargeTypeChange = (val) => {
    setChargeType(val);
    if (val) setChargeTitle(val);
  };

  const canAdd = Boolean(chargeTitle.trim() && Number(amount) > 0);

  const handleAdd = () => {
    if (!canAdd) return;
    setCharges((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        chargeType: chargeType || 'Other Charge',
        chargeTitle: chargeTitle.trim(),
        amount: Number(amount),
      },
    ]);
    setChargeTitle('');
    setAmount('');
  };

  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!siteId) {
      showTopToast('warning', 'Please select a Party.');
      return;
    }
    let finalCharges = [...charges];
    if (finalCharges.length === 0 && canAdd) {
      finalCharges = [
        {
          chargeType: chargeType || 'Other Charge',
          chargeTitle: chargeTitle.trim(),
          amount: Number(amount),
        },
      ];
    }
    if (finalCharges.length === 0) {
      showTopToast('warning', 'Please add at least one charge.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit('/api/company/other-charges/batch', 'POST', {
        siteId: Number(siteId),
        charges: finalCharges.map((c) => ({
          chargeType: c.chargeType,
          chargeTitle: c.chargeTitle,
          amount: c.amount,
          gstPercent: 0,
        })),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionDialogShell
      title="Add Other Charges"
      maxWidth="max-w-[950px]"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="other-charges-form"
          disabled={saving}
          className="bg-[#1261d4] hover:bg-[#0e4ead] text-white font-bold text-xs uppercase tracking-wide px-6 py-2.5 rounded-[4px] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'SAVING...' : 'SAVE CHARGES'}
        </button>
      }
    >
      <form id="other-charges-form" onSubmit={handleSubmit} className="space-y-4">
        <SiteSelectRow
          label="Select a Site"
          value={siteId}
          onChange={setSiteId}
          sites={sites}
          onRefresh={onRefreshData}
          onAddNewSite={onQuickAddSite}
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">Select Charge Type</label>
            <select
              value={chargeType}
              onChange={(e) => handleChargeTypeChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm bg-white"
            >
              {CHARGE_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold mb-1">Charge Title *</label>
            <input
              type="text"
              placeholder="Charge Title *"
              value={chargeTitle}
              onChange={(e) => setChargeTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold mb-1">Amount *</label>
            <input
              type="number"
              min={1}
              step="0.01"
              placeholder="Amount *"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!canAdd}
              className={`w-full h-[38px] rounded-[4px] font-bold text-sm text-white transition ${
                canAdd ? 'bg-[#37a239] hover:bg-[#2e8b30] cursor-pointer' : 'bg-[#6fbf73]/75 cursor-not-allowed'
              }`}
            >
              ADD
            </button>
          </div>
        </div>

        <div className="min-h-[160px] max-h-[240px] overflow-y-auto border border-slate-200 rounded-[4px] bg-white">
          {charges.length > 0 && (
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#f9f9f9] text-[#1565c0] text-xs font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Charge Type</th>
                  <th className="px-3 py-2">Charge Title</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {charges.map((c, idx) => (
                  <tr key={c.uid}>
                    <td className="px-3 py-2 text-xs text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-2 text-xs font-semibold">{c.chargeType}</td>
                    <td className="px-3 py-2 font-semibold">{c.chargeTitle}</td>
                    <td className="px-3 py-2 font-bold">₹{Number(c.amount).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setCharges((prev) => prev.filter((item) => item.uid !== c.uid))}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </form>
    </ActionDialogShell>
  );
}

/* ============================================================================
 * CREATE BILL MODAL (F10 — Create Invoice)
 * ==========================================================================*/
function CreateBillModal({
  sites,
  settings,
  preselectedSiteId,
  onClose,
  onRefreshData,
  onQuickAddSite,
  onSubmit,
}) {
  const [siteId, setSiteId] = useState(preselectedSiteId ? String(preselectedSiteId) : '');
  const [invoiceDate, setInvoiceDate] = useState(nowDateTimeLocal);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [billDuration, setBillDuration] = useState('COMPLETE'); // 'COMPLETE' | 'DATE_RANGE'
  const [startDate, setStartDate] = useState(monthStartDate);
  const [endDate, setEndDate] = useState(todayDate);
  const [baseAmount, setBaseAmount] = useState('');
  const [discount, setDiscount] = useState('0');
  const [gstPercent, setGstPercent] = useState(String(settings?.defaultGstPercent ?? 18));

  const prefix = settings?.invoicePrefix || 'INV-';
  const selectedSite = (sites || []).find((s) => String(s.id) === String(siteId));

  useEffect(() => {
    if (selectedSite && selectedSite.gstMode === 'NO_GST') {
      setGstPercent('0');
    } else if (selectedSite) {
      setGstPercent(String(settings?.defaultGstPercent ?? 18));
    }
  }, [selectedSite, settings?.defaultGstPercent]);

  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!siteId) {
      showTopToast('warning', 'Please select a Party.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit('/api/company/invoices', 'POST', {
        siteId: Number(siteId),
        customInvoiceNumber: invoiceNo.trim() || null,
        billDurationMode: billDuration,
        billingFrom: billDuration === 'DATE_RANGE' ? startDate : monthStartDate(),
        billingTo: billDuration === 'DATE_RANGE' ? endDate : (invoiceDate ? invoiceDate.slice(0, 10) : todayDate()),
        baseAmount: baseAmount ? Number(baseAmount) : null,
        discountAmount: Number(discount || 0),
        gstPercent: Number(gstPercent || 0),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionDialogShell
      title="Create Bill"
      maxWidth="max-w-[600px]"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="create-bill-form"
          disabled={saving}
          className="bg-[#1261d4] hover:bg-[#0e4ead] text-white font-bold text-xs uppercase tracking-wide px-6 py-2.5 rounded-[4px] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'SAVING...' : 'SAVE BILL'}
        </button>
      }
    >
      <form id="create-bill-form" onSubmit={handleSubmit} className="space-y-4">
        <SiteSelectRow
          label="Select a Site"
          value={siteId}
          onChange={setSiteId}
          sites={sites}
          onRefresh={onRefreshData}
          onAddNewSite={onQuickAddSite}
        />

        <div>
          <label className="block text-xs font-semibold mb-1">Invoice date</label>
          <input
            type="datetime-local"
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Invoice Number</label>
          <input
            type="text"
            placeholder="Invoice Number (leave blank for auto)"
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
          />
          <div className="text-xs font-semibold text-[#2e7d32] mt-1">
            Full Invoice no: {invoiceNo.trim() ? `${prefix}${invoiceNo.trim()}` : `${prefix}AUTO`}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold mb-1.5">Bill duration</div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="billDuration"
                checked={billDuration === 'COMPLETE'}
                onChange={() => setBillDuration('COMPLETE')}
                className="accent-[#314d67]"
              />
              <span>Complete (from start to end)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="billDuration"
                checked={billDuration === 'DATE_RANGE'}
                onChange={() => setBillDuration('DATE_RANGE')}
                className="accent-[#314d67]"
              />
              <span>Date Range</span>
            </label>
          </div>
        </div>

        {billDuration === 'DATE_RANGE' && (
          <div className="space-y-3 pl-1 border-l-2 border-[#314d67]/20">
            <div>
              <label className="block text-xs font-semibold mb-1">Select Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Select End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-sm"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Discount</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Base Amount (optional auto)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="Auto from challans"
              value={baseAmount}
              onChange={(e) => setBaseAmount(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GST %</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={gstPercent}
              onChange={(e) => setGstPercent(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-[4px] text-sm"
            />
          </div>
        </div>
      </form>
    </ActionDialogShell>
  );
}

/* ============================================================================
 * DISPATCHER FOR ALL CORE ACTIONS MODALS
 * ==========================================================================*/
export function CoreActionDispatchModal({
  modalType,
  sites,
  inventory,
  challans,
  invoices,
  settings,
  preselectedSiteId,
  onClose,
  onRefreshData,
  onQuickAddSite,
  onQuickAddItem,
  onSubmit,
}) {
  if (
    modalType === 'challan-issue' ||
    modalType === 'challan-receive' ||
    modalType === 'challan-excess' ||
    modalType === 'challan-lost' ||
    modalType === 'site-transfer'
  ) {
    return (
      <MultiChallanModal
        modalType={modalType}
        sites={sites}
        inventory={inventory}
        challans={challans}
        settings={settings}
        preselectedSiteId={preselectedSiteId}
        onClose={onClose}
        onRefreshData={onRefreshData}
        onQuickAddSite={onQuickAddSite}
        onQuickAddItem={onQuickAddItem}
        onSubmit={onSubmit}
      />
    );
  }

  if (modalType === 'payment') {
    return (
      <ReceivePaymentModal
        sites={sites}
        invoices={invoices}
        preselectedSiteId={preselectedSiteId}
        onClose={onClose}
        onRefreshData={onRefreshData}
        onQuickAddSite={onQuickAddSite}
        onSubmit={onSubmit}
      />
    );
  }

  if (modalType === 'other-charge') {
    return (
      <AddOtherChargesModal
        sites={sites}
        preselectedSiteId={preselectedSiteId}
        onClose={onClose}
        onRefreshData={onRefreshData}
        onQuickAddSite={onQuickAddSite}
        onSubmit={onSubmit}
      />
    );
  }

  if (modalType === 'invoice') {
    return (
      <CreateBillModal
        sites={sites}
        settings={settings}
        preselectedSiteId={preselectedSiteId}
        onClose={onClose}
        onRefreshData={onRefreshData}
        onQuickAddSite={onQuickAddSite}
        onSubmit={onSubmit}
      />
    );
  }

  return null;
}
