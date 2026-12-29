import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { exportBrandedPdf, EXPORT_COMPANY_NAME, formatReportDate } from '../../utils/exportUtils';
import { exportChallanExcel, exportChallanPdf } from '../../utils/challanExport';

function n(v) {
  const num = Number(v);
  return Number.isFinite(num) ? num : 0;
}

const TYPE_LABEL = {
  PURCHASE: { label: 'Purchased Material', badge: 'bg-blue-100 text-blue-800' },
  RENTAL_IN: { label: 'Rental Material', badge: 'bg-amber-100 text-amber-800' },
  RETURN_VENDOR: { label: 'Return to Vendor', badge: 'bg-rose-100 text-rose-800' },
};

export default function VendorBalanceSheetView({
  user,
  vendors = [],
  inventory = [],
  settings,
  onBack,
  onInventoryChanged,
}) {
  const canManage = hasTaskPermission(user, 'VENDOR_CHALLANS_MANAGE');
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedVendor, setSelectedVendor] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editingRow, setEditingRow] = useState(null);
  const [toast, setToast] = useState(null);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRow) return;
    try {
      await apiRequest(`/api/company/vendor-challans/${editingRow.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          challanNumber: editingRow.challanNumber,
          challanDate: editingRow.challanDate,
          quantity: Number(editingRow.quantity),
          ratePerUnit: Number(editingRow.ratePerUnit || 0),
          estimateWeight: editingRow.estimateWeight !== '' && editingRow.estimateWeight != null ? Number(editingRow.estimateWeight) : null,
          vehicleNo: editingRow.vehicleNo || '',
          transporterName: editingRow.transporterName || '',
          notes: editingRow.notes || '',
        }),
      });
      setEditingRow(null);
      showMsg('success', `Updated challan ${editingRow.challanNumber} and synced godown stock.`);
      await loadAll();
      await onInventoryChanged?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to update vendor challan.');
    }
  };

  const showMsg = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/company/vendor-challans');
      setChallans(data || []);
    } catch (err) {
      showMsg('error', err.message || 'Failed to load vendor challans.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const invMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory) m.set(i.id, i);
    return m;
  }, [inventory]);

  // All unique vendor names from directory + challans
  const vendorNames = useMemo(() => {
    const set = new Set();
    for (const v of vendors) if (v.name) set.add(v.name.trim());
    for (const c of challans) if (c.vendorName) set.add(c.vendorName.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vendors, challans]);

  const filteredChallans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challans.filter((c) => {
      if (selectedVendor !== 'ALL' && (c.vendorName || '').trim().toLowerCase() !== selectedVendor.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        (c.vendorName || '').toLowerCase().includes(q) ||
        (c.itemName || '').toLowerCase().includes(q) ||
        (c.challanNumber || '').toLowerCase().includes(q) ||
        (c.vehicleNo || '').toLowerCase().includes(q)
      );
    });
  }, [challans, selectedVendor, search]);

  // Aggregate item-wise balance rows for selected vendor (or all vendors)
  const itemRows = useMemo(() => {
    const map = new Map();
    for (const c of filteredChallans) {
      const key = `${(c.vendorName || 'Unknown').trim()}::${c.inventoryItemId || c.itemName}`;
      if (!map.has(key)) {
        const inv = invMap.get(c.inventoryItemId);
        map.set(key, {
          vendorName: (c.vendorName || 'Unknown').trim(),
          itemName: c.itemName || inv?.itemName || '—',
          unitWeightKg: n(inv?.unitWeightKg),
          purchasedQty: 0,
          rentalInQty: 0,
          returnedPurchaseQty: 0,
          returnedRentalQty: 0,
          totalValue: 0,
        });
      }
      const row = map.get(key);
      const q = n(c.quantity);
      const val = n(c.estimateValue) > 0 ? n(c.estimateValue) : q * n(c.ratePerUnit);
      if (c.challanType === 'PURCHASE') {
        row.purchasedQty += q;
        row.totalValue += val;
      } else if (c.challanType === 'RENTAL_IN') {
        row.rentalInQty += q;
        row.totalValue += val;
      } else if (c.challanType === 'RETURN_VENDOR') {
        if (c.returnSourceType === 'RENTAL_IN') row.returnedRentalQty += q;
        else row.returnedPurchaseQty += q;
      }
    }

    return Array.from(map.values())
      .map((r) => {
        const netPurchased = Math.max(0, r.purchasedQty - r.returnedPurchaseQty);
        const netRentalDue = Math.max(0, r.rentalInQty - r.returnedRentalQty);
        const netBalanceQty = netPurchased + netRentalDue;
        const netRentalWt = Math.round(netRentalDue * r.unitWeightKg * 100) / 100;
        const netTotalWt = Math.round(netBalanceQty * r.unitWeightKg * 100) / 100;
        return {
          ...r,
          totalReturned: r.returnedPurchaseQty + r.returnedRentalQty,
          netPurchased,
          netRentalDue,
          netBalanceQty,
          netRentalWt,
          netTotalWt,
        };
      })
      .sort((a, b) => a.vendorName.localeCompare(b.vendorName) || a.itemName.localeCompare(b.itemName));
  }, [filteredChallans, invMap]);

  const kpis = useMemo(() => {
    let purchQty = 0, rentQty = 0, retQty = 0, netRentBal = 0, netWt = 0, totalVal = 0;
    for (const r of itemRows) {
      purchQty += r.purchasedQty;
      rentQty += r.rentalInQty;
      retQty += r.totalReturned;
      netRentBal += r.netRentalDue;
      netWt += r.netTotalWt;
      totalVal += r.totalValue;
    }
    return { purchQty, rentQty, retQty, netRentBal, netWt: Math.round(netWt * 100) / 100, totalVal: Math.round(totalVal) };
  }, [itemRows]);

  const handleDeleteRow = async (c) => {
    if (!canManage) return;
    if (!window.confirm(`Delete line "${c.itemName}" (${c.quantity} pcs) from vendor challan ${c.challanNumber} and restore godown stock?`)) return;
    try {
      await apiRequest(`/api/company/vendor-challans/${c.id}`, { method: 'DELETE' });
      showMsg('success', `Deleted line from ${c.challanNumber} and updated godown stock.`);
      await loadAll();
      await onInventoryChanged?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to delete vendor challan line.');
    }
  };

  const handleExportExcel = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = EXPORT_COMPANY_NAME;
    wb.created = new Date();
    const vendorLabel = selectedVendor === 'ALL' ? 'ALL VENDORS' : selectedVendor;
    const safeName = vendorLabel.replace(/[\\/*?:[\] ]+/g, '_').slice(0, 28);
    const ws = wb.addWorksheet(`Vendor_${safeName}`);

    ws.columns = [
      { width: 7 }, { width: 24 }, { width: 28 }, { width: 13 }, { width: 13 },
      { width: 13 }, { width: 13 }, { width: 14 }, { width: 11 }, { width: 14 }, { width: 14 },
    ];

    ws.mergeCells('A1:K1');
    ws.getCell('A1').value = `${EXPORT_COMPANY_NAME} — CHANDIGARH`;
    ws.getCell('A1').font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 28;

    ws.mergeCells('A2:H2');
    ws.getCell('A2').value = `VENDOR BALANCE SHEET (PURCHASE & RENTAL) — ${vendorLabel}`;
    ws.getCell('A2').font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0B2C59' } };
    ws.mergeCells('I2:K2');
    ws.getCell('I2').value = `Date: ${formatReportDate(new Date().toISOString().slice(0, 10))}`;
    ws.getCell('I2').font = { name: 'Arial', size: 10, bold: true };
    ws.getCell('I2').alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getRow(2).height = 22;

    const headers = [
      'S.NO', 'VENDOR NAME', 'ITEM NAME', 'PURCHASED', 'RENTAL IN',
      'RET (PURCH)', 'RET (RENT)', 'NET RENTAL BAL', 'WT/PC (KG)', 'TOTAL BAL WT', 'EST VALUE (₹)',
    ];
    const hr = ws.getRow(4);
    hr.height = 24;
    headers.forEach((h, i) => {
      const cell = hr.getCell(i + 1);
      cell.value = h;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2C4762' } };
      cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
    });

    const startRow = 5;
    itemRows.forEach((r, idx) => {
      const rn = startRow + idx;
      const row = ws.getRow(rn);
      row.values = [
        idx + 1,
        r.vendorName,
        r.itemName,
        r.purchasedQty,
        r.rentalInQty,
        r.returnedPurchaseQty,
        r.returnedRentalQty,
        { formula: `MAX(0,E${rn}-G${rn})`, result: r.netRentalDue },
        r.unitWeightKg,
        { formula: `((D${rn}-F${rn})+(E${rn}-G${rn}))*I${rn}`, result: r.netTotalWt },
        r.totalValue,
      ];
      for (let c = 1; c <= 11; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Arial', size: 9.5, bold: c === 8 || c === 10 };
        cell.alignment = { horizontal: c <= 3 ? 'left' : 'right', vertical: 'middle' };
        cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
      }
    });

    const totRow = startRow + itemRows.length;
    if (itemRows.length > 0) {
      const tr = ws.getRow(totRow);
      tr.getCell(2).value = 'TOTAL';
      for (const col of ['D', 'E', 'F', 'G', 'H', 'J', 'K']) {
        tr.getCell(col).value = { formula: `SUM(${col}${startRow}:${col}${totRow - 1})` };
      }
      for (let c = 1; c <= 11; c++) {
        const cell = tr.getCell(c);
        cell.font = { name: 'Arial', size: 10, bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0ECFF' } };
        cell.border = { top: { style: 'medium' }, bottom: { style: 'medium' }, left: { style: 'thin' }, right: { style: 'thin' } };
      }
    }

    // Sheet 2: Detailed Challan Transactions
    const ws2 = wb.addWorksheet('Challan History');
    ws2.columns = [
      { width: 14 }, { width: 12 }, { width: 18 }, { width: 22 }, { width: 26 },
      { width: 10 }, { width: 11 }, { width: 12 }, { width: 14 }, { width: 14 }, { width: 16 },
    ];
    const h2 = ws2.getRow(1);
    ['CHALLAN NO', 'DATE', 'TYPE', 'VENDOR', 'ITEM NAME', 'QTY', 'RATE (₹)', 'KATA WT', 'VEHICLE NO', 'DRIVER', 'NOTES'].forEach((h, i) => {
      const cell = h2.getCell(i + 1);
      cell.value = h;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
      cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    });
    filteredChallans.forEach((c, idx) => {
      ws2.getRow(idx + 2).values = [
        c.challanNumber, c.challanDate, TYPE_LABEL[c.challanType]?.label || c.challanType,
        c.vendorName, c.itemName, c.quantity, n(c.ratePerUnit), n(c.estimateWeight),
        c.vehicleNo || '', c.transporterName || '', c.notes || '',
      ];
    });

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `SKYWINN-Vendor-Balance-${safeName}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleExportPdf = () => {
    const label = selectedVendor === 'ALL' ? 'All Vendors' : selectedVendor;
    exportBrandedPdf(
      `Vendor Balance Sheet — ${label}`,
      ['S.No', 'Vendor', 'Item Name', 'Purchased', 'Rental In', 'Ret (Purch)', 'Ret (Rent)', 'Net Rental Bal', 'Wt/Pc', 'Bal Wt (kg)', 'Value (₹)'],
      itemRows.map((r, i) => [
        i + 1, r.vendorName, r.itemName, r.purchasedQty, r.rentalInQty,
        r.returnedPurchaseQty, r.returnedRentalQty, r.netRentalDue,
        r.unitWeightKg.toFixed(2), r.netTotalWt.toFixed(2), r.totalValue.toLocaleString('en-IN'),
      ]),
      { landscape: true, logoUrl: settings?.logoDataUrl }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white shadow flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-[22px] font-bold text-[#01276B] leading-tight">Vendor Balance Sheet</h1>
            <p className="text-xs text-slate-500">
              Live purchase, rental material &amp; return-to-vendor balances &bull; Download Excel per specific vendor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedVendor}
            onChange={(e) => setSelectedVendor(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-[4px] text-xs font-bold text-[#01276B] bg-white min-w-[190px]"
          >
            <option value="ALL">All Vendors ({vendorNames.length})</option>
            {vendorNames.map((vn) => (
              <option key={vn} value={vn}>{vn}</option>
            ))}
          </select>
          <button type="button" onClick={loadAll} className="h-[34px] px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-[4px] inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw size={13} /> Refresh
          </button>
          <button type="button" onClick={handleExportExcel} className="h-[34px] px-3.5 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer">
            <FileSpreadsheet size={14} /> {selectedVendor === 'ALL' ? 'Excel (All)' : 'Excel (This Vendor)'}
          </button>
          <button type="button" onClick={handleExportPdf} className="h-[34px] px-3.5 bg-[#01276B] hover:bg-[#021e54] text-white text-xs font-bold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer">
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      {toast && (
        <div className={`px-4 py-2.5 rounded-[4px] text-xs font-semibold border ${toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {toast.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-blue-800">Total Purchased</div>
          <div className="text-lg font-extrabold text-blue-900">{kpis.purchQty.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Total Rental In</div>
          <div className="text-lg font-extrabold text-amber-900">{kpis.rentQty.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-rose-800">Returned to Vendor</div>
          <div className="text-lg font-extrabold text-rose-900">{kpis.retQty.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-[#0b2c59] text-white rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-sky-200">Net Rental Due Back</div>
          <div className="text-lg font-extrabold">{kpis.netRentBal.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-slate-100 border border-slate-300 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-600">Total Balance Wt</div>
          <div className="text-lg font-extrabold text-slate-900">{kpis.netWt.toLocaleString('en-IN')} kg</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Est. Total Value</div>
          <div className="text-lg font-extrabold text-emerald-900">₹{kpis.totalVal.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search vendor, item, challan no..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-[4px]"
        />
      </div>

      {/* Item-wise Vendor Balance Sheet */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden">
        <div className="px-4 py-2 bg-[#0b2c59] text-white text-xs font-bold uppercase">
          Vendor Material Balance Summary ({itemRows.length} rows)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#2c4762] text-white uppercase text-[10px] font-bold">
                <th className="px-3 py-2">S.No</th>
                <th className="px-3 py-2">Vendor Name</th>
                <th className="px-3 py-2">Item Name</th>
                <th className="px-2 py-2 text-right">Purchased</th>
                <th className="px-2 py-2 text-right">Rental In</th>
                <th className="px-2 py-2 text-right">Ret (Purch)</th>
                <th className="px-2 py-2 text-right">Ret (Rent)</th>
                <th className="px-2 py-2 text-right bg-amber-800">Net Rental Due</th>
                <th className="px-2 py-2 text-right">Wt/Pc</th>
                <th className="px-3 py-2 text-right">Bal Wt (kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={10} className="py-8 text-center text-slate-500">Loading vendor balance sheet...</td></tr>
              ) : itemRows.length === 0 ? (
                <tr><td colSpan={10} className="py-8 text-center text-slate-500">No vendor purchase/rental challans yet. Add them inside Vendors &rarr; Purchased Material / Rental Material.</td></tr>
              ) : (
                itemRows.map((r, i) => (
                  <tr key={`${r.vendorName}-${r.itemName}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                    <td className="px-3 py-2 font-bold text-[#01276B]">{r.vendorName}</td>
                    <td className="px-3 py-2 font-semibold">{r.itemName}</td>
                    <td className="px-2 py-2 text-right text-blue-700 font-semibold">{r.purchasedQty}</td>
                    <td className="px-2 py-2 text-right text-amber-700 font-semibold">{r.rentalInQty}</td>
                    <td className="px-2 py-2 text-right text-rose-600">{r.returnedPurchaseQty}</td>
                    <td className="px-2 py-2 text-right text-rose-600">{r.returnedRentalQty}</td>
                    <td className="px-2 py-2 text-right font-extrabold text-amber-900 bg-amber-50/60">{r.netRentalDue}</td>
                    <td className="px-2 py-2 text-right text-slate-600">{r.unitWeightKg.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-bold">{r.netTotalWt.toLocaleString('en-IN')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Challan History Table */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden">
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 text-xs font-bold text-[#01276B] uppercase">
          Detailed Vendor Challan History ({filteredChallans.length} lines)
        </div>
        <div className="overflow-x-auto max-h-[45vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#2c4762] text-white uppercase text-[10px] font-bold">
              <tr>
                <th className="px-3 py-2">Challan No</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Vendor</th>
                <th className="px-3 py-2">Item Name</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Rate (₹)</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredChallans.map((c) => {
                const tMeta = TYPE_LABEL[c.challanType] || { label: c.challanType, badge: 'bg-slate-100 text-slate-700' };
                const stdShape = [{ ...c, partyName: c.vendorName, siteName: tMeta.label, ratePerDay: c.ratePerUnit, type: c.challanType === 'RETURN_VENDOR' ? 'ISSUE' : 'RECEIVE', customDocTitle: tMeta.label.toUpperCase() }];
                const ctx = { mode: c.challanType === 'RETURN_VENDOR' ? 'OUT' : 'IN', settings, user, inventoryMap: invMap };
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold text-[#01276B]">{c.challanNumber}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatReportDate(c.challanDate)}</td>
                    <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tMeta.badge}`}>{tMeta.label}</span></td>
                    <td className="px-3 py-2 font-semibold">{c.vendorName}</td>
                    <td className="px-3 py-2">{c.itemName}</td>
                    <td className="px-2 py-2 text-right font-bold">{c.quantity}</td>
                    <td className="px-2 py-2 text-right">₹{n(c.ratePerUnit).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                      {canManage && (
                        <button type="button" onClick={() => setEditingRow({ ...c })} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[#01276B] border border-slate-300 text-[10px] font-bold cursor-pointer"><Edit2 size={10} /> Edit</button>
                      )}
                      <button type="button" onClick={() => exportChallanExcel(stdShape, ctx)} className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold cursor-pointer">XL</button>
                      <button type="button" onClick={() => exportChallanPdf(stdShape, ctx)} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 text-[10px] font-bold cursor-pointer"><Printer size={10} /> PDF</button>
                      {canManage && (
                        <button type="button" onClick={() => handleDeleteRow(c)} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-bold cursor-pointer"><Trash2 size={10} /> Del</button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredChallans.length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No vendor challans found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingRow && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEdit} className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#01276B]">Edit Vendor Challan Line — {editingRow.challanNumber}</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="font-bold">Challan No.</span><input type="text" required value={editingRow.challanNumber || ''} onChange={(e) => setEditingRow({ ...editingRow, challanNumber: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold" /></label>
              <label className="block"><span className="font-bold">Date</span><input type="date" value={editingRow.challanDate || ''} onChange={(e) => setEditingRow({ ...editingRow, challanDate: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
              <label className="block"><span className="font-bold">Qty (PCS)</span><input type="number" min="1" required value={editingRow.quantity ?? ''} onChange={(e) => setEditingRow({ ...editingRow, quantity: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
              <label className="block"><span className="font-bold">Rate (₹)</span><input type="number" min="0" step="0.01" value={editingRow.ratePerUnit ?? ''} onChange={(e) => setEditingRow({ ...editingRow, ratePerUnit: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
              <label className="block"><span className="font-bold">Kata Wt (KG)</span><input type="number" min="0" step="0.01" value={editingRow.estimateWeight ?? ''} onChange={(e) => setEditingRow({ ...editingRow, estimateWeight: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
              <label className="block"><span className="font-bold">Vehicle No.</span><input type="text" value={editingRow.vehicleNo || ''} onChange={(e) => setEditingRow({ ...editingRow, vehicleNo: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
            </div>
            <label className="block"><span className="font-bold">Driver / Notes</span><input type="text" value={editingRow.notes || ''} onChange={(e) => setEditingRow({ ...editingRow, notes: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingRow(null)} className="px-4 py-1.5 border border-slate-300 rounded-lg font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#1261d4] hover:bg-[#0e4ead] text-white rounded-lg font-bold cursor-pointer">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
