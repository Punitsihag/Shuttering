import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  Truck,
} from 'lucide-react';
import { exportBrandedPdf } from '../../utils/exportUtils';
import { compareChallanNumberDesc } from '../../utils/challanExport';
import FinancialYearDateBar from './FinancialYearDateBar';
import {
  countByFinancialYear,
  formatActivePeriodSubtitle,
  getFinancialYearOptions,
  matchesFyAndDateRange,
} from '../../utils/financialYear';

const PARTY_TABS = [
  { id: 'SCHEDULE', label: 'Balance Schedule', activeClass: 'bg-[#0b2c59] text-white border-[#0b2c59]' },
  { id: 'ISSUE', label: 'Issued Material (IH)', activeClass: 'bg-blue-700 text-white border-blue-700' },
  { id: 'RECEIVE', label: 'Received Material (RH)', activeClass: 'bg-emerald-700 text-white border-emerald-700' },
  { id: 'LOST', label: 'Lost / Damaged', activeClass: 'bg-rose-700 text-white border-rose-700' },
];

function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
}

function n(v) {
  const num = Number(v);
  return Number.isFinite(num) ? num : 0;
}

export default function PartyBalanceSheetView({
  challans: rawChallans = [],
  sites = [],
  parties = [],
  inventory = [],
  onBack,
}) {
  const [fy, setFy] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [partyTab, setPartyTab] = useState('SCHEDULE');
  const [overviewFilter, setOverviewFilter] = useState('ALL');
  const [partyOverviewOpen, setPartyOverviewOpen] = useState(true);
  const [expandedParties, setExpandedParties] = useState(() => new Set());
  const [expandedChallans, setExpandedChallans] = useState(() => new Set());
  const [expandedVehicles, setExpandedVehicles] = useState(() => new Set());

  const fyOptions = useMemo(
    () => getFinancialYearOptions(rawChallans, (c) => c?.challanDate),
    [rawChallans]
  );

  const fyCounts = useMemo(
    () => countByFinancialYear(rawChallans, (c) => c?.challanDate),
    [rawChallans]
  );

  const challans = useMemo(
    () => rawChallans.filter((c) => matchesFyAndDateRange(c?.challanDate, { fy, fromDate, toDate })),
    [rawChallans, fy, fromDate, toDate]
  );

  const activePeriodLabel = formatActivePeriodSubtitle({ fy, fromDate, toDate });

  const toggleKey = (setter, key) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Collect all unique party names from challans, sites, and parties directory
  const partyNames = useMemo(() => {
    const set = new Set();
    for (const c of rawChallans) if (c.partyName) set.add(c.partyName.trim());
    for (const s of sites) if (s.partyName) set.add(s.partyName.trim());
    for (const p of parties) if (p.name) set.add(p.name.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rawChallans, sites, parties]);

  const [selectedParty, setSelectedParty] = useState(() => partyNames[0] || '');

  const effectiveParty = partyNames.includes(selectedParty) ? selectedParty : (partyNames[0] || '');

  const invMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory) m.set(i.id, i);
    return m;
  }, [inventory]);

  const siteMap = useMemo(() => {
    const m = new Map();
    for (const s of sites) m.set(s.id, s);
    return m;
  }, [sites]);

  // Build exact VEE KAY CONSTRUCTION style balance matrix live from challans!
  const matrix = useMemo(() => {
    if (!effectiveParty) return null;
    const pLower = effectiveParty.toLowerCase();
    const partyChallans = challans.filter((c) => String(c.partyName || '').trim().toLowerCase() === pLower);

    // Group items issued to this party
    const itemMap = new Map();
    const ensureItem = (c) => {
      const key = String(c.inventoryItemId || c.itemName);
      if (!itemMap.has(key)) {
        const inv = invMap.get(c.inventoryItemId);
        itemMap.set(key, {
          key,
          itemName: c.itemName || inv?.itemName || 'Item',
          wtPerPc: n(inv?.unitWeightKg),
          issuedQty: 0,
        });
      }
      return itemMap.get(key);
    };

    const issues = partyChallans.filter((c) => c.type === 'ISSUE' || c.type === 'TRANSFER_IN');
    const returns = partyChallans.filter(
      (c) => c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_OUT' || c.type === 'LOST'
    );

    for (const c of issues) {
      ensureItem(c).issuedQty += n(c.quantity);
    }
    for (const c of returns) {
      ensureItem(c); // include even if returned without prior issue entry
    }

    // Group return challans chronologically by challanNumber + date
    const retGroupMap = new Map();
    for (const c of returns) {
      const gKey = `${c.challanDate || ''}::${c.challanNumber || c.id}`;
      if (!retGroupMap.has(gKey)) {
        const site = siteMap.get(c.siteId);
        retGroupMap.set(gKey, {
          key: gKey,
          challanDate: c.challanDate || '',
          challanNumber: c.challanNumber || '',
          location: c.siteName || site?.siteName || '',
          transporter: c.transporterName || '',
          vehicleNo: c.vehicleNo || '',
          driverName: c.transporterName || '',
          driverMobile: c.driverMobile || '',
          builtyNo: c.ewayBillNo || 'NA',
          kataWeight: n(c.estimateWeight),
          itemsReturned: new Map(),
        });
      }
      const grp = retGroupMap.get(gKey);
      const iKey = String(c.inventoryItemId || c.itemName);
      grp.itemsReturned.set(iKey, (grp.itemsReturned.get(iKey) || 0) + n(c.quantity));
      if (!grp.kataWeight && n(c.estimateWeight) > 0) grp.kataWeight = n(c.estimateWeight);
    }

    const retCols = Array.from(retGroupMap.values()).sort((a, b) =>
      String(a.challanDate).localeCompare(String(b.challanDate)) ||
      String(a.challanNumber).localeCompare(String(b.challanNumber))
    );

    const q = search.trim().toLowerCase();
    const rawItems = Array.from(itemMap.values()).filter(
      (it) => !q || it.itemName.toLowerCase().includes(q)
    );

    let totalIssuedQty = 0;
    let totalIssuedWt = 0;
    let finalPendingQty = 0;
    let finalPendingWt = 0;

    const rows = rawItems.map((it) => {
      const startWt = it.issuedQty * it.wtPerPc;
      let runningBal = it.issuedQty;
      const steps = retCols.map((col) => {
        const retQty = col.itemsReturned.get(it.key) || 0;
        const retWt = retQty * it.wtPerPc;
        runningBal = Math.max(0, runningBal - retQty);
        const balWt = runningBal * it.wtPerPc;
        return { retQty, retWt, balQty: runningBal, balWt };
      });
      totalIssuedQty += it.issuedQty;
      totalIssuedWt += startWt;
      finalPendingQty += runningBal;
      finalPendingWt += runningBal * it.wtPerPc;
      return { ...it, startWt, steps, finalBalQty: runningBal, finalBalWt: runningBal * it.wtPerPc };
    });

    // Column totals
    const colTotals = retCols.map((_, cIdx) => ({
      retQty: rows.reduce((s, r) => s + r.steps[cIdx].retQty, 0),
      retWt: rows.reduce((s, r) => s + r.steps[cIdx].retWt, 0),
      balQty: rows.reduce((s, r) => s + r.steps[cIdx].balQty, 0),
      balWt: rows.reduce((s, r) => s + r.steps[cIdx].balWt, 0),
    }));

    const totalReturnedWt = totalIssuedWt - finalPendingWt;
    const totalKataWeight = retCols.reduce((s, c) => s + (c.kataWeight || 0), 0);
    const totalWtPerPc = Math.round(rows.reduce((s, r) => s + n(r.wtPerPc), 0) * 100) / 100;

    return {
      partyName: effectiveParty,
      rows,
      retCols,
      colTotals,
      totalIssuedQty,
      totalIssuedWt,
      totalWtPerPc,
      totalReturnedWt: Math.max(0, totalReturnedWt),
      finalPendingQty,
      finalPendingWt,
      totalKataWeight,
      issueCount: new Set(issues.map((c) => c.challanNumber)).size,
      returnCount: retCols.length,
    };
  }, [effectiveParty, challans, invMap, siteMap, search]);

  // All-parties holding overview (shows how much item every party currently holds)
  const partyOverview = useMemo(() => {
    const pMap = new Map();
    for (const pName of partyNames) {
      pMap.set(pName.toLowerCase(), {
        partyName: pName,
        items: new Map(),
        issueChallanSet: new Set(),
        returnChallanSet: new Set(),
        kataWeight: 0,
      });
    }
    const kataSeen = new Set();
    for (const c of challans) {
      const pName = String(c.partyName || '').trim();
      if (!pName) continue;
      const pKey = pName.toLowerCase();
      if (!pMap.has(pKey)) {
        pMap.set(pKey, {
          partyName: pName,
          items: new Map(),
          issueChallanSet: new Set(),
          returnChallanSet: new Set(),
          kataWeight: 0,
        });
      }
      const entry = pMap.get(pKey);
      const iKey = String(c.inventoryItemId || c.itemName);
      const inv = invMap.get(c.inventoryItemId);
      if (!entry.items.has(iKey)) {
        entry.items.set(iKey, {
          key: iKey,
          itemName: c.itemName || inv?.itemName || 'Item',
          wtPerPc: n(inv?.unitWeightKg),
          issuedQty: 0,
          returnedQty: 0,
        });
      }
      const it = entry.items.get(iKey);
      const q = n(c.quantity);
      if (c.type === 'ISSUE' || c.type === 'TRANSFER_IN') {
        it.issuedQty += q;
        entry.issueChallanSet.add(c.challanNumber || c.id);
      } else if (c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_OUT' || c.type === 'LOST') {
        it.returnedQty += q;
        entry.returnChallanSet.add(c.challanNumber || c.id);
        const kKey = `${pKey}::${c.challanDate || ''}::${c.challanNumber || c.id}`;
        if (!kataSeen.has(kKey) && n(c.estimateWeight) > 0) {
          kataSeen.add(kKey);
          entry.kataWeight += n(c.estimateWeight);
        }
      }
    }
    return Array.from(pMap.values()).map((entry) => {
      const itemList = Array.from(entry.items.values()).map((it) => {
        const pendingQty = Math.max(0, it.issuedQty - it.returnedQty);
        return {
          ...it,
          pendingQty,
          issuedWt: it.issuedQty * it.wtPerPc,
          returnedWt: it.returnedQty * it.wtPerPc,
          pendingWt: pendingQty * it.wtPerPc,
        };
      }).sort((a, b) => a.itemName.localeCompare(b.itemName));

      const issuedQty = itemList.reduce((s, x) => s + x.issuedQty, 0);
      const returnedQty = itemList.reduce((s, x) => s + x.returnedQty, 0);
      const pendingQty = itemList.reduce((s, x) => s + x.pendingQty, 0);
      const issuedWt = itemList.reduce((s, x) => s + x.issuedWt, 0);
      const returnedWt = itemList.reduce((s, x) => s + x.returnedWt, 0);
      const pendingWt = itemList.reduce((s, x) => s + x.pendingWt, 0);
      const activeItemCount = itemList.filter((x) => x.pendingQty > 0).length;

      return {
        partyName: entry.partyName,
        itemList,
        itemCount: itemList.length,
        activeItemCount,
        issueCount: entry.issueChallanSet.size,
        returnCount: entry.returnChallanSet.size,
        issuedQty,
        returnedQty,
        pendingQty,
        issuedWt,
        returnedWt,
        pendingWt,
        kataWeight: entry.kataWeight,
      };
    }).sort((a, b) => a.partyName.localeCompare(b.partyName));
  }, [partyNames, challans, invMap]);

  // All Issue & Receive challans grouped once per challan for selected party
  const selectedPartyChallans = useMemo(() => {
    if (!effectiveParty) return [];
    const pLower = effectiveParty.toLowerCase();
    const q = search.trim().toLowerCase();
    const groups = new Map();
    for (const c of challans) {
      if (String(c.partyName || '').trim().toLowerCase() !== pLower) continue;
      if (q && !`${c.itemName || ''} ${c.challanNumber || ''} ${c.vehicleNo || ''} ${c.siteName || ''}`.toLowerCase().includes(q)) continue;
      const gKey = `${c.type || ''}::${c.challanNumber || c.id}::${c.challanDate || ''}`;
      if (!groups.has(gKey)) groups.set(gKey, { key: gKey, lines: [] });
      groups.get(gKey).lines.push(c);
    }
    return Array.from(groups.values())
      .map(({ key, lines }) => {
        const f = lines[0];
        const site = siteMap.get(f.siteId);
        const totalQty = lines.reduce((s, x) => s + n(x.quantity), 0);
        const totalWt = Math.round(
          lines.reduce((s, x) => s + n(x.quantity) * n(invMap.get(x.inventoryItemId)?.unitWeightKg), 0) * 100
        ) / 100;
        const kataWt = lines.find((x) => n(x.estimateWeight) > 0)?.estimateWeight || 0;
        const estVal = lines.find((x) => n(x.estimateValue) > 0)?.estimateValue || 0;
        return {
          key,
          challanNumber: f.challanNumber || '—',
          challanDate: f.challanDate || '',
          type: f.type || 'ISSUE',
          siteName: f.siteName || site?.siteName || '',
          vehicleNo: f.vehicleNo || '',
          driverName: f.transporterName || '',
          driverMobile: f.driverMobile || '',
          ewayBillNo: f.ewayBillNo || '',
          totalQty,
          totalWt,
          kataWt: n(kataWt),
          estVal: n(estVal),
          lines,
        };
      })
      .sort((a, b) => compareChallanNumberDesc(a.challanNumber, b.challanNumber));
  }, [effectiveParty, challans, invMap, siteMap, search]);

  const filteredPartyOverview = useMemo(() => {
    if (overviewFilter === 'PENDING') return partyOverview.filter((p) => p.pendingQty > 0);
    if (overviewFilter === 'CLEARED') return partyOverview.filter((p) => p.pendingQty === 0 && p.issuedQty > 0);
    return partyOverview;
  }, [partyOverview, overviewFilter]);

  const partyTabCounts = useMemo(() => {
    const issueCount = selectedPartyChallans.filter((c) => c.type === 'ISSUE' || c.type === 'TRANSFER_IN').length;
    const recvCount = selectedPartyChallans.filter((c) => c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_OUT').length;
    const lostCount = selectedPartyChallans.filter((c) => c.type === 'LOST').length;
    return {
      SCHEDULE: selectedPartyChallans.length,
      ISSUE: issueCount,
      RECEIVE: recvCount,
      LOST: lostCount,
    };
  }, [selectedPartyChallans]);

  const activeTabChallans = useMemo(() => {
    if (partyTab === 'ISSUE') return selectedPartyChallans.filter((c) => c.type === 'ISSUE' || c.type === 'TRANSFER_IN');
    if (partyTab === 'RECEIVE') return selectedPartyChallans.filter((c) => c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS' || c.type === 'TRANSFER_OUT');
    if (partyTab === 'LOST') return selectedPartyChallans.filter((c) => c.type === 'LOST');
    return selectedPartyChallans;
  }, [selectedPartyChallans, partyTab]);

  const retColsDesc = useMemo(() => {
    if (!matrix?.retCols) return [];
    return [...matrix.retCols].sort((a, b) => compareChallanNumberDesc(a.challanNumber, b.challanNumber));
  }, [matrix]);

  const handleExportExcel = async () => {
    if (!matrix) return;
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = 'SKYWINN SCAFFOLDING AND SHUTTERING CHANDIGARH';
    const ws = wb.addWorksheet(matrix.partyName.replace(/[\\/*?:[\]]/g, '-').slice(0, 28) || 'Balance Sheet');

    const totalCols = 5 + matrix.retCols.length * 4;
    ws.mergeCells(1, 1, 1, Math.max(5, totalCols));
    ws.getCell(1, 1).value = `SKYWINN SCAFFOLDING AND SHUTTERING CHANDIGARH — ${matrix.partyName.toUpperCase()} BALANCE SHEET`;
    ws.getCell(1, 1).font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getCell(1, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    ws.getRow(1).height = 26;

    const totalReturnedQty = Math.max(0, matrix.totalIssuedQty - matrix.finalPendingQty);
    ws.getCell(2, 1).value = 'TOTAL DISPATCH';
    ws.getCell(2, 2).value = `${matrix.totalIssuedQty.toLocaleString('en-IN')} PCS`;
    ws.getCell(2, 3).value = `${Math.round(matrix.totalIssuedWt).toLocaleString('en-IN')} KG`;
    ws.getCell(2, 4).value = 'TOTAL RETURNED';
    ws.getCell(2, 5).value = `${totalReturnedQty.toLocaleString('en-IN')} PCS | ${Math.round(matrix.totalReturnedWt).toLocaleString('en-IN')} KG`;
    ws.getCell(3, 1).value = 'PENDING MATERIAL';
    ws.getCell(3, 2).value = `${matrix.finalPendingQty.toLocaleString('en-IN')} PCS`;
    ws.getCell(3, 3).value = `${Math.round(matrix.finalPendingWt).toLocaleString('en-IN')} KG`;
    ws.getCell(3, 4).value = 'TOTAL KATA WT';
    ws.getCell(3, 5).value = `${Math.round(matrix.totalKataWeight).toLocaleString('en-IN')} KG`;
    ws.getRow(2).font = { bold: true, color: { argb: 'FF0D2C54' } };
    ws.getRow(3).font = { bold: true, color: { argb: 'FFB91C1C' } };

    // Row 5: Headers (including final summary PCS & WT columns)
    const headers = ['S.NO', 'ITEM', 'ISSUED QTY (PCS)', 'WT PER PC', 'ISSUED WT (KG)'];
    for (const col of matrix.retCols) {
      headers.push(fmtDateShort(col.challanDate), 'RETURN WT', 'BALANCE', 'BALANCE WT');
    }
    headers.push('TOTAL RET QTY (PCS)', 'TOTAL RET WT (KG)', 'PENDING QTY (PCS)', 'PENDING WT (KG)');
    const sumStartCol = 6 + matrix.retCols.length * 4;
    const hRow = ws.getRow(5);
    hRow.height = 28;
    headers.forEach((h, i) => {
      const c = hRow.getCell(i + 1);
      c.value = h;
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i + 1 >= sumStartCol ? 'FF0B2C59' : 'FFDCE6F1' } };
      c.font = { bold: true, size: 9, color: { argb: i + 1 >= sumStartCol ? 'FFFFFFFF' : 'FF0D2C54' } };
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      c.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
    });

    // Data rows with live formulas
    matrix.rows.forEach((r, idx) => {
      const rn = 6 + idx;
      const exRow = ws.getRow(rn);
      exRow.getCell(1).value = idx + 1;
      exRow.getCell(2).value = r.itemName;
      exRow.getCell(3).value = r.issuedQty;
      exRow.getCell(4).value = r.wtPerPc;
      exRow.getCell(5).value = { formula: `C${rn}*D${rn}`, result: r.startWt };
      r.steps.forEach((st, ci) => {
        const base = 6 + ci * 4;
        const prevBalLet = ws.getColumn(ci === 0 ? 3 : base - 2).letter;
        const retLet = ws.getColumn(base).letter;
        const balLet = ws.getColumn(base + 2).letter;
        exRow.getCell(base).value = st.retQty;
        exRow.getCell(base + 1).value = { formula: `${retLet}${rn}*D${rn}`, result: st.retWt };
        exRow.getCell(base + 2).value = { formula: `MAX(0,${prevBalLet}${rn}-${retLet}${rn})`, result: st.balQty };
        exRow.getCell(base + 3).value = { formula: `${balLet}${rn}*D${rn}`, result: st.balWt };
      });
      const retQty = Math.max(0, r.issuedQty - r.finalBalQty);
      const retWt = Math.round(retQty * r.wtPerPc * 100) / 100;
      const pendQtyFormula = matrix.retCols.length > 0
        ? `MAX(0,C${rn}-(${matrix.retCols.map((_, ci) => `${ws.getColumn(6 + ci * 4).letter}${rn}`).join('+')}))`
        : `C${rn}`;
      const retQtyFormula = matrix.retCols.length > 0
        ? matrix.retCols.map((_, ci) => `${ws.getColumn(6 + ci * 4).letter}${rn}`).join('+')
        : '0';
      const retQtyLet = ws.getColumn(sumStartCol).letter;
      const pendQtyLet = ws.getColumn(sumStartCol + 2).letter;
      exRow.getCell(sumStartCol).value = { formula: retQtyFormula, result: retQty };
      exRow.getCell(sumStartCol + 1).value = { formula: `${retQtyLet}${rn}*D${rn}`, result: retWt };
      exRow.getCell(sumStartCol + 2).value = { formula: pendQtyFormula, result: r.finalBalQty };
      exRow.getCell(sumStartCol + 3).value = { formula: `${pendQtyLet}${rn}*D${rn}`, result: r.finalBalWt };
    });

    const totRowNum = 6 + matrix.rows.length;
    const totalWtPerPc = Math.round(matrix.rows.reduce((s, r) => s + Number(r.wtPerPc || 0), 0) * 100) / 100;
    const tRow = ws.getRow(totRowNum);
    tRow.font = { bold: true };
    tRow.getCell(1).value = 'TOTAL';
    tRow.getCell(2).value = 'PCS / KG';
    tRow.getCell(3).value = { formula: `SUM(C6:C${Math.max(6, totRowNum - 1)})`, result: matrix.totalIssuedQty };
    tRow.getCell(4).value = { formula: `SUM(D6:D${Math.max(6, totRowNum - 1)})`, result: totalWtPerPc };
    tRow.getCell(5).value = { formula: `SUM(E6:E${Math.max(6, totRowNum - 1)})`, result: matrix.totalIssuedWt };
    matrix.colTotals.forEach((ct, ci) => {
      const base = 6 + ci * 4;
      for (let off = 0; off < 4; off += 1) {
        const letName = ws.getColumn(base + off).letter;
        const val = off === 0 ? ct.retQty : off === 1 ? ct.retWt : off === 2 ? ct.balQty : ct.balWt;
        tRow.getCell(base + off).value = { formula: `SUM(${letName}6:${letName}${Math.max(6, totRowNum - 1)})`, result: val };
      }
    });
    const sumVals = [totalReturnedQty, matrix.totalReturnedWt, matrix.finalPendingQty, matrix.finalPendingWt];
    sumVals.forEach((val, off) => {
      const letName = ws.getColumn(sumStartCol + off).letter;
      tRow.getCell(sumStartCol + off).value = { formula: `SUM(${letName}6:${letName}${Math.max(6, totRowNum - 1)})`, result: val };
    });
    for (let c = 1; c <= sumStartCol + 3; c += 1) {
      const cell = tRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0ECFF' } };
      cell.border = { top: { style: 'medium' }, bottom: { style: 'medium' }, left: { style: 'thin' }, right: { style: 'thin' } };
    }

    // Metadata footer rows matching Excel template
    const metaFields = [
      ['LOCATION', (c) => c.location],
      ['CH NO.', (c) => c.challanNumber],
      ['NAME OF TPT', (c) => c.transporter],
      ['VEHICLE NO.', (c) => c.vehicleNo],
      ['DRIVER NAME', (c) => c.driverName],
      ['MOB NO.', (c) => c.driverMobile],
      ['BUILTY / E-WAY', (c) => c.builtyNo],
      ['WEIGHT (KANTA PARCHI)', (c) => (c.kataWeight > 0 ? `${c.kataWeight} KGS` : '')],
    ];
    metaFields.forEach(([label, getter], mIdx) => {
      const rn = totRowNum + 1 + mIdx;
      matrix.retCols.forEach((col, ci) => {
        const base = 6 + ci * 4;
        ws.getCell(rn, base).value = label;
        ws.getCell(rn, base).font = { bold: true, size: 8.5 };
        ws.getCell(rn, base + 1).value = getter(col);
      });
    });

    ws.columns = [
      { width: 7 }, { width: 28 }, { width: 14 }, { width: 11 }, { width: 14 },
      ...Array.from({ length: matrix.retCols.length * 4 }, () => ({ width: 13 })),
      { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 },
    ];

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SKYWINN-BALANCE-SHEET-${matrix.partyName.replace(/\s+/g, '_')}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPdf = () => {
    if (!matrix) return;
    const totalReturnedQty = Math.max(0, matrix.totalIssuedQty - matrix.finalPendingQty);
    const totalWtPerPc = matrix.rows.reduce((s, r) => s + Number(r.wtPerPc || 0), 0);
    const bodyRows = matrix.rows.map((r, idx) => {
      const retQty = Math.max(0, r.issuedQty - r.finalBalQty);
      const retWt = retQty * r.wtPerPc;
      return [
        idx + 1,
        r.itemName,
        r.issuedQty,
        r.wtPerPc,
        r.startWt.toFixed(1),
        retQty,
        retWt.toFixed(1),
        r.finalBalQty,
        r.finalBalWt.toFixed(1),
      ];
    });
    bodyRows.push([
      '',
      'TOTAL (PCS / KG)',
      matrix.totalIssuedQty,
      totalWtPerPc.toFixed(2),
      matrix.totalIssuedWt.toFixed(1),
      totalReturnedQty,
      matrix.totalReturnedWt.toFixed(1),
      matrix.finalPendingQty,
      matrix.finalPendingWt.toFixed(1),
    ]);
    exportBrandedPdf(
      `${matrix.partyName} — Balance Sheet | Issued: ${matrix.totalIssuedQty} PCS (${Math.round(matrix.totalIssuedWt)} KG) | Returned: ${totalReturnedQty} PCS (${Math.round(matrix.totalReturnedWt)} KG) | Pending: ${matrix.finalPendingQty} PCS (${Math.round(matrix.finalPendingWt)} KG)${matrix.totalKataWeight > 0 ? ` | Kata Wt: ${Math.round(matrix.totalKataWeight)} KG` : ''}`,
      ['#', 'Item', 'Issued Qty (PCS)', 'Wt/Pc', 'Issued Wt (KG)', 'Returned Qty (PCS)', 'Returned Wt (KG)', 'Pending Qty (PCS)', 'Pending Wt (KG)'],
      bodyRows,
      { landscape: true }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#1261d4] hover:bg-[#0e4ead] text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-[24px] font-extrabold text-[#0d2c54] flex items-center gap-2">
              <FileSpreadsheet size={22} className="text-[#1261d4]" />
              Party Balance Sheet
            </h1>
            <p className="text-xs text-slate-500">
              Auto-updated live whenever any Issue or Receive challan is added, edited, or deleted
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={effectiveParty}
            onChange={(e) => setSelectedParty(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-[#0d2c54] bg-white min-w-[210px]"
          >
            {partyNames.length === 0 ? (
              <option value="">No parties yet</option>
            ) : (
              partyNames.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))
            )}
          </select>

          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Filter item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm bg-white w-40"
            />
          </div>

          <button
            type="button"
            disabled={!matrix}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            <Download size={13} /> Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={!matrix}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b2c59] hover:bg-[#082447] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            <Printer size={13} /> PDF
          </button>
        </div>
      </div>

      <FinancialYearDateBar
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

      <div className="text-[11px] font-semibold text-slate-600 -mt-2 flex flex-wrap items-center gap-2">
        <span>Showing: <b className="text-[#0b2c59]">{activePeriodLabel}</b></span>
        <span className="text-slate-400">•</span>
        <span>{challans.length} challan line(s) matched</span>
      </div>

      {/* All Parties Item Holding Overview (collapsible with ChevronDown) */}
      {partyOverview.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="w-full px-4 py-2.5 bg-[#0b2c59] text-white text-xs font-bold uppercase flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPartyOverviewOpen((v) => !v)}
              className="flex items-center gap-2 cursor-pointer"
            >
              {partyOverviewOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              All Parties — Items Currently Held ({filteredPartyOverview.length} / {partyOverview.length} parties)
            </button>
            <div className="flex items-center gap-1.5 normal-case">
              {[
                ['ALL', 'All'],
                ['PENDING', 'Pending Only'],
                ['CLEARED', 'Cleared'],
              ].map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOverviewFilter(id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold cursor-pointer transition-colors ${
                    overviewFilter === id
                      ? 'bg-white text-[#0b2c59]'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {partyOverviewOpen && (
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 text-[#0d2c54] font-bold border-b border-slate-200 z-10">
                  <tr>
                    <th className="px-2 py-2 w-8"></th>
                    <th className="px-3 py-2">Party Name</th>
                    <th className="px-2 py-2 text-center">Challans (IH / RH)</th>
                    <th className="px-2 py-2 text-right">Issued (PCS / KG)</th>
                    <th className="px-2 py-2 text-right">Returned (PCS / KG)</th>
                    <th className="px-2 py-2 text-right bg-red-50 text-red-900">Party Has (PCS / KG)</th>
                    <th className="px-3 py-2 text-right">Schedule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPartyOverview.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-400">No parties match this filter.</td></tr>
                  ) : filteredPartyOverview.map((po) => {
                    const isOpen = expandedParties.has(po.partyName);
                    const isSelected = po.partyName === effectiveParty;
                    return (
                      <React.Fragment key={po.partyName}>
                        <tr
                          onClick={() => toggleKey(setExpandedParties, po.partyName)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50/70 hover:bg-blue-100/60' : 'hover:bg-slate-50'}`}
                        >
                          <td className="px-2 py-2 text-[#0d2c54]">
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </td>
                          <td className="px-3 py-2 font-bold text-[#0d2c54]">
                            {po.partyName}
                            <div className="text-[10.5px] font-normal text-slate-500">
                              {po.activeItemCount} active {po.activeItemCount === 1 ? 'item' : 'items'} held ({po.itemCount} total)
                            </div>
                          </td>
                          <td className="px-2 py-2 text-center text-slate-600 tabular-nums">
                            {po.issueCount} / {po.returnCount}
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums">
                            <div className="font-semibold text-[#0d2c54]">{po.issuedQty.toLocaleString('en-IN')} PCS</div>
                            <div className="text-[10px] text-slate-500">{Math.round(po.issuedWt).toLocaleString('en-IN')} KG</div>
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums">
                            <div className="font-semibold text-emerald-700">{po.returnedQty.toLocaleString('en-IN')} PCS</div>
                            <div className="text-[10px] text-slate-500">{Math.round(po.returnedWt).toLocaleString('en-IN')} KG</div>
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums bg-red-50/50">
                            <div className="font-extrabold text-red-700">{po.pendingQty.toLocaleString('en-IN')} PCS</div>
                            <div className="text-[10px] text-red-800/80">{Math.round(po.pendingWt).toLocaleString('en-IN')} KG</div>
                          </td>
                          <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setSelectedParty(po.partyName)}
                              className={`px-2.5 py-1 rounded text-[10.5px] font-bold cursor-pointer ${isSelected ? 'bg-[#0b2c59] text-white' : 'bg-blue-50 hover:bg-blue-100 text-[#1261d4] border border-blue-200'}`}
                            >
                              {isSelected ? 'Viewing' : 'Open'}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={7} className="px-4 py-2.5">
                              {po.itemList.length === 0 ? (
                                <div className="text-xs text-slate-400 pl-4">No items issued to {po.partyName} yet.</div>
                              ) : (
                                <div className="ml-4 pl-3 border-l-2 border-[#1261d4]/40 overflow-x-auto">
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                        <th className="py-1 pr-2 text-left w-7">#</th>
                                        <th className="py-1 pr-2 text-left">Item Name</th>
                                        <th className="py-1 px-2 text-right">Issued (PCS)</th>
                                        <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                        <th className="py-1 px-2 text-right">Returned (PCS)</th>
                                        <th className="py-1 px-2 text-right">Party Has (PCS)</th>
                                        <th className="py-1 pl-2 text-right">Pending Wt (KG)</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {po.itemList.map((it, idx) => (
                                        <tr key={it.key}>
                                          <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                          <td className="py-1 pr-2 font-semibold text-slate-800">{it.itemName}</td>
                                          <td className="py-1 px-2 text-right tabular-nums">{it.issuedQty}</td>
                                          <td className="py-1 px-2 text-right tabular-nums text-slate-600">{it.wtPerPc.toFixed(2)}</td>
                                          <td className="py-1 px-2 text-right tabular-nums text-emerald-700">{it.returnedQty}</td>
                                          <td className={`py-1 px-2 text-right tabular-nums font-bold ${it.pendingQty > 0 ? 'text-red-700' : 'text-slate-400'}`}>{it.pendingQty}</td>
                                          <td className="py-1 pl-2 text-right tabular-nums font-semibold text-[#0d2c54]">{it.pendingWt.toFixed(1)}</td>
                                        </tr>
                                      ))}
                                      <tr className="bg-blue-50/70 font-extrabold text-[#0d2c54] border-t border-slate-200">
                                        <td className="py-1 pr-2" colSpan={2}>TOTAL</td>
                                        <td className="py-1 px-2 text-right tabular-nums">{po.issuedQty}</td>
                                        <td className="py-1 px-2 text-right tabular-nums">{po.itemList.reduce((s, x) => s + x.wtPerPc, 0).toFixed(2)}</td>
                                        <td className="py-1 px-2 text-right tabular-nums text-emerald-700">{po.returnedQty}</td>
                                        <td className="py-1 px-2 text-right tabular-nums text-red-700">{po.pendingQty}</td>
                                        <td className="py-1 pl-2 text-right tabular-nums">{po.pendingWt.toFixed(1)}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!matrix ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Add a Party and Issue/Receive challans to generate live Balance Sheets automatically.
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-blue-700 uppercase">Total Dispatch</div>
              <div className="text-xl font-extrabold text-[#0d2c54] mt-0.5 tabular-nums">
                {Math.round(matrix.totalIssuedWt).toLocaleString('en-IN')} KG
              </div>
              <div className="text-[11px] text-slate-600">{matrix.totalIssuedQty.toLocaleString('en-IN')} PCS ({matrix.issueCount} challans)</div>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-emerald-700 uppercase">Returned Material</div>
              <div className="text-xl font-extrabold text-emerald-900 mt-0.5 tabular-nums">
                {Math.round(matrix.totalReturnedWt).toLocaleString('en-IN')} KG
              </div>
              <div className="text-[11px] text-slate-600">{matrix.returnCount} return vehicle(s)</div>
            </div>
            <div className="bg-red-50/70 border border-red-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-red-700 uppercase">Pending Material</div>
              <div className="text-xl font-extrabold text-red-800 mt-0.5 tabular-nums">
                {Math.round(matrix.finalPendingWt).toLocaleString('en-IN')} KG
              </div>
              <div className="text-[11px] text-slate-600">{matrix.finalPendingQty.toLocaleString('en-IN')} PCS remaining</div>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-amber-800 uppercase">Total Kata Parchi Wt</div>
              <div className="text-xl font-extrabold text-amber-900 mt-0.5 tabular-nums">
                {Math.round(matrix.totalKataWeight).toLocaleString('en-IN')} KG
              </div>
              <div className="text-[11px] text-slate-600">Across recorded returns</div>
            </div>
          </div>

          {/* Separate Movement Tabs (never mix Issued / Received / Lost challans) */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
            {PARTY_TABS.map((tab) => {
              const active = partyTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPartyTab(tab.id);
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
                    {partyTabCounts[tab.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Excel-style Balance Matrix (shown on Balance Schedule tab) */}
          {partyTab === 'SCHEDULE' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#0b2c59] text-white px-4 py-2.5 text-sm font-bold flex items-center justify-between">
              <span>{matrix.partyName.toUpperCase()} — DISPATCH &amp; RETURN BALANCE SCHEDULE</span>
              <span className="text-xs font-normal text-sky-200">Scroll right to see all return challans →</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11.5px] whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-100 text-[#0d2c54] font-bold border-b border-slate-300">
                    <th className="px-2.5 py-2 border-r border-slate-200">S.NO</th>
                    <th className="px-2.5 py-2 border-r border-slate-200 min-w-[180px]">ITEM</th>
                    <th className="px-2.5 py-2 border-r border-slate-200 text-right">QTY</th>
                    <th className="px-2.5 py-2 border-r border-slate-200 text-right">WT/PC</th>
                    <th className="px-2.5 py-2 border-r border-slate-300 text-right">TOTAL WT</th>
                    {matrix.retCols.map((col) => (
                      <React.Fragment key={col.key}>
                        <th className="px-2.5 py-2 bg-emerald-50 text-emerald-900 border-r border-slate-200 text-right">
                          {fmtDateShort(col.challanDate)}
                        </th>
                        <th className="px-2.5 py-2 bg-emerald-50 text-emerald-900 border-r border-slate-200 text-right">RET WT</th>
                        <th className="px-2.5 py-2 bg-amber-50 text-amber-900 border-r border-slate-200 text-right">BALANCE</th>
                        <th className="px-2.5 py-2 bg-amber-50 text-amber-900 border-r border-slate-300 text-right">BAL WT</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrix.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5 + matrix.retCols.length * 4} className="py-10 text-center text-slate-400">
                        No challan items recorded for {matrix.partyName} yet.
                      </td>
                    </tr>
                  ) : (
                    matrix.rows.map((r, idx) => (
                      <tr key={r.key} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 border-r border-slate-200 text-slate-500">{idx + 1}</td>
                        <td className="px-2.5 py-1.5 border-r border-slate-200 font-semibold text-[#0d2c54]">{r.itemName}</td>
                        <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-bold tabular-nums">{r.issuedQty}</td>
                        <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums">{r.wtPerPc}</td>
                        <td className="px-2.5 py-1.5 border-r border-slate-300 text-right font-bold tabular-nums">{r.startWt.toFixed(1)}</td>
                        {r.steps.map((st, ci) => (
                          <React.Fragment key={ci}>
                            <td className={`px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums ${st.retQty > 0 ? 'font-bold text-emerald-700 bg-emerald-50/40' : 'text-slate-300'}`}>
                              {st.retQty}
                            </td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums text-slate-600">{st.retWt.toFixed(1)}</td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-right font-semibold tabular-nums text-[#0d2c54]">{st.balQty}</td>
                            <td className="px-2.5 py-1.5 border-r border-slate-300 text-right tabular-nums text-slate-700">{st.balWt.toFixed(1)}</td>
                          </React.Fragment>
                        ))}
                      </tr>
                    ))
                  )}

                  {/* TOTAL row */}
                  {matrix.rows.length > 0 && (
                    <tr className="bg-slate-100 font-extrabold text-[#0d2c54] border-t-2 border-slate-300">
                      <td className="px-2.5 py-2 border-r border-slate-200" colSpan={2}>TOTAL</td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums">{matrix.totalIssuedQty}</td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums">{matrix.totalWtPerPc.toFixed(2)}</td>
                      <td className="px-2.5 py-2 border-r border-slate-300 text-right tabular-nums">{matrix.totalIssuedWt.toFixed(1)}</td>
                      {matrix.colTotals.map((ct, ci) => (
                        <React.Fragment key={ci}>
                          <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-emerald-800">{ct.retQty}</td>
                          <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-emerald-800">{ct.retWt.toFixed(1)}</td>
                          <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums">{ct.balQty}</td>
                          <td className="px-2.5 py-2 border-r border-slate-300 text-right tabular-nums">{ct.balWt.toFixed(1)}</td>
                        </React.Fragment>
                      ))}
                    </tr>
                  )}

                  {/* Return Challan Metadata Rows (aligned beneath each 4-col return block) */}
                  {matrix.retCols.length > 0 && [
                    ['CH NO.', (c) => c.challanNumber],
                    ['LOCATION', (c) => c.location],
                    ['VEHICLE NO.', (c) => c.vehicleNo],
                    ['DRIVER / TPT', (c) => c.driverName],
                    ['MOB NO.', (c) => c.driverMobile],
                    ['KANTA PARCHI WT', (c) => (c.kataWeight > 0 ? `${c.kataWeight} KGS` : '—')],
                  ].map(([lbl, getter]) => (
                    <tr key={lbl} className="bg-slate-50/70 text-[10.5px]">
                      <td colSpan={5} className="px-2.5 py-1 border-r border-slate-300 font-bold text-slate-500 text-right">
                        {lbl}
                      </td>
                      {matrix.retCols.map((col) => (
                        <td key={col.key} colSpan={4} className="px-2.5 py-1 border-r border-slate-300 font-semibold text-[#0d2c54] text-center">
                          {getter(col) || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Challan Details for Active Tab — Expandable with ChevronDown, Descending Order */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 font-bold text-xs text-[#0d2c54] flex items-center justify-between gap-2">
              <span className="uppercase">
                {matrix.partyName} — {(PARTY_TABS.find((t) => t.id === partyTab)?.label) || 'Challan Details'} ({activeTabChallans.length} challans) — Click chevron for items
              </span>
              {activeTabChallans.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allKeys = activeTabChallans.map((ch) => ch.key);
                    if (expandedChallans.size === allKeys.length) setExpandedChallans(new Set());
                    else setExpandedChallans(new Set(allKeys));
                  }}
                  className="text-[10.5px] font-bold bg-[#0b2c59]/10 hover:bg-[#0b2c59]/20 text-[#0b2c59] px-2.5 py-1 rounded cursor-pointer"
                >
                  {expandedChallans.size === activeTabChallans.length ? 'Collapse All' : 'Expand All'}
                </button>
              )}
            </div>
            <div className="overflow-x-auto max-h-[50vh]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#2c4762] text-white uppercase text-[10px] font-bold z-10">
                  <tr>
                    <th className="px-2 py-2 w-8"></th>
                    <th className="px-3 py-2">Challan No.</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Site / Location</th>
                    <th className="px-2 py-2">Vehicle No.</th>
                    <th className="px-2 py-2 text-right">Total Qty</th>
                    <th className="px-2 py-2 text-right">Total Wt (KG)</th>
                    <th className="px-3 py-2 text-right">Kata Wt (KG)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeTabChallans.length === 0 ? (
                    <tr><td colSpan={9} className="py-8 text-center text-slate-400">No {(PARTY_TABS.find((t) => t.id === partyTab)?.label || 'challans').toLowerCase()} found for {matrix.partyName}.</td></tr>
                  ) : (
                    activeTabChallans.map((ch) => {
                      const isOpen = expandedChallans.has(ch.key);
                      const isRecv = ['RECEIVE', 'RECEIVE_EXCESS', 'TRANSFER_OUT', 'LOST'].includes(ch.type);
                      return (
                        <React.Fragment key={ch.key}>
                          <tr
                            onClick={() => toggleKey(setExpandedChallans, ch.key)}
                            className="bg-slate-50/70 hover:bg-blue-50/60 cursor-pointer transition-colors"
                          >
                            <td className="px-2 py-2 text-[#0d2c54]">
                              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-[#1261d4]">
                              {ch.challanNumber}
                              <div className="text-[10px] font-sans font-semibold text-slate-500">{ch.lines.length} {ch.lines.length === 1 ? 'item' : 'items'}</div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">{fmtDateShort(ch.challanDate)}</td>
                            <td className="px-3 py-2">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isRecv ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                                {ch.type.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-700">{ch.siteName || '—'}</td>
                            <td className="px-2 py-2 text-slate-600">{ch.vehicleNo || '—'}</td>
                            <td className="px-2 py-2 text-right font-bold text-[#0d2c54] tabular-nums">{ch.totalQty} PCS</td>
                            <td className="px-2 py-2 text-right font-semibold tabular-nums">{ch.totalWt.toLocaleString('en-IN')}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-600">{ch.kataWt > 0 ? ch.kataWt.toLocaleString('en-IN') : '—'}</td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-white">
                              <td colSpan={9} className="px-4 py-2.5">
                                <div className="ml-5 pl-3 border-l-2 border-[#0b2c59]/30 overflow-x-auto">
                                  {(ch.driverName || ch.driverMobile || ch.ewayBillNo) && (
                                    <div className="flex flex-wrap gap-4 text-[10.5px] text-slate-600 mb-1.5">
                                      {ch.driverName && <span><b>Driver:</b> {ch.driverName}</span>}
                                      {ch.driverMobile && <span><b>Mob:</b> {ch.driverMobile}</span>}
                                      {ch.ewayBillNo && <span><b>E-Way / Builty:</b> {ch.ewayBillNo}</span>}
                                    </div>
                                  )}
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-100">
                                        <th className="py-1 pr-2 text-left w-7">#</th>
                                        <th className="py-1 pr-2 text-left">Item Name</th>
                                        <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                        <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                        <th className="py-1 px-2 text-right">Total Wt (KG)</th>
                                        <th className="py-1 pl-2 text-right">Rate/Day (₹)</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                      {ch.lines.map((line, li) => {
                                        const wtPc = n(invMap.get(line.inventoryItemId)?.unitWeightKg);
                                        const lineWt = Math.round(n(line.quantity) * wtPc * 100) / 100;
                                        return (
                                          <tr key={line.id || li}>
                                            <td className="py-1 pr-2 text-slate-400">{li + 1}</td>
                                            <td className="py-1 pr-2 font-semibold text-slate-800">{line.itemName}</td>
                                            <td className="py-1 px-2 text-right font-bold text-[#0d2c54] tabular-nums">{line.quantity}</td>
                                            <td className="py-1 px-2 text-right text-slate-600 tabular-nums">{wtPc > 0 ? wtPc.toFixed(2) : '—'}</td>
                                            <td className="py-1 px-2 text-right text-slate-700 tabular-nums">{lineWt > 0 ? lineWt.toLocaleString('en-IN') : '—'}</td>
                                            <td className="py-1 pl-2 text-right text-slate-600 tabular-nums">{n(line.ratePerDay) > 0 ? `₹${n(line.ratePerDay).toFixed(2)}` : '—'}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Return Vehicles Summary Table (expandable with ChevronDown, descending order) */}
          {(partyTab === 'SCHEDULE' || partyTab === 'RECEIVE') && retColsDesc.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden max-w-3xl">
              <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 font-bold text-xs text-[#0d2c54] flex items-center gap-2">
                <Truck size={14} /> RETURN VEHICLES SUMMARY — Click chevron to see returned items
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <th className="px-2 py-2 w-8"></th>
                    <th className="px-3 py-2">VEHICLE #</th>
                    <th className="px-3 py-2">DATE</th>
                    <th className="px-3 py-2">CHALLAN NO.</th>
                    <th className="px-3 py-2">VEHICLE NO.</th>
                    <th className="px-3 py-2 text-right">KATA WT (KG)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {retColsDesc.map((col, idx) => {
                    const isOpen = expandedVehicles.has(col.key);
                    const returnedEntries = Array.from(col.itemsReturned.entries()).filter(([, qty]) => qty > 0);
                    return (
                      <React.Fragment key={col.key}>
                        <tr
                          onClick={() => toggleKey(setExpandedVehicles, col.key)}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                        >
                          <td className="px-2 py-1.5 text-[#0d2c54]">
                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </td>
                          <td className="px-3 py-1.5 font-semibold">{idx + 1}</td>
                          <td className="px-3 py-1.5">{fmtDateShort(col.challanDate)}</td>
                          <td className="px-3 py-1.5 font-mono font-bold text-[#1261d4]">{col.challanNumber}</td>
                          <td className="px-3 py-1.5">{col.vehicleNo || '—'}</td>
                          <td className="px-3 py-1.5 text-right font-bold tabular-nums">{col.kataWeight || 0}</td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="px-4 py-2">
                              <div className="ml-4 pl-3 border-l-2 border-emerald-500/50 text-[11px] space-y-1">
                                {(col.location || col.driverName || col.driverMobile) && (
                                  <div className="flex flex-wrap gap-3 text-slate-600">
                                    {col.location && <span><b>Location:</b> {col.location}</span>}
                                    {col.driverName && <span><b>Driver:</b> {col.driverName}</span>}
                                    {col.driverMobile && <span><b>Mob:</b> {col.driverMobile}</span>}
                                    {col.builtyNo && col.builtyNo !== 'NA' && <span><b>Builty:</b> {col.builtyNo}</span>}
                                  </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
                                  {returnedEntries.map(([itemKey, qty]) => {
                                    const rowMeta = matrix.rows.find((r) => r.key === itemKey);
                                    const invFallback = invMap.get(itemKey) || invMap.get(Number(itemKey));
                                    const itemLabel = rowMeta?.itemName || invFallback?.itemName || itemKey;
                                    const wtPc = rowMeta ? rowMeta.wtPerPc : n(invFallback?.unitWeightKg);
                                    const itemWt = Math.round(qty * wtPc * 100) / 100;
                                    return (
                                      <div key={itemKey} className="flex justify-between gap-2 bg-white border border-slate-200 rounded px-2 py-1">
                                        <span className="font-semibold text-slate-800">{itemLabel}</span>
                                        <span className="font-bold text-emerald-700 whitespace-nowrap">{qty} PCS {itemWt > 0 ? `(${itemWt} KG)` : ''}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  <tr className="bg-slate-100 font-extrabold text-[#0d2c54]">
                    <td colSpan={5} className="px-3 py-2">TOTAL</td>
                    <td className="px-3 py-2 text-right tabular-nums">{Math.round(matrix.totalKataWeight)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
