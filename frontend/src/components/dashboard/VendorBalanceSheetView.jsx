import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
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
import { buildVendorChallanExport, compareChallanNumberDesc, exportChallanExcel, exportChallanPdf } from '../../utils/challanExport';
import FinancialYearDateBar from './FinancialYearDateBar';
import {
  countByFinancialYear,
  formatActivePeriodSubtitle,
  getFinancialYearForDate,
  getFinancialYearOptions,
  getFinancialYearRange,
  getFyLabelForDate,
  matchesFyAndDateRange,
} from '../../utils/financialYear';

function n(v) {
  const num = Number(v);
  return Number.isFinite(num) ? num : 0;
}

const TYPE_LABEL = {
  PURCHASE: { label: 'Purchased Material', badge: 'bg-blue-100 text-blue-800' },
  RENTAL_IN: { label: 'Rental Material', badge: 'bg-amber-100 text-amber-800' },
  RETURN_VENDOR: { label: 'Issue to Vendor', badge: 'bg-rose-100 text-rose-800' },
};

const MATERIAL_TABS = [
  { id: 'PURCHASE', label: 'Purchased Material', activeClass: 'bg-blue-700 text-white border-blue-700' },
  { id: 'RENTAL_IN', label: 'Rental Material', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { id: 'RETURN_VENDOR', label: 'Issue to Vendor', activeClass: 'bg-rose-700 text-white border-rose-700' },
  { id: 'ALL', label: 'All Combined', activeClass: 'bg-[#0b2c59] text-white border-[#0b2c59]' },
];

function matchesMaterialTab(c, tab) {
  if (tab === 'ALL') return true;
  if (tab === 'PURCHASE') {
    return c.challanType === 'PURCHASE' || (c.challanType === 'RETURN_VENDOR' && c.returnSourceType !== 'RENTAL_IN');
  }
  if (tab === 'RENTAL_IN') {
    return c.challanType === 'RENTAL_IN' || (c.challanType === 'RETURN_VENDOR' && c.returnSourceType === 'RENTAL_IN');
  }
  if (tab === 'RETURN_VENDOR') {
    return c.challanType === 'RETURN_VENDOR';
  }
  return true;
}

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
  const [fy, setFy] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('ALL');
  const [materialTab, setMaterialTab] = useState('PURCHASE');
  const [search, setSearch] = useState('');
  const [editingRow, setEditingRow] = useState(null);
  const [toast, setToast] = useState(null);
  const [expandedVendors, setExpandedVendors] = useState(() => new Set());
  const [expandedChallans, setExpandedChallans] = useState(() => new Set());
  const [collapsedYears, setCollapsedYears] = useState(() => new Set());

  const toggleKey = (setter, key) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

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
          estimateValue:
            editingRow.estimateValue !== '' && editingRow.estimateValue != null
              ? Number(editingRow.estimateValue)
              : null,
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
      setChallans((data || []).map((row) => (row?.itemName != null ? { ...row, itemName: String(row.itemName).toUpperCase() } : row)));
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

  const fyOptions = useMemo(
    () => getFinancialYearOptions(challans, (c) => c?.challanDate),
    [challans]
  );

  const fyCounts = useMemo(
    () => countByFinancialYear(challans, (c) => c?.challanDate),
    [challans]
  );

  const activePeriodLabel = formatActivePeriodSubtitle({ fy, fromDate, toDate });

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challans.filter((c) => {
      if (!matchesFyAndDateRange(c?.challanDate, { fy, fromDate, toDate })) {
        return false;
      }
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
  }, [challans, fy, fromDate, toDate, selectedVendor, search]);

  const tabCounts = useMemo(() => {
    const countGroups = (list) => new Set(list.map((c) => `${c.challanNumber || c.id}::${c.challanType || ''}`)).size;
    return {
      PURCHASE: countGroups(baseFiltered.filter((c) => matchesMaterialTab(c, 'PURCHASE'))),
      RENTAL_IN: countGroups(baseFiltered.filter((c) => matchesMaterialTab(c, 'RENTAL_IN'))),
      RETURN_VENDOR: countGroups(baseFiltered.filter((c) => matchesMaterialTab(c, 'RETURN_VENDOR'))),
      ALL: countGroups(baseFiltered),
    };
  }, [baseFiltered]);

  const filteredChallans = useMemo(() => {
    return baseFiltered
      .filter((c) => matchesMaterialTab(c, materialTab))
      .sort((a, b) => {
        const fyA = getFinancialYearForDate(a.challanDate) || '0000-00';
        const fyB = getFinancialYearForDate(b.challanDate) || '0000-00';
        if (fyA !== fyB) return fyB.localeCompare(fyA);
        return compareChallanNumberDesc(a.challanNumber, b.challanNumber);
      });
  }, [baseFiltered, materialTab]);

  // Aggregate item-wise balance rows strictly for the active materialTab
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
        if (materialTab === 'RETURN_VENDOR') row.totalValue += val;
      }
    }

    return Array.from(map.values())
      .map((r) => {
        const netPurchased = Math.max(0, r.purchasedQty - r.returnedPurchaseQty);
        const netRentalDue = Math.max(0, r.rentalInQty - r.returnedRentalQty);
        const totalReturned = r.returnedPurchaseQty + r.returnedRentalQty;
        const netBalanceQty = materialTab === 'PURCHASE'
          ? netPurchased
          : materialTab === 'RENTAL_IN'
          ? netRentalDue
          : materialTab === 'RETURN_VENDOR'
          ? totalReturned
          : netPurchased + netRentalDue;
        const netPurchasedWt = Math.round(netPurchased * r.unitWeightKg * 100) / 100;
        const netRentalWt = Math.round(netRentalDue * r.unitWeightKg * 100) / 100;
        const returnedWt = Math.round(totalReturned * r.unitWeightKg * 100) / 100;
        const netTotalWt = Math.round(netBalanceQty * r.unitWeightKg * 100) / 100;
        return {
          ...r,
          totalReturned,
          netPurchased,
          netRentalDue,
          netBalanceQty,
          netPurchasedWt,
          netRentalWt,
          returnedWt,
          netTotalWt,
        };
      })
      .sort((a, b) => a.vendorName.localeCompare(b.vendorName) || a.itemName.localeCompare(b.itemName));
  }, [filteredChallans, invMap, materialTab]);

  const groupedVendorItems = useMemo(() => {
    const map = new Map();
    for (const r of itemRows) {
      if (!map.has(r.vendorName)) map.set(r.vendorName, []);
      map.get(r.vendorName).push(r);
    }
    return Array.from(map.entries());
  }, [itemRows]);

  const groupedChallans = useMemo(() => {
    const map = new Map();
    for (const c of filteredChallans) {
      const k = `${c.challanNumber || c.id}::${c.challanType || ''}::${(c.vendorName || '').trim().toLowerCase()}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(c);
    }
    return Array.from(map.values()).sort((a, b) =>
      compareChallanNumberDesc(a[0]?.challanNumber, b[0]?.challanNumber)
    );
  }, [filteredChallans]);

  const kpis = useMemo(() => {
    let purchQty = 0, rentQty = 0, retQty = 0, netPurchBal = 0, netRentBal = 0, netWt = 0, totalVal = 0;
    for (const r of itemRows) {
      purchQty += r.purchasedQty;
      rentQty += r.rentalInQty;
      retQty += r.totalReturned;
      netPurchBal += r.netPurchased;
      netRentBal += r.netRentalDue;
      netWt += r.netTotalWt;
      totalVal += r.totalValue;
    }
    return {
      purchQty,
      rentQty,
      retQty,
      netPurchBal,
      netRentBal,
      netWt: Math.round(netWt * 100) / 100,
      totalVal: Math.round(totalVal),
    };
  }, [itemRows]);

  const activeTabMeta = MATERIAL_TABS.find((t) => t.id === materialTab) || MATERIAL_TABS[0];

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
    const safeName = vendorLabel.replace(/[\\/*?:[\] ]+/g, '_').slice(0, 20);
    const tabSlug = materialTab === 'PURCHASE' ? 'Purchased' : materialTab === 'RENTAL_IN' ? 'Rental' : materialTab === 'RETURN_VENDOR' ? 'IssueToVendor' : 'All';
    const ws = wb.addWorksheet(`${tabSlug}_${safeName}`.slice(0, 31));

    const isAll = materialTab === 'ALL';
    const maxCols = isAll ? 11 : 9;
    ws.columns = isAll
      ? [
          { width: 7 }, { width: 24 }, { width: 28 }, { width: 13 }, { width: 13 },
          { width: 13 }, { width: 13 }, { width: 14 }, { width: 11 }, { width: 14 }, { width: 14 },
        ]
      : [
          { width: 7 }, { width: 24 }, { width: 28 }, { width: 14 }, { width: 14 },
          { width: 15 }, { width: 11 }, { width: 14 }, { width: 14 },
        ];
    const lastColLet = isAll ? 'K' : 'I';

    ws.mergeCells(`A1:${lastColLet}1`);
    ws.getCell('A1').value = `${EXPORT_COMPANY_NAME} — CHANDIGARH`;
    ws.getCell('A1').font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 28;

    ws.mergeCells(`A2:${isAll ? 'H' : 'F'}2`);
    ws.getCell('A2').value = `VENDOR BALANCE SHEET (${activeTabMeta.label.toUpperCase()}) — ${vendorLabel}`;
    ws.getCell('A2').font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0B2C59' } };
    ws.mergeCells(`${isAll ? 'I' : 'G'}2:${lastColLet}2`);
    ws.getCell(`${isAll ? 'I' : 'G'}2`).value = `Date: ${formatReportDate(new Date().toISOString().slice(0, 10))}`;
    ws.getCell(`${isAll ? 'I' : 'G'}2`).font = { name: 'Arial', size: 10, bold: true };
    ws.getCell(`${isAll ? 'I' : 'G'}2`).alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getRow(2).height = 22;

    const headers = materialTab === 'PURCHASE'
      ? ['S.NO', 'VENDOR NAME', 'ITEM NAME', 'PURCHASED (PCS)', 'RETURNED (PCS)', 'NET BALANCE (PCS)', 'WT/PC (KG)', 'BAL WT (KG)', 'EST VALUE (₹)']
      : materialTab === 'RENTAL_IN'
      ? ['S.NO', 'VENDOR NAME', 'ITEM NAME', 'RENTAL IN (PCS)', 'RETURNED (PCS)', 'NET RENTAL DUE (PCS)', 'WT/PC (KG)', 'BAL WT (KG)', 'EST VALUE (₹)']
      : materialTab === 'RETURN_VENDOR'
      ? ['S.NO', 'VENDOR NAME', 'ITEM NAME', 'RET PURCH (PCS)', 'RET RENT (PCS)', 'TOTAL RETURNED (PCS)', 'WT/PC (KG)', 'RET WT (KG)', 'EST VALUE (₹)']
      : [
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
      if (materialTab === 'PURCHASE') {
        row.values = [
          idx + 1, r.vendorName, r.itemName, r.purchasedQty, r.returnedPurchaseQty,
          { formula: `MAX(0,D${rn}-E${rn})`, result: r.netPurchased },
          r.unitWeightKg,
          { formula: `F${rn}*G${rn}`, result: r.netPurchasedWt },
          r.totalValue,
        ];
      } else if (materialTab === 'RENTAL_IN') {
        row.values = [
          idx + 1, r.vendorName, r.itemName, r.rentalInQty, r.returnedRentalQty,
          { formula: `MAX(0,D${rn}-E${rn})`, result: r.netRentalDue },
          r.unitWeightKg,
          { formula: `F${rn}*G${rn}`, result: r.netRentalWt },
          r.totalValue,
        ];
      } else if (materialTab === 'RETURN_VENDOR') {
        row.values = [
          idx + 1, r.vendorName, r.itemName, r.returnedPurchaseQty, r.returnedRentalQty,
          { formula: `D${rn}+E${rn}`, result: r.totalReturned },
          r.unitWeightKg,
          { formula: `F${rn}*G${rn}`, result: r.returnedWt },
          r.totalValue,
        ];
      } else {
        row.values = [
          idx + 1, r.vendorName, r.itemName, r.purchasedQty, r.rentalInQty,
          r.returnedPurchaseQty, r.returnedRentalQty,
          { formula: `MAX(0,E${rn}-G${rn})`, result: r.netRentalDue },
          r.unitWeightKg,
          { formula: `((D${rn}-F${rn})+(E${rn}-G${rn}))*I${rn}`, result: r.netTotalWt },
          r.totalValue,
        ];
      }
      for (let c = 1; c <= maxCols; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Arial', size: 9.5, bold: isAll ? (c === 8 || c === 10) : (c === 6 || c === 8) };
        cell.alignment = { horizontal: c <= 3 ? 'left' : 'right', vertical: 'middle' };
        cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
      }
    });

    const totRow = startRow + itemRows.length;
    if (itemRows.length > 0) {
      const tr = ws.getRow(totRow);
      tr.getCell(2).value = 'TOTAL';
      const sumCols = isAll ? ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'] : ['D', 'E', 'F', 'G', 'H', 'I'];
      for (const col of sumCols) {
        tr.getCell(col).value = { formula: `SUM(${col}${startRow}:${col}${totRow - 1})` };
      }
      for (let c = 1; c <= maxCols; c++) {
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
    let rowIdx = 2;
    let totHistQty = 0;
    let totHistKataWt = 0;
    let totHistCalcWt = 0;
    groupedChallans.forEach((lines) => {
      const f = lines[0];
      const kataWt = lines.find((x) => n(x.estimateWeight) > 0)?.estimateWeight ?? 0;
      totHistKataWt += n(kataWt);
      lines.forEach((c, li) => {
        const wtPerPc = n(invMap.get(c.inventoryItemId)?.unitWeightKg);
        const lineWt = Math.round(n(c.quantity) * wtPerPc * 100) / 100;
        totHistQty += n(c.quantity);
        totHistCalcWt += lineWt;
        ws2.getRow(rowIdx).values = [
          li === 0 ? c.challanNumber : '',
          li === 0 ? c.challanDate : '',
          li === 0 ? (TYPE_LABEL[c.challanType]?.label || c.challanType) : '',
          li === 0 ? c.vendorName : '',
          c.itemName,
          c.quantity,
          n(c.ratePerUnit),
          li === 0 ? n(kataWt) : '',
          li === 0 ? (f.vehicleNo || '') : '',
          li === 0 ? (f.transporterName || '') : '',
          li === 0 ? (f.notes || '') : (lineWt > 0 ? `${lineWt} kg` : ''),
        ];
        rowIdx += 1;
      });
    });

    if (rowIdx > 2) {
      const tr2 = ws2.getRow(rowIdx);
      tr2.getCell(5).value = 'TOTAL (PCS / KG)';
      tr2.getCell('F').value = { formula: `SUM(F2:F${rowIdx - 1})`, result: totHistQty };
      tr2.getCell('H').value = { formula: `SUM(H2:H${rowIdx - 1})`, result: Math.round(totHistKataWt * 100) / 100 };
      tr2.getCell('K').value = `Calc Wt: ${totHistCalcWt.toFixed(2)} KG`;
      for (let c = 1; c <= 11; c++) {
        const cell = tr2.getCell(c);
        cell.font = { name: 'Arial', size: 10, bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0ECFF' } };
        cell.border = { top: { style: 'medium' }, bottom: { style: 'medium' }, left: { style: 'thin' }, right: { style: 'thin' } };
      }
    }

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `SKYWINN-Vendor-${tabSlug}-${safeName}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleExportPdf = () => {
    const label = selectedVendor === 'ALL' ? 'All Vendors' : selectedVendor;
    const totPurch = itemRows.reduce((s, r) => s + n(r.purchasedQty), 0);
    const totRentIn = itemRows.reduce((s, r) => s + n(r.rentalInQty), 0);
    const totRetPurch = itemRows.reduce((s, r) => s + n(r.returnedPurchaseQty), 0);
    const totRetRent = itemRows.reduce((s, r) => s + n(r.returnedRentalQty), 0);
    const totRetAll = itemRows.reduce((s, r) => s + n(r.totalReturned), 0);
    const totNetPurch = itemRows.reduce((s, r) => s + n(r.netPurchased), 0);
    const totNetRent = itemRows.reduce((s, r) => s + n(r.netRentalDue), 0);
    const totWtPerPc = itemRows.reduce((s, r) => s + n(r.unitWeightKg), 0);
    const totBalWt = itemRows.reduce((s, r) => s + n(r.netTotalWt), 0);
    const totVal = itemRows.reduce((s, r) => s + n(r.totalValue), 0);

    if (materialTab === 'PURCHASE') {
      exportBrandedPdf(
        `Vendor Purchased Material — ${label} (Purchased: ${totPurch} PCS | Returned: ${totRetPurch} PCS | Net Bal: ${totNetPurch} PCS | Bal Wt: ${totBalWt.toFixed(2)} KG)`,
        ['S.No', 'Vendor', 'Item Name', 'Purchased (PCS)', 'Returned (PCS)', 'Net Bal (PCS)', 'Wt/Pc (KG)', 'Bal Wt (KG)', 'Value (₹)'],
        [
          ...itemRows.map((r, i) => [
            i + 1, r.vendorName, r.itemName, r.purchasedQty, r.returnedPurchaseQty,
            r.netPurchased, r.unitWeightKg.toFixed(2), r.netPurchasedWt.toFixed(2), r.totalValue.toLocaleString('en-IN'),
          ]),
          ['', 'TOTAL (PCS / KG)', '', totPurch, totRetPurch, totNetPurch, totWtPerPc.toFixed(2), totBalWt.toFixed(2), totVal.toLocaleString('en-IN')],
        ],
        { landscape: true, logoUrl: settings?.logoDataUrl }
      );
      return;
    }
    if (materialTab === 'RENTAL_IN') {
      exportBrandedPdf(
        `Vendor Rental Material — ${label} (Rental In: ${totRentIn} PCS | Returned: ${totRetRent} PCS | Net Due: ${totNetRent} PCS | Bal Wt: ${totBalWt.toFixed(2)} KG)`,
        ['S.No', 'Vendor', 'Item Name', 'Rental In (PCS)', 'Returned (PCS)', 'Net Due (PCS)', 'Wt/Pc (KG)', 'Bal Wt (KG)', 'Value (₹)'],
        [
          ...itemRows.map((r, i) => [
            i + 1, r.vendorName, r.itemName, r.rentalInQty, r.returnedRentalQty,
            r.netRentalDue, r.unitWeightKg.toFixed(2), r.netRentalWt.toFixed(2), r.totalValue.toLocaleString('en-IN'),
          ]),
          ['', 'TOTAL (PCS / KG)', '', totRentIn, totRetRent, totNetRent, totWtPerPc.toFixed(2), totBalWt.toFixed(2), totVal.toLocaleString('en-IN')],
        ],
        { landscape: true, logoUrl: settings?.logoDataUrl }
      );
      return;
    }
    if (materialTab === 'RETURN_VENDOR') {
      exportBrandedPdf(
        `Issue to Vendor — ${label} (Ret Purch: ${totRetPurch} PCS | Ret Rent: ${totRetRent} PCS | Total: ${totRetAll} PCS | Wt: ${totBalWt.toFixed(2)} KG)`,
        ['S.No', 'Vendor', 'Item Name', 'Ret Purch (PCS)', 'Ret Rent (PCS)', 'Total Returned (PCS)', 'Wt/Pc (KG)', 'Ret Wt (KG)', 'Value (₹)'],
        [
          ...itemRows.map((r, i) => [
            i + 1, r.vendorName, r.itemName, r.returnedPurchaseQty, r.returnedRentalQty,
            r.totalReturned, r.unitWeightKg.toFixed(2), r.returnedWt.toFixed(2), r.totalValue.toLocaleString('en-IN'),
          ]),
          ['', 'TOTAL (PCS / KG)', '', totRetPurch, totRetRent, totRetAll, totWtPerPc.toFixed(2), totBalWt.toFixed(2), totVal.toLocaleString('en-IN')],
        ],
        { landscape: true, logoUrl: settings?.logoDataUrl }
      );
      return;
    }
    const totInPcs = totPurch + totRentIn;
    exportBrandedPdf(
      `Vendor Balance Sheet (All Combined) — ${label} (Total In: ${totInPcs.toLocaleString('en-IN')} PCS | Net Rent Bal: ${totNetRent.toLocaleString('en-IN')} PCS | Bal Wt: ${totBalWt.toFixed(2)} KG)`,
      ['S.No', 'Vendor', 'Item Name', 'Purchased (PCS)', 'Rental In (PCS)', 'Ret Purch (PCS)', 'Ret Rent (PCS)', 'Net Rental Bal (PCS)', 'Wt/Pc (KG)', 'Bal Wt (KG)', 'Value (₹)'],
      [
        ...itemRows.map((r, i) => [
          i + 1, r.vendorName, r.itemName, r.purchasedQty, r.rentalInQty,
          r.returnedPurchaseQty, r.returnedRentalQty, r.netRentalDue,
          r.unitWeightKg.toFixed(2), r.netTotalWt.toFixed(2), r.totalValue.toLocaleString('en-IN'),
        ]),
        [
          '', 'TOTAL (PCS / KG)', '', totPurch, totRentIn, totRetPurch, totRetRent, totNetRent,
          totWtPerPc.toFixed(2), totBalWt.toFixed(2), totVal.toLocaleString('en-IN'),
        ],
      ],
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
              Separate tabs for Purchased Material, Rental Material &amp; Issue to Vendor &bull; Never mixed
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
            <FileSpreadsheet size={14} /> Excel ({activeTabMeta.label})
          </button>
          <button type="button" onClick={handleExportPdf} className="h-[34px] px-3.5 bg-[#01276B] hover:bg-[#021e54] text-white text-xs font-bold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer">
            <FileText size={14} /> PDF
          </button>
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

      <div className="text-[11px] font-semibold text-slate-600 -mt-1.5 flex flex-wrap items-center gap-2">
        <span>Showing: <b className="text-[#01276B]">{activePeriodLabel}</b></span>
        <span className="text-slate-400">•</span>
        <span>{filteredChallans.length} challan line(s) in active tab</span>
      </div>

      {/* Material Type Tabs (Purchase, Rental, Issue to Vendor kept strictly separate) */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {MATERIAL_TABS.map((tab) => {
          const active = materialTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMaterialTab(tab.id);
                setExpandedVendors(new Set());
                setExpandedChallans(new Set());
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-2 cursor-pointer ${
                active
                  ? tab.activeClass
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {tabCounts[tab.id] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {toast && (
        <div className={`px-4 py-2.5 rounded-[4px] text-xs font-semibold border ${toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {toast.text}
        </div>
      )}

      {/* Tab-Specific KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {materialTab === 'PURCHASE' && (
          <>
            <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-blue-800">Total Purchased</div>
              <div className="text-lg font-extrabold text-blue-900">{kpis.purchQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Returned (Purch)</div>
              <div className="text-lg font-extrabold text-rose-900">{kpis.retQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-[#0b2c59] text-white rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-sky-200">Net Purchased Balance</div>
              <div className="text-lg font-extrabold">{kpis.netPurchBal.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Balance Wt / Value</div>
              <div className="text-base font-extrabold text-emerald-900">{kpis.netWt.toLocaleString('en-IN')} kg &bull; ₹{kpis.totalVal.toLocaleString('en-IN')}</div>
            </div>
          </>
        )}
        {materialTab === 'RENTAL_IN' && (
          <>
            <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-amber-800">Total Rental In</div>
              <div className="text-lg font-extrabold text-amber-900">{kpis.rentQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Returned (Rent)</div>
              <div className="text-lg font-extrabold text-rose-900">{kpis.retQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-amber-800 text-white rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-amber-200">Net Rental Due Back</div>
              <div className="text-lg font-extrabold">{kpis.netRentBal.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Balance Wt / Value</div>
              <div className="text-base font-extrabold text-emerald-900">{kpis.netWt.toLocaleString('en-IN')} kg &bull; ₹{kpis.totalVal.toLocaleString('en-IN')}</div>
            </div>
          </>
        )}
        {materialTab === 'RETURN_VENDOR' && (
          <>
            <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Total Issued Back</div>
              <div className="text-lg font-extrabold text-rose-900">{kpis.retQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-blue-800">Purchase Returns</div>
              <div className="text-lg font-extrabold text-blue-900">{itemRows.reduce((s, r) => s + r.returnedPurchaseQty, 0).toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-amber-800">Rental Returns</div>
              <div className="text-lg font-extrabold text-amber-900">{itemRows.reduce((s, r) => s + r.returnedRentalQty, 0).toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-slate-100 border border-slate-300 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-slate-600">Total Returned Wt</div>
              <div className="text-lg font-extrabold text-slate-900">{kpis.netWt.toLocaleString('en-IN')} kg</div>
            </div>
          </>
        )}
        {materialTab === 'ALL' && (
          <>
            <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-blue-800">Purchased / Rental In</div>
              <div className="text-base font-extrabold text-blue-900">{kpis.purchQty.toLocaleString('en-IN')} / {kpis.rentQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Returned to Vendor</div>
              <div className="text-lg font-extrabold text-rose-900">{kpis.retQty.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-[#0b2c59] text-white rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-sky-200">Net Rental Due Back</div>
              <div className="text-lg font-extrabold">{kpis.netRentBal.toLocaleString('en-IN')} pcs</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Balance Wt / Value</div>
              <div className="text-base font-extrabold text-emerald-900">{kpis.netWt.toLocaleString('en-IN')} kg &bull; ₹{kpis.totalVal.toLocaleString('en-IN')}</div>
            </div>
          </>
        )}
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

      {/* Item-wise Vendor Balance Sheet (collapsible per vendor with ChevronDown) */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden">
        <div className="px-4 py-2 bg-[#0b2c59] text-white text-xs font-bold uppercase flex items-center justify-between gap-2">
          <span>{activeTabMeta.label} — Balance Summary ({groupedVendorItems.length} vendors &bull; {itemRows.length} items)</span>
          {selectedVendor === 'ALL' && groupedVendorItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (expandedVendors.size === groupedVendorItems.length) {
                  setExpandedVendors(new Set());
                } else {
                  setExpandedVendors(new Set(groupedVendorItems.map(([vn]) => vn)));
                }
              }}
              className="text-[10.5px] font-bold bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded cursor-pointer normal-case"
            >
              {expandedVendors.size === groupedVendorItems.length ? 'Collapse All' : 'Expand All'}
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              {materialTab === 'ALL' ? (
                <tr className="bg-[#2c4762] text-white uppercase text-[10px] font-bold">
                  <th className="px-3 py-2 w-10">S.No</th>
                  <th className="px-3 py-2">Vendor / Item Name</th>
                  <th className="px-2 py-2 text-right">Purchased</th>
                  <th className="px-2 py-2 text-right">Rental In</th>
                  <th className="px-2 py-2 text-right">Ret (Purch)</th>
                  <th className="px-2 py-2 text-right">Ret (Rent)</th>
                  <th className="px-2 py-2 text-right bg-amber-800">Net Rental Due</th>
                  <th className="px-2 py-2 text-right">Wt/Pc</th>
                  <th className="px-3 py-2 text-right">Bal Wt (kg)</th>
                </tr>
              ) : (
                <tr className="bg-[#2c4762] text-white uppercase text-[10px] font-bold">
                  <th className="px-3 py-2 w-10">S.No</th>
                  <th className="px-3 py-2">Vendor / Item Name</th>
                  <th className="px-2 py-2 text-right">{materialTab === 'PURCHASE' ? 'Purchased' : materialTab === 'RENTAL_IN' ? 'Rental In' : 'Ret (Purch)'}</th>
                  <th className="px-2 py-2 text-right">{materialTab === 'RETURN_VENDOR' ? 'Ret (Rent)' : 'Returned'}</th>
                  <th className={`px-2 py-2 text-right ${materialTab === 'RENTAL_IN' ? 'bg-amber-800' : materialTab === 'PURCHASE' ? 'bg-blue-900' : 'bg-rose-900'}`}>
                    {materialTab === 'PURCHASE' ? 'Net Balance' : materialTab === 'RENTAL_IN' ? 'Net Rental Due' : 'Total Issued Back'}
                  </th>
                  <th className="px-2 py-2 text-right">Wt/Pc</th>
                  <th className="px-3 py-2 text-right">{materialTab === 'RETURN_VENDOR' ? 'Ret Wt (kg)' : 'Bal Wt (kg)'}</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={materialTab === 'ALL' ? 9 : 7} className="py-8 text-center text-slate-500">Loading vendor balance sheet...</td></tr>
              ) : groupedVendorItems.length === 0 ? (
                <tr><td colSpan={materialTab === 'ALL' ? 9 : 7} className="py-8 text-center text-slate-500">No {activeTabMeta.label.toLowerCase()} records found.</td></tr>
              ) : (
                groupedVendorItems.map(([vendorName, vRows]) => {
                  const isOpen = selectedVendor !== 'ALL' || expandedVendors.has(vendorName);
                  const vPurch = vRows.reduce((s, r) => s + r.purchasedQty, 0);
                  const vRent = vRows.reduce((s, r) => s + r.rentalInQty, 0);
                  const vRetP = vRows.reduce((s, r) => s + r.returnedPurchaseQty, 0);
                  const vRetR = vRows.reduce((s, r) => s + r.returnedRentalQty, 0);
                  const vRetAll = vRows.reduce((s, r) => s + r.totalReturned, 0);
                  const vNetP = vRows.reduce((s, r) => s + r.netPurchased, 0);
                  const vNetRent = vRows.reduce((s, r) => s + r.netRentalDue, 0);
                  const vWtPc = vRows.reduce((s, r) => s + r.unitWeightKg, 0);
                  const vBalWt = Math.round(vRows.reduce((s, r) => s + r.netTotalWt, 0) * 100) / 100;
                  return (
                    <React.Fragment key={vendorName}>
                      <tr
                        onClick={() => selectedVendor === 'ALL' && toggleKey(setExpandedVendors, vendorName)}
                        className={`bg-sky-50 hover:bg-sky-100/80 border-t border-sky-200 transition-colors ${selectedVendor === 'ALL' ? 'cursor-pointer' : ''}`}
                      >
                        <td className="px-3 py-2 text-[#01276B]">
                          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </td>
                        <td className="px-3 py-2 font-bold text-[#01276B] text-xs">
                          {vendorName} <span className="font-normal text-slate-500">({vRows.length} {vRows.length === 1 ? 'item' : 'items'})</span>
                        </td>
                        {materialTab === 'ALL' ? (
                          <>
                            <td className="px-2 py-2 text-right text-blue-800 font-bold tabular-nums">{vPurch}</td>
                            <td className="px-2 py-2 text-right text-amber-800 font-bold tabular-nums">{vRent}</td>
                            <td className="px-2 py-2 text-right text-rose-700 font-bold tabular-nums">{vRetP}</td>
                            <td className="px-2 py-2 text-right text-rose-700 font-bold tabular-nums">{vRetR}</td>
                            <td className="px-2 py-2 text-right font-extrabold text-amber-900 bg-amber-100/60 tabular-nums">{vNetRent}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-2 py-2 text-right font-bold tabular-nums text-blue-800">
                              {materialTab === 'PURCHASE' ? vPurch : materialTab === 'RENTAL_IN' ? vRent : vRetP}
                            </td>
                            <td className="px-2 py-2 text-right font-bold tabular-nums text-rose-700">
                              {materialTab === 'PURCHASE' ? vRetP : materialTab === 'RENTAL_IN' ? vRetR : vRetR}
                            </td>
                            <td className="px-2 py-2 text-right font-extrabold tabular-nums bg-amber-100/50 text-[#01276B]">
                              {materialTab === 'PURCHASE' ? vNetP : materialTab === 'RENTAL_IN' ? vNetRent : vRetAll}
                            </td>
                          </>
                        )}
                        <td className="px-2 py-2 text-right text-slate-600 font-semibold tabular-nums">{vWtPc.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-extrabold text-[#01276B] tabular-nums">{vBalWt.toLocaleString('en-IN')}</td>
                      </tr>
                      {isOpen && vRows.map((r, i) => (
                        <tr key={`${vendorName}-${r.itemName}`} className="bg-white hover:bg-slate-50">
                          <td className="px-3 py-1.5 text-slate-400 text-right">{i + 1}</td>
                          <td className="px-3 py-1.5 pl-6 font-semibold text-slate-800">{r.itemName}</td>
                          {materialTab === 'ALL' ? (
                            <>
                              <td className="px-2 py-1.5 text-right text-blue-700 font-semibold">{r.purchasedQty}</td>
                              <td className="px-2 py-1.5 text-right text-amber-700 font-semibold">{r.rentalInQty}</td>
                              <td className="px-2 py-1.5 text-right text-rose-600">{r.returnedPurchaseQty}</td>
                              <td className="px-2 py-1.5 text-right text-rose-600">{r.returnedRentalQty}</td>
                              <td className="px-2 py-1.5 text-right font-extrabold text-amber-900 bg-amber-50/60">{r.netRentalDue}</td>
                            </>
                          ) : (
                            <>
                              <td className="px-2 py-1.5 text-right text-blue-700 font-semibold">
                                {materialTab === 'PURCHASE' ? r.purchasedQty : materialTab === 'RENTAL_IN' ? r.rentalInQty : r.returnedPurchaseQty}
                              </td>
                              <td className="px-2 py-1.5 text-right text-rose-600">
                                {materialTab === 'PURCHASE' ? r.returnedPurchaseQty : materialTab === 'RENTAL_IN' ? r.returnedRentalQty : r.returnedRentalQty}
                              </td>
                              <td className="px-2 py-1.5 text-right font-extrabold text-[#01276B] bg-amber-50/50">
                                {materialTab === 'PURCHASE' ? r.netPurchased : materialTab === 'RENTAL_IN' ? r.netRentalDue : r.totalReturned}
                              </td>
                            </>
                          )}
                          <td className="px-2 py-1.5 text-right text-slate-600">{r.unitWeightKg.toFixed(2)}</td>
                          <td className="px-3 py-1.5 text-right font-bold">{r.netTotalWt.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Challan History Table (click chevron to expand item-level challan details) */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden">
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 text-xs font-bold text-[#01276B] uppercase flex items-center justify-between gap-2">
          <span>Detailed Vendor Challan History ({groupedChallans.length} challans &bull; {filteredChallans.length} items) — Click chevron for items</span>
          {groupedChallans.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const allKeys = groupedChallans.map((lines) => `${lines[0].challanNumber}-${lines[0].challanType}-${lines[0].vendorName}`);
                if (expandedChallans.size === allKeys.length) setExpandedChallans(new Set());
                else setExpandedChallans(new Set(allKeys));
              }}
              className="text-[10.5px] font-bold bg-[#01276B]/10 hover:bg-[#01276B]/20 text-[#01276B] px-2.5 py-1 rounded cursor-pointer normal-case"
            >
              {expandedChallans.size === groupedChallans.length ? 'Collapse All' : 'Expand All'}
            </button>
          )}
        </div>
        <div className="overflow-x-auto max-h-[55vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#2c4762] text-white uppercase text-[10px] font-bold z-10">
              <tr>
                <th className="px-2 py-2 w-8"></th>
                <th className="px-3 py-2">Challan No</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Vendor</th>
                <th className="px-2 py-2 text-right">Total Qty / Wt</th>
                <th className="px-2 py-2 text-right">Est. Val / Kata Wt</th>
                <th className="px-3 py-2 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {groupedChallans.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No vendor challans found for the selected year/date range.</td></tr>
              ) : (
                groupedChallans.map((lines, idx) => {
                  const f = lines[0];
                  const rowKey = `${f.challanNumber}-${f.challanType}-${f.vendorName}`;
                  const isOpen = expandedChallans.has(rowKey);
                  const rowFy = getFinancialYearForDate(f.challanDate) || 'UNDATED';
                  const prevFy = idx > 0 ? (getFinancialYearForDate(groupedChallans[idx - 1][0]?.challanDate) || 'UNDATED') : null;
                  const showFyHeader = rowFy !== prevFy;
                  const isYearCollapsed = collapsedYears.has(rowFy);
                  const fyInfo = rowFy === 'UNDATED' ? { label: 'Undated', displayRange: 'No Date Recorded' } : getFinancialYearRange(rowFy);
                  const fyGroupCount = groupedChallans.filter((g) => (getFinancialYearForDate(g[0]?.challanDate) || 'UNDATED') === rowFy).length;
                  const tMeta = TYPE_LABEL[f.challanType] || { label: f.challanType, badge: 'bg-slate-100 text-slate-700' };
                  const totQty = lines.reduce((s, x) => s + n(x.quantity), 0);
                  const totWt = Math.round(
                    lines.reduce((s, x) => s + n(x.quantity) * n(invMap.get(x.inventoryItemId)?.unitWeightKg), 0) * 100
                  ) / 100;
                  const estVal = lines.find((x) => n(x.estimateValue) > 0)?.estimateValue;
                  const estWt = lines.find((x) => n(x.estimateWeight) > 0)?.estimateWeight;
                  const { stdLines: stdShape, ctx } = buildVendorChallanExport(lines, f.challanType, vendors, settings, user, invMap);
                  return (
                    <React.Fragment key={rowKey}>
                      {showFyHeader && (
                        <tr
                          onClick={() => toggleKey(setCollapsedYears, rowFy)}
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
                        onClick={() => toggleKey(setExpandedChallans, rowKey)}
                        className="bg-slate-50/80 hover:bg-blue-50/60 cursor-pointer transition-colors"
                      >
                        <td className="px-2 py-2 text-[#01276B] align-middle">
                          <button
                            type="button"
                            aria-label={isOpen ? 'Collapse challan details' : 'Expand challan details'}
                            className="p-0.5 rounded hover:bg-slate-200/70 cursor-pointer"
                          >
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </button>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-[#01276B] align-top">
                          {f.challanNumber}
                          <div className="text-[10px] font-sans font-semibold text-slate-500">{lines.length} {lines.length === 1 ? 'item' : 'items'}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap align-top">
                          <div>{formatReportDate(f.challanDate)}</div>
                          {getFyLabelForDate(f.challanDate) && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-[#0b2c59] text-[9.5px] font-bold">
                              {getFyLabelForDate(f.challanDate)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 align-top"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tMeta.badge}`}>{tMeta.label}</span></td>
                        <td className="px-3 py-2 font-bold text-[#01276B] align-top">{f.vendorName}</td>
                        <td className="px-2 py-2 text-right align-top whitespace-nowrap">
                          <div className="font-bold text-[#01276B]">{totQty} PCS</div>
                          {totWt > 0 && <div className="text-[10px] text-slate-500">{totWt.toLocaleString('en-IN')} KG</div>}
                        </td>
                        <td className="px-2 py-2 text-right align-top whitespace-nowrap">
                          <div>{estVal ? `₹${n(estVal).toLocaleString('en-IN')}` : '—'}</div>
                          <div className="text-[10px] text-slate-500">{estWt ? `${estWt} KG` : '—'}</div>
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap space-x-1 align-top" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => exportChallanExcel(stdShape, ctx)} className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold cursor-pointer">XL</button>
                          <button type="button" onClick={() => exportChallanPdf(stdShape, ctx)} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 text-[10px] font-bold cursor-pointer"><Printer size={10} /> PDF</button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-white">
                          <td colSpan={8} className="px-3 pb-2.5 pt-1">
                            <div className="ml-6 pl-3 border-l-2 border-[#0b2c59]/30 overflow-x-auto">
                              <table className="w-full text-[11px] border-collapse">
                                <thead>
                                  <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-100">
                                    <th className="py-1 pr-2 text-left w-7">#</th>
                                    <th className="py-1 pr-2 text-left">Item Name</th>
                                    <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                    <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                    <th className="py-1 px-2 text-right">Total Wt (KG)</th>
                                    <th className="py-1 px-2 text-right">Rate (₹)</th>
                                    {canManage && <th className="py-1 pl-2 text-right">Line Actions</th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {lines.map((c, idx) => {
                                    const wtPerPc = n(invMap.get(c.inventoryItemId)?.unitWeightKg);
                                    const lineWt = Math.round(n(c.quantity) * wtPerPc * 100) / 100;
                                    return (
                                      <tr key={c.id}>
                                        <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                        <td className="py-1 pr-2 font-semibold text-slate-800">{c.itemName}</td>
                                        <td className="py-1 px-2 text-right font-bold text-[#01276B]">{c.quantity}</td>
                                        <td className="py-1 px-2 text-right text-slate-600">{wtPerPc > 0 ? wtPerPc.toFixed(2) : '—'}</td>
                                        <td className="py-1 px-2 text-right text-slate-700">{lineWt > 0 ? lineWt.toLocaleString('en-IN') : '—'}</td>
                                        <td className="py-1 px-2 text-right text-slate-600">₹{n(c.ratePerUnit).toFixed(2)}</td>
                                        {canManage && (
                                          <td className="py-1 pl-2 text-right whitespace-nowrap space-x-1">
                                            <button type="button" onClick={() => setEditingRow({ ...c })} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[#01276B] border border-slate-300 text-[10px] font-bold cursor-pointer"><Edit2 size={10} /> Edit</button>
                                            <button type="button" onClick={() => handleDeleteRow(c)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-bold cursor-pointer"><Trash2 size={10} /> Del</button>
                                          </td>
                                        )}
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
              <label className="block">
                <span className="font-bold">Kata Wt (KG)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingRow.estimateWeight ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (String(editingRow.challanType || '').toUpperCase() === 'RENTAL_IN') {
                      let nextEst = editingRow.estimateValue;
                      if (val === '') {
                        nextEst = '';
                      } else {
                        const wt = Number(val);
                        if (Number.isFinite(wt) && wt >= 0) {
                          nextEst = String(Math.round(wt * 82.6 * 100) / 100);
                        }
                      }
                      setEditingRow({ ...editingRow, estimateWeight: val, estimateValue: nextEst });
                    } else {
                      setEditingRow({ ...editingRow, estimateWeight: val });
                    }
                  }}
                  className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
              <label className="block">
                <span className="font-bold">
                  Estimate Value (₹)
                  {String(editingRow.challanType || '').toUpperCase() === 'RENTAL_IN' && (
                    <span className="ml-1 text-[10px] font-semibold text-blue-700">(Auto: Wt × 82.6)</span>
                  )}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingRow.estimateValue ?? ''}
                  onChange={(e) => setEditingRow({ ...editingRow, estimateValue: e.target.value })}
                  className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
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
