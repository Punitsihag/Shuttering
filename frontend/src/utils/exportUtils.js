import { downloadBlobSafely, loadExcelJs, printHtmlCrossBrowser } from './printDownloadHelper.js';
import {
  buildPartyExpiryAlerts,
  formatInrAmount,
  formatIsoDateDisplay,
  formatTons,
  getDaysUntilIsoDate,
  getTotalWorkOrderTons,
  normalizeChequeBlankStatus,
  normalizeYesNoFlag,
  parsePartyWorkOrders,
} from './partyDetailsHelper.js';

export const EXPORT_COMPANY_NAME = 'SKYWINN SCAFFOLDING AND SHUTTERING CHANDIGARH';
export const DEFAULT_EXPORT_LOGO_PNG = '/images/brand-logo.png';
export const DEFAULT_EXPORT_LOGO_SVG = '/images/brand-logo.svg';

export function formatReportDate(dateStr) {
  const d = dateStr ? new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return String(dateStr || '');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colLetter(n) {
  let s = '';
  let num = n;
  while (num > 0) {
    const rem = (num - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    num = Math.floor((num - 1) / 26);
  }
  return s;
}

let cachedExcelLogo = undefined;

async function fetchImageAsBase64(url) {
  let controller = null;
  let timer = null;
  try {
    if (typeof AbortController === 'function') {
      controller = new AbortController();
      timer = setTimeout(() => {
        try { controller.abort(); } catch { /* ignore */ }
      }, 1500);
    }
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    const blob = await res.blob();
    const mime = blob.type || '';
    const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpeg' : 'png';
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? { base64: result.slice(idx + 1), extension: ext } : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveExcelLogo() {
  if (cachedExcelLogo !== undefined) return cachedExcelLogo;
  // ExcelJS embeds PNG/JPEG natively across Excel, LibreOffice, and Google Sheets.
  const img = await fetchImageAsBase64(DEFAULT_EXPORT_LOGO_PNG);
  if (img) cachedExcelLogo = img;
  return img;
}

function resolvePdfLogoUrl(customLogoUrl) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  if (customLogoUrl && typeof customLogoUrl === 'string') {
    const trimmed = customLogoUrl.trim();
    if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return `${origin}${trimmed}`;
    }
  }
  return `${origin}${DEFAULT_EXPORT_LOGO_SVG}`;
}

function triggerWorkbookDownload(buffer, filename) {
  const safeName = filename.toLowerCase().endsWith('.xlsx')
    ? filename
    : filename.replace(/\.csv$/i, '') + '.xlsx';
  downloadBlobSafely(
    buffer,
    safeName,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

function applyThinBorder(cell, color = 'CBD5E1') {
  cell.border = {
    top: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

/**
 * Adds the branded SKYWINN logo + title + top-right date banner to any ExcelJS worksheet.
 * Returns the 1-indexed row number where table headers should start.
 */
async function addBrandedExcelBanner(workbook, ws, colCount, reportTitle, reportDate) {
  const totalCols = Math.max(colCount, 4);
  const dateLabel = `Date: ${formatReportDate(reportDate)}`;

  ws.getRow(1).height = 28;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 10;

  // Logo space in A1:A2 (or A1:A2 fixed width)
  const titleStartCol = 2;
  const dateStartCol = Math.max(titleStartCol + 1, totalCols - 1);
  const titleEndCol = dateStartCol - 1;

  ws.mergeCells(`A1:A2`);
  const logoCell = ws.getCell('A1');
  logoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  applyThinBorder(logoCell, 'E2E8F0');

  if (titleEndCol >= titleStartCol) {
    ws.mergeCells(`${colLetter(titleStartCol)}1:${colLetter(titleEndCol)}1`);
    ws.mergeCells(`${colLetter(titleStartCol)}2:${colLetter(titleEndCol)}2`);
  }
  const brandCell = ws.getCell(`${colLetter(titleStartCol)}1`);
  brandCell.value = EXPORT_COMPANY_NAME;
  brandCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF01276B' } };
  brandCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  brandCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

  const subCell = ws.getCell(`${colLetter(titleStartCol)}2`);
  subCell.value = reportTitle;
  subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF334155' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

  ws.mergeCells(`${colLetter(dateStartCol)}1:${colLetter(totalCols)}2`);
  const dateCell = ws.getCell(`${colLetter(dateStartCol)}1`);
  dateCell.value = dateLabel;
  dateCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF01276B' } };
  dateCell.alignment = { horizontal: 'right', vertical: 'top', wrapText: true };
  dateCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(2, c).border = {
      ...ws.getCell(2, c).border,
      bottom: { style: 'medium', color: { argb: 'FF01276B' } },
    };
  }

  const logo = await resolveExcelLogo();
  if (logo) {
    const imgId = workbook.addImage({
      base64: logo.base64,
      extension: logo.extension,
    });
    ws.addImage(imgId, {
      tl: { col: 0.15, row: 0.1 },
      ext: { width: 36, height: 50 },
    });
  }

  return 4;
}

/**
 * Branded Excel (.xlsx) export for any standard table across the entire app.
 */
export async function exportBrandedExcel(filename, headers, rows, options = {}) {
  const title = options.title || filename.replace(/\.(csv|xlsx)$/i, '').replace(/[-_]+/g, ' ').toUpperCase();
  const reportDate = options.reportDate || new Date().toISOString().slice(0, 10);

  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();
  const ws = workbook.addWorksheet('Report', { views: [{ showGridLines: true }] });

  const colCount = Math.max(headers.length, 4);
  const startRow = await addBrandedExcelBanner(workbook, ws, colCount, title, reportDate);

  // Header row
  const headerRow = ws.getRow(startRow);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = String(h ?? '');
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2C4762' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(cell, '1E293B');
  });

  // Data rows
  rows.forEach((r, idx) => {
    const row = ws.getRow(startRow + 1 + idx);
    row.height = 20;
    const isAlt = idx % 2 === 1;
    r.forEach((val, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = val === null || val === undefined ? '' : val;
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
      if (isAlt) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      cell.alignment = {
        horizontal: typeof val === 'number' ? 'right' : 'left',
        vertical: 'middle',
      };
      applyThinBorder(cell);
    });
  });

  // Auto-size column widths nicely
  for (let i = 0; i < headers.length; i++) {
    let maxLen = String(headers[i] || '').length;
    rows.slice(0, 100).forEach((r) => {
      const l = String(r[i] ?? '').length;
      if (l > maxLen) maxLen = l;
    });
    const minW = i === 0 ? 16 : 12;
    ws.getColumn(i + 1).width = Math.min(48, Math.max(minW, maxLen + 4));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buffer, filename);
}

function populateGodownRunningSheet(ws, startRow, inventory = []) {
  const headers = [
    'CATEGORY',
    'ITEM NAME',
    'WT/PC (KG)',
    'GODOWN STOCK (QTY)',
    'RUNNING MATERIAL (QTY)',
    'HIRED (QTY)',
    'LOST (QTY)',
    'SOLD (QTY)',
    'TOTAL STOCK (QTY)',
    'GODOWN WT (KG)',
    'RUNNING WT (KG)',
    'TOTAL WT (KG)',
  ];

  const hRow = ws.getRow(startRow);
  hRow.height = 28;
  headers.forEach((h, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    cell.alignment = { horizontal: i <= 1 ? 'left' : 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(cell, '0F172A');
  });

  let curRow = startRow + 1;
  const firstDataRow = curRow;
  let totAvail = 0;
  let totRun = 0;
  let totHired = 0;
  let totLost = 0;
  let totSold = 0;
  let totQty = 0;
  let totGodownWt = 0;
  let totRunWt = 0;
  let totAllWt = 0;

  for (const item of inventory) {
    const avail = Number(item.availableQty || 0);
    const run = Number(item.issuedQty || 0);
    const hired = Number(item.hiredQty || 0);
    const lost = Number(item.lostQty || 0);
    const sold = Number(item.soldQty || 0);
    const unitWt = Number(item.unitWeightKg || 0);
    const rowTotalQty = avail + run + lost;
    const godownWt = Math.round(avail * unitWt * 100) / 100;
    const runWt = Math.round(run * unitWt * 100) / 100;
    const allWt = Math.round((godownWt + runWt) * 100) / 100;

    totAvail += avail;
    totRun += run;
    totHired += hired;
    totLost += lost;
    totSold += sold;
    totQty += rowTotalQty;
    totGodownWt += godownWt;
    totRunWt += runWt;
    totAllWt += allWt;

    const r = ws.getRow(curRow);
    r.height = 19;
    r.getCell(1).value = item.category || 'General';
    r.getCell(2).value = String(item.itemName || '').toUpperCase();
    r.getCell(3).value = unitWt;
    r.getCell(4).value = avail;
    r.getCell(5).value = run;
    r.getCell(6).value = hired;
    r.getCell(7).value = lost;
    r.getCell(8).value = sold;
    r.getCell(9).value = { formula: `D${curRow}+E${curRow}+G${curRow}`, result: rowTotalQty };
    r.getCell(10).value = { formula: `D${curRow}*C${curRow}`, result: godownWt };
    r.getCell(11).value = { formula: `E${curRow}*C${curRow}`, result: runWt };
    r.getCell(12).value = { formula: `J${curRow}+K${curRow}`, result: allWt };

    for (let c = 1; c <= 12; c++) {
      const cell = r.getCell(c);
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: c === 4 || c === 5 || c === 9 || c === 12,
        color: { argb: 'FF0F172A' },
      };
      cell.alignment = { horizontal: c <= 2 ? 'left' : 'right', vertical: 'middle' };
      if (c === 3 || c >= 10) cell.numFmt = '#,##0.00';
      else if (c >= 4 && c <= 9) cell.numFmt = '#,##0';
      applyThinBorder(cell, 'CBD5E1');
    }
    curRow++;
  }
  const lastDataRow = curRow - 1;

  const totalRowNum = curRow++;
  const tRow = ws.getRow(totalRowNum);
  tRow.height = 23;
  ws.mergeCells(`A${totalRowNum}:C${totalRowNum}`);
  tRow.getCell(1).value = 'TOTAL (GODOWN + RUNNING MATERIAL)';
  const sumSpecs = [
    [4, totAvail, '#,##0'],
    [5, totRun, '#,##0'],
    [6, totHired, '#,##0'],
    [7, totLost, '#,##0'],
    [8, totSold, '#,##0'],
    [9, totQty, '#,##0'],
    [10, Math.round(totGodownWt * 100) / 100, '#,##0.00'],
    [11, Math.round(totRunWt * 100) / 100, '#,##0.00'],
    [12, Math.round(totAllWt * 100) / 100, '#,##0.00'],
  ];
  for (const [col, res, fmt] of sumSpecs) {
    const cl = colLetter(col);
    tRow.getCell(col).value = lastDataRow >= firstDataRow
      ? { formula: `SUM(${cl}${firstDataRow}:${cl}${lastDataRow})`, result: res }
      : 0;
    tRow.getCell(col).numFmt = fmt;
  }
  for (let c = 1; c <= 12; c++) {
    const cell = tRow.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    cell.alignment = { horizontal: c <= 3 ? 'left' : 'right', vertical: 'middle' };
    applyThinBorder(cell, '0F172A');
  }

  // Summary breakdown rows
  curRow++;
  const sumGodownRow = curRow++;
  const sumRunningRow = curRow++;
  const sumGrandRow = curRow++;
  const summaryDefs = [
    { r: sumGodownRow, label: 'TOTAL GODOWN STOCK (AVAILABLE)', qtyCell: `D${totalRowNum}`, wtCell: `J${totalRowNum}`, qtyRes: totAvail, wtRes: totGodownWt, bg: 'FFDBEAFE', fg: 'FF01276B' },
    { r: sumRunningRow, label: 'TOTAL RUNNING MATERIAL (AT SITES)', qtyCell: `E${totalRowNum}`, wtCell: `K${totalRowNum}`, qtyRes: totRun, wtRes: totRunWt, bg: 'FFFFEDD5', fg: 'FF9A3412' },
    { r: sumGrandRow, label: 'GRAND TOTAL (GODOWN + RUNNING MATERIAL)', qtyCell: `D${totalRowNum}+E${totalRowNum}`, wtCell: `L${totalRowNum}`, qtyRes: totAvail + totRun, wtRes: totAllWt, bg: 'FFD1FAE5', fg: 'FF065F46' },
  ];
  for (const s of summaryDefs) {
    ws.mergeCells(`A${s.r}:F${s.r}`);
    ws.getCell(`A${s.r}`).value = s.label;
    ws.getCell(`G${s.r}`).value = 'QTY:';
    ws.getCell(`H${s.r}`).value = { formula: s.qtyCell, result: s.qtyRes };
    ws.getCell(`H${s.r}`).numFmt = '#,##0';
    ws.getCell(`I${s.r}`).value = 'WT (KG):';
    ws.getCell(`J${s.r}`).value = { formula: s.wtCell, result: Math.round(s.wtRes * 100) / 100 };
    ws.getCell(`J${s.r}`).numFmt = '#,##0.00';
    ws.getCell(`K${s.r}`).value = 'MT:';
    ws.getCell(`L${s.r}`).value = { formula: `(${s.wtCell})/1000`, result: Math.round((s.wtRes / 1000) * 1000) / 1000 };
    ws.getCell(`L${s.r}`).numFmt = '#,##0.000';
    ws.getRow(s.r).height = 22;
    for (let c = 1; c <= 12; c++) {
      const cell = ws.getCell(s.r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: s.bg } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: s.fg } };
      cell.alignment = { horizontal: c <= 6 ? 'left' : 'right', vertical: 'middle' };
      applyThinBorder(cell, '64748B');
    }
  }

  const widths = [22, 34, 12, 16, 18, 12, 11, 11, 16, 16, 16, 16];
  widths.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });

  return {
    totalRowNum,
    totAvail,
    totRun,
    totGodownWt: Math.round(totGodownWt * 100) / 100,
    totRunWt: Math.round(totRunWt * 100) / 100,
    totAllWt: Math.round(totAllWt * 100) / 100,
  };
}

/**
 * Branded Full Godown Status Workbook (.xlsx) with Total Godown Stock & Total Running Material.
 */
export async function exportFullGodownStatusExcel(inventory = [], reportDate) {
  const date = reportDate || new Date().toISOString().slice(0, 10);
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();
  const ws = workbook.addWorksheet('Godown & Running', { views: [{ state: 'frozen', ySplit: 4 }] });
  const startRow = await addBrandedExcelBanner(
    workbook,
    ws,
    12,
    `FULL GODOWN STOCK & RUNNING MATERIAL REPORT AS ON ${formatReportDate(date)}`,
    date
  );
  populateGodownRunningSheet(ws, startRow, inventory);
  const buffer = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buffer, `SKYWINN-Full-Godown-Stock-${date}.xlsx`);
}

/**
 * Calculates cumulative Total Running Material purely from Party challans:
 *   Total Running Material = Total Issued to Party (ISSUE) - Total Received from Party (RECEIVE / RECEIVE_EXCESS)
 * Strictly excludes Vendor PURCHASE, RENTAL_IN, and RETURN_VENDOR (IV).
 */
export function computeTotalRunningMaterial(challans = [], inventory = [], asOfDate = null) {
  const cutoff = asOfDate ? String(asOfDate).slice(0, 10) : null;
  const wtByItem = new Map();
  for (const item of inventory || []) {
    wtByItem.set(item.id, Number(item.unitWeightKg || 0));
  }

  let issuedToPartyQty = 0;
  let receivedFromPartyQty = 0;
  let issuedToPartyWtKg = 0;
  let receivedFromPartyWtKg = 0;

  for (const c of challans || []) {
    if (!c) continue;
    const d = c.challanDate ? String(c.challanDate).slice(0, 10) : '';
    if (cutoff && d && d > cutoff) continue;
    const qty = Number(c.quantity || 0);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const unitWt = wtByItem.get(c.inventoryItemId) || 0;
    const type = String(c.type || '').trim().toUpperCase();
    if (type === 'ISSUE') {
      issuedToPartyQty += qty;
      issuedToPartyWtKg += qty * unitWt;
    } else if (type === 'RECEIVE' || type === 'RECEIVE_EXCESS') {
      receivedFromPartyQty += qty;
      receivedFromPartyWtKg += qty * unitWt;
    }
  }

  const issuedWtRounded = Math.round(issuedToPartyWtKg * 100) / 100;
  const receivedWtRounded = Math.round(receivedFromPartyWtKg * 100) / 100;
  const issuedToPartyMt = Math.round((issuedToPartyWtKg / 1000) * 1000) / 1000;
  const receivedFromPartyMt = Math.round((receivedFromPartyWtKg / 1000) * 1000) / 1000;
  const totalRunningQty = issuedToPartyQty - receivedFromPartyQty;
  const totalRunningWtKg = Math.round((issuedToPartyWtKg - receivedFromPartyWtKg) * 100) / 100;
  const totalRunningMt = Math.round((totalRunningWtKg / 1000) * 1000) / 1000;

  return {
    issuedToPartyQty,
    receivedFromPartyQty,
    totalRunningQty,
    issuedToPartyWtKg: issuedWtRounded,
    receivedFromPartyWtKg: receivedWtRounded,
    totalRunningWtKg,
    issuedToPartyMt,
    receivedFromPartyMt,
    totalRunningMt,
  };
}

/**
 * Branded Daily Godown Stock Report (.xlsx) WITH LIVE EXCEL FORMULAS matching the Chandigarh workbook!
 */
export async function exportDailyStockExcel(sheet, reportDate, inventory = [], challans = []) {
  const date = reportDate || sheet?.stockDate || new Date().toISOString().slice(0, 10);
  const runningStats = computeTotalRunningMaterial(challans, inventory, date);
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();

  const sheet1Name = `Stock ${formatReportDate(date).replace(/\//g, '-')}`;
  const ws = workbook.addWorksheet(sheet1Name, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const headers = [
    'ITEMS NAME',
    'OPENING',
    'RECEIVED',
    'PRODUCTION',
    'ISSUED',
    'CLOSING STOCK',
    'WEIGHT PER PIECE (KG)',
    'TOTAL WEIGHT (KG)',
  ];

  const startRow = await addBrandedExcelBanner(
    workbook,
    ws,
    headers.length,
    `CHANDIGARH BRANCH DAILY STOCKS DETAILS AS ON ${formatReportDate(date)}`,
    date
  );

  // Table header
  const hRow = ws.getRow(startRow);
  hRow.height = 28;
  headers.forEach((h, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    cell.alignment = { horizontal: i === 0 ? 'left' : 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(cell, '0F172A');
  });

  let curRow = startRow + 1;
  const subtotalRowNums = [];
  const goodSubtotalCells = [];
  const repairSubtotalCells = [];

  for (const sec of sheet?.sections || []) {
    // Section banner
    ws.mergeCells(`A${curRow}:H${curRow}`);
    const sCell = ws.getCell(`A${curRow}`);
    sCell.value = sec.isRepair ? `REPAIR MATERIALS` : sec.category.toUpperCase();
    sCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: sec.isRepair ? 'FF9A3412' : 'FF01276B' } };
    sCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: sec.isRepair ? 'FFFFEDD5' : 'FFE0F2FE' },
    };
    sCell.alignment = { horizontal: 'left', vertical: 'middle' };
    for (let c = 1; c <= 8; c++) applyThinBorder(ws.getCell(curRow, c), '94A3B8');
    ws.getRow(curRow).height = 20;
    curRow++;

    const firstDataRow = curRow;
    for (const item of sec.items || []) {
      const r = ws.getRow(curRow);
      r.height = 19;
      r.getCell(1).value = String(item.itemName || '').toUpperCase();
      r.getCell(2).value = Number(item.openingQty || 0);
      r.getCell(3).value = Number(item.receivedQty || 0);
      r.getCell(4).value = Number(item.productionQty || 0);
      r.getCell(5).value = Number(item.issuedQty || 0);
      // LIVE EXCEL FORMULA: CLOSING = OPENING + RECEIVED + PRODUCTION - ISSUED
      r.getCell(6).value = {
        formula: `B${curRow}+C${curRow}+D${curRow}-E${curRow}`,
        result: Number(item.closingQty || 0),
      };
      r.getCell(7).value = Number(item.unitWeightKg || 0);
      // LIVE EXCEL FORMULA: TOTAL WEIGHT = CLOSING * WEIGHT PER PIECE
      r.getCell(8).value = {
        formula: `F${curRow}*G${curRow}`,
        result: Number(item.totalWeightKg || 0),
      };

      for (let c = 1; c <= 8; c++) {
        const cell = r.getCell(c);
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: c === 6 || c === 8,
          color: { argb: 'FF0F172A' },
        };
        cell.alignment = { horizontal: c === 1 ? 'left' : 'right', vertical: 'middle' };
        if (c >= 2 && c <= 6) cell.numFmt = '#,##0';
        if (c >= 7) cell.numFmt = '#,##0.00';
        applyThinBorder(cell, 'CBD5E1');
      }
      curRow++;
    }
    const lastDataRow = curRow - 1;

    if (lastDataRow >= firstDataRow) {
      const subRow = ws.getRow(curRow);
      subRow.height = 21;
      subRow.getCell(1).value = `${sec.category} Subtotal`;
      for (let c = 2; c <= 6; c++) {
        const cl = colLetter(c);
        const val =
          c === 2 ? sec.totalOpeningQty :
          c === 3 ? sec.totalReceivedQty :
          c === 4 ? sec.totalProductionQty :
          c === 5 ? sec.totalIssuedQty : sec.totalClosingQty;
        subRow.getCell(c).value = { formula: `SUM(${cl}${firstDataRow}:${cl}${lastDataRow})`, result: Number(val || 0) };
        subRow.getCell(c).numFmt = '#,##0';
      }
      subRow.getCell(7).value = '';
      subRow.getCell(8).value = {
        formula: `SUM(H${firstDataRow}:H${lastDataRow})`,
        result: Number(sec.totalWeightKg || 0),
      };
      subRow.getCell(8).numFmt = '#,##0.00';
      for (let c = 1; c <= 8; c++) {
        const cell = subRow.getCell(c);
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        cell.alignment = { horizontal: c === 1 ? 'left' : 'right', vertical: 'middle' };
        applyThinBorder(cell, '94A3B8');
      }
      subtotalRowNums.push(curRow);
      if (sec.isRepair) repairSubtotalCells.push(`H${curRow}`);
      else goodSubtotalCells.push(`H${curRow}`);
      curRow++;
    }
  }

  // Column-aligned Grand Total Qty + Weight row
  const grandQtyRow = curRow++;
  const gRow = ws.getRow(grandQtyRow);
  gRow.height = 23;
  gRow.getCell(1).value = 'GRAND TOTAL (ALL GODOWN ITEMS)';
  const qtyCols = [
    [2, Number(sheet?.totalOpeningQty || 0)],
    [3, Number(sheet?.totalReceivedQty || 0)],
    [4, Number(sheet?.totalProductionQty || 0)],
    [5, Number(sheet?.totalIssuedQty || 0)],
    [6, Number(sheet?.totalClosingQty || 0)],
  ];
  for (const [col, res] of qtyCols) {
    const cl = colLetter(col);
    gRow.getCell(col).value = subtotalRowNums.length
      ? { formula: subtotalRowNums.map((rn) => `${cl}${rn}`).join('+'), result: res }
      : res;
    gRow.getCell(col).numFmt = '#,##0';
  }
  gRow.getCell(7).value = '';
  gRow.getCell(8).value = subtotalRowNums.length
    ? { formula: subtotalRowNums.map((rn) => `H${rn}`).join('+'), result: Number(sheet?.totalStockWeightKg || 0) }
    : Number(sheet?.totalStockWeightKg || 0);
  gRow.getCell(8).numFmt = '#,##0.00';
  for (let c = 1; c <= 8; c++) {
    const cell = gRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: c === 1 ? 'left' : 'right', vertical: 'middle' };
    applyThinBorder(cell, '0F172A');
  }

  // Add Sheet 2 first (when inventory is supplied) so Sheet 1 can reference its live SUM cells!
  const hasInvSheet = Array.isArray(inventory) && inventory.length > 0;
  let invTotals = null;
  const sheet2Name = 'Godown & Running';
  if (hasInvSheet) {
    const ws2 = workbook.addWorksheet(sheet2Name, { views: [{ state: 'frozen', ySplit: 4 }] });
    const startRow2 = await addBrandedExcelBanner(
      workbook,
      ws2,
      12,
      `FULL GODOWN STOCK & RUNNING MATERIAL SUMMARY AS ON ${formatReportDate(date)}`,
      date
    );
    invTotals = populateGodownRunningSheet(ws2, startRow2, inventory);
  }

  // Grand Totals Summary Rows with Live Excel Formulas
  const goodRow = curRow++;
  const repairRow = curRow++;
  const totalGodownKgRow = curRow++;
  const totalMtRow = curRow++;
  const runRow = curRow++;

  ws.mergeCells(`A${goodRow}:G${goodRow}`);
  ws.getCell(`A${goodRow}`).value = 'GOOD STOCK TOTAL (KG)';
  ws.getCell(`H${goodRow}`).value = goodSubtotalCells.length
    ? { formula: `SUM(${goodSubtotalCells.join(',')})`, result: Number(sheet?.goodStockWeightKg || 0) }
    : 0;

  ws.mergeCells(`A${repairRow}:G${repairRow}`);
  ws.getCell(`A${repairRow}`).value = 'REPAIR MATERIALS TOTAL (KG)';
  ws.getCell(`H${repairRow}`).value = repairSubtotalCells.length
    ? { formula: `SUM(${repairSubtotalCells.join(',')})`, result: Number(sheet?.repairStockWeightKg || 0) }
    : 0;

  ws.mergeCells(`A${totalGodownKgRow}:G${totalGodownKgRow}`);
  ws.getCell(`A${totalGodownKgRow}`).value = 'TOTAL GODOWN STOCK (KG)  = Good + Repair';
  ws.getCell(`H${totalGodownKgRow}`).value = {
    formula: `H${goodRow}+H${repairRow}`,
    result: Number(sheet?.totalStockWeightKg || 0),
  };

  ws.mergeCells(`A${totalMtRow}:G${totalMtRow}`);
  ws.getCell(`A${totalMtRow}`).value = 'TOTAL GODOWN STOCK (MT / TONS)  = (Good + Repair) / 1000';
  ws.getCell(`H${totalMtRow}`).value = {
    formula: `H${totalGodownKgRow}/1000`,
    result: Number(sheet?.totalStockMt || 0),
  };

  const runRecRow = curRow++;
  const runNetRow = curRow++;

  ws.mergeCells(`A${runRow}:G${runRow}`);
  ws.getCell(`A${runRow}`).value = 'ISSUED TO PARTY (MT — Excl. Vendor IV)';
  ws.getCell(`H${runRow}`).value = Number(runningStats.issuedToPartyWtKg || 0) / 1000;

  ws.mergeCells(`A${runRecRow}:G${runRecRow}`);
  ws.getCell(`A${runRecRow}`).value = 'RECEIVED FROM PARTY (MT — Excl. Purchase)';
  ws.getCell(`H${runRecRow}`).value = Number(runningStats.receivedFromPartyWtKg || 0) / 1000;

  ws.mergeCells(`A${runNetRow}:G${runNetRow}`);
  ws.getCell(`A${runNetRow}`).value = 'TOTAL RUNNING MATERIAL (MT) = Issued to Party − Received from Party';
  ws.getCell(`H${runNetRow}`).value = {
    formula: `H${runRow}-H${runRecRow}`,
    result: Number(runningStats.totalRunningMt || 0),
  };

  const styledSummaryRows = [
    { r: goodRow, bg: 'FFDBEAFE', fg: 'FF01276B', fmt: '#,##0.00' },
    { r: repairRow, bg: 'FFFFEDD5', fg: 'FF9A3412', fmt: '#,##0.00' },
    { r: totalGodownKgRow, bg: 'FFBFDBFE', fg: 'FF01276B', fmt: '#,##0.00' },
    { r: totalMtRow, bg: 'FF01276B', fg: 'FFFFFFFF', fmt: '#,##0.000' },
    { r: runRow, bg: 'FFF1F5F9', fg: 'FF334155', fmt: '#,##0.000' },
    { r: runRecRow, bg: 'FFF1F5F9', fg: 'FF334155', fmt: '#,##0.000' },
    { r: runNetRow, bg: 'FFFEF3C7', fg: 'FF78350F', fmt: '#,##0.000' },
  ];

  if (hasInvSheet && invTotals) {
    const runSitesKgRow = curRow++;
    const combinedMtRow = curRow++;

    ws.mergeCells(`A${runSitesKgRow}:G${runSitesKgRow}`);
    ws.getCell(`A${runSitesKgRow}`).value = 'TOTAL RUNNING MATERIAL AT SITES (KG)';
    ws.getCell(`H${runSitesKgRow}`).value = {
      formula: `H${runNetRow}*1000`,
      result: Number(runningStats.totalRunningWtKg || 0),
    };

    ws.mergeCells(`A${combinedMtRow}:G${combinedMtRow}`);
    ws.getCell(`A${combinedMtRow}`).value = 'COMBINED TOTAL STOCK = GODOWN + RUNNING (MT / TONS)';
    ws.getCell(`H${combinedMtRow}`).value = {
      formula: `H${totalMtRow}+H${runNetRow}`,
      result: Math.round(((Number(sheet?.totalStockWeightKg || 0) + Number(runningStats.totalRunningWtKg || 0)) / 1000) * 1000) / 1000,
    };

    styledSummaryRows.push(
      { r: runSitesKgRow, bg: 'FFFDE68A', fg: 'FF78350F', fmt: '#,##0.00' },
      { r: combinedMtRow, bg: 'FF065F46', fg: 'FFFFFFFF', fmt: '#,##0.000' }
    );
  }

  styledSummaryRows.forEach(({ r, bg, fg, fmt }) => {
    ws.getRow(r).height = 24;
    for (let c = 1; c <= 8; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: fg } };
      cell.alignment = { horizontal: c === 8 ? 'right' : 'left', vertical: 'middle' };
      if (c === 8) cell.numFmt = fmt;
      applyThinBorder(cell, '64748B');
    }
  });

  ws.getColumn(1).width = 36;
  ws.getColumn(2).width = 12;
  ws.getColumn(3).width = 12;
  ws.getColumn(4).width = 13;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 15;
  ws.getColumn(7).width = 16;
  ws.getColumn(8).width = 18;

  const buffer = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buffer, `SKYWINN-Daily-Godown-Stock-${date}.xlsx`);
}

/**
 * Branded Print-to-PDF export with SKYWINN logo, full company title, and date in top-right corner!
 */
export function exportBrandedPdf(title, headers, rows, options = {}) {
  const reportDate = formatReportDate(options.reportDate);
  const logoSrc = resolvePdfLogoUrl(options.logoUrl);
  const landscape = Boolean(options.landscape || headers.length >= 7);

  const ths = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = rows
    .map(
      (r) =>
        `<tr>${r
          .map((c) => {
            const isNum = typeof c === 'number';
            return `<td class="${isNum ? 'num' : ''}">${escapeHtml(c)}</td>`;
          })
          .join('')}</tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(EXPORT_COMPANY_NAME)} - ${escapeHtml(title)}</title>
  <style>
    @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 16px; color: #0f172a; background: #fff; }
    .brand-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 3px solid #01276B;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 12px;
    }
    .brand-left { display: flex; align-items: center; gap: 12px; }
    .brand-logo {
      width: 44px;
      height: 52px;
      object-fit: contain;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 3px;
    }
    .brand-name { font-size: 16px; font-weight: 800; color: #01276B; letter-spacing: 0.3px; }
    .report-title { font-size: 12px; font-weight: 700; color: #475569; margin-top: 3px; }
    .brand-date {
      text-align: right;
      font-size: 11px;
      font-weight: 700;
      color: #01276B;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 10px;
      white-space: nowrap;
      align-self: flex-start;
    }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    thead { display: table-header-group; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 11px; text-align: left; }
    th { background: #01276B; color: #fff; font-weight: 700; text-transform: uppercase; font-size: 10px; }
    tr:nth-child(even) td { background: #f8fafc; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .footer-note { margin-top: 12px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .brand, .brand-name, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="brand-header">
    <div class="brand-left">
      <img class="brand-logo" src="${escapeHtml(logoSrc)}" alt="SKYWINN Logo" />
      <div>
        <div class="brand-name">${escapeHtml(EXPORT_COMPANY_NAME)}</div>
        <div class="report-title">${escapeHtml(title)}</div>
      </div>
    </div>
    <div class="brand-date">Date: ${escapeHtml(reportDate)}</div>
  </div>
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody>${
      trs || `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b;padding:18px;">No records</td></tr>`
    }</tbody>
  </table>
  <div class="footer-note">
    <span>${escapeHtml(EXPORT_COMPANY_NAME)}</span>
    <span>Generated on ${escapeHtml(reportDate)}</span>
  </div>
</body>
</html>`;
  printHtmlCrossBrowser(html, EXPORT_COMPANY_NAME);
}

/**
 * Branded Daily Godown Stock PDF with section subtotals, Repair Materials, Good/Repair/MT totals!
 */
export function exportDailyStockPdf(sheet, reportDate, logoUrl, inventory = [], challans = []) {
  const targetDate = reportDate || sheet?.stockDate;
  const formattedDate = formatReportDate(targetDate);
  const logoSrc = resolvePdfLogoUrl(logoUrl);
  const hasInv = Array.isArray(inventory) && inventory.length > 0;
  const runningStats = computeTotalRunningMaterial(challans, inventory, targetDate);
  const runMt = runningStats.totalRunningMt;
  const godownMt = Number(sheet?.totalStockMt || 0);
  const combinedMt = godownMt + runMt;

  const sectionHtml = (sheet?.sections || [])
    .map((sec) => {
      const rowsHtml = (sec.items || [])
        .map(
          (i) => `<tr>
            <td>${escapeHtml(String(i.itemName || '').toUpperCase())}</td>
            <td class="num">${i.openingQty}</td>
            <td class="num">${i.receivedQty}</td>
            <td class="num">${i.productionQty}</td>
            <td class="num">${i.issuedQty}</td>
            <td class="num bold">${i.closingQty}</td>
            <td class="num">${Number(i.unitWeightKg || 0).toFixed(2)}</td>
            <td class="num bold">${Number(i.totalWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          </tr>`
        )
        .join('');
      return `
        <tr class="section-row ${sec.isRepair ? 'repair-row' : ''}">
          <td colspan="8">${escapeHtml(sec.isRepair ? 'REPAIR MATERIALS' : sec.category.toUpperCase())}</td>
        </tr>
        ${rowsHtml}
        <tr class="subtotal-row">
          <td>${escapeHtml(sec.category)} Subtotal</td>
          <td class="num">${sec.totalOpeningQty}</td>
          <td class="num">${sec.totalReceivedQty}</td>
          <td class="num">${sec.totalProductionQty}</td>
          <td class="num">${sec.totalIssuedQty}</td>
          <td class="num">${sec.totalClosingQty}</td>
          <td></td>
          <td class="num">${Number(sec.totalWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(EXPORT_COMPANY_NAME)} - Daily Godown Stock ${escapeHtml(formattedDate)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 14px; color: #0f172a; }
    .brand-header {
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 3px solid #01276B; padding-bottom: 10px; margin-bottom: 12px;
    }
    .brand-left { display: flex; align-items: center; gap: 12px; }
    .brand-logo { width: 44px; height: 52px; object-fit: contain; border: 1px solid #e2e8f0; border-radius: 6px; padding: 3px; background: #fff; }
    .brand-name { font-size: 16px; font-weight: 800; color: #01276B; }
    .report-title { font-size: 11px; font-weight: 700; color: #475569; margin-top: 2px; }
    .brand-date {
      text-align: right; font-size: 11px; font-weight: 700; color: #01276B;
      background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px;
      align-self: flex-start;
    }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    .sum-box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 6px 10px; background: #f8fafc; }
    .sum-box .lbl { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .sum-box .val { font-size: 14px; font-weight: 800; color: #01276B; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border: 1px solid #cbd5e1; padding: 4px 6px; font-size: 10px; }
    th { background: #01276B; color: #fff; text-transform: uppercase; font-size: 9px; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    td.bold { font-weight: 700; }
    tr.section-row td { background: #e0f2fe; color: #01276B; font-weight: 800; font-size: 10px; }
    tr.section-row.repair-row td { background: #ffedd5; color: #9a3412; }
    tr.subtotal-row td { background: #f1f5f9; font-weight: 700; }
    tr.grand-good td { background: #dbeafe; color: #01276B; font-weight: 800; font-size: 11px; }
    tr.grand-repair td { background: #ffedd5; color: #9a3412; font-weight: 800; font-size: 11px; }
    tr.grand-mt td { background: #01276B; color: #fff; font-weight: 800; font-size: 12px; }
    tr.grand-run td { background: #e2e8f0; color: #0f172a; font-weight: 700; font-size: 11px; }
    tr.grand-combined td { background: #065f46; color: #fff; font-weight: 800; font-size: 12px; }
    @media print { body { padding: 0; } .brand, .brand-name, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="brand-header">
    <div class="brand-left">
      <img class="brand-logo" src="${escapeHtml(logoSrc)}" alt="SKYWINN Logo" />
      <div>
        <div class="brand-name">${escapeHtml(EXPORT_COMPANY_NAME)}</div>
        <div class="report-title">Daily Godown Stock Report &bull; Closing = Opening + Received + Production - Issued</div>
      </div>
    </div>
    <div class="brand-date">Date: ${escapeHtml(formattedDate)}</div>
  </div>
  <div class="summary">
    <div class="sum-box"><div class="lbl">Good Stock Weight</div><div class="val">${Number(sheet?.goodStockWeightKg || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg</div></div>
    <div class="sum-box"><div class="lbl">Repair Materials</div><div class="val">${Number(sheet?.repairStockWeightKg || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg</div></div>
    <div class="sum-box"><div class="lbl">Total Godown Stock (MT)</div><div class="val">${godownMt.toFixed(3)} MT</div></div>
    <div class="sum-box"><div class="lbl">Total Running Material (MT)</div><div class="val">${runningStats.totalRunningMt.toFixed(3)} MT</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="text-align:left">ITEMS NAME</th>
        <th>OPENING</th>
        <th>RECEIVED</th>
        <th>PRODUCTION</th>
        <th>ISSUED</th>
        <th>CLOSING</th>
        <th>WT/PC (KG)</th>
        <th>TOTAL WT (KG)</th>
      </tr>
    </thead>
    <tbody>
      ${sectionHtml}
      <tr class="subtotal-row">
        <td>GRAND TOTAL (ALL GODOWN ITEMS)</td>
        <td class="num">${Number(sheet?.totalOpeningQty || 0).toLocaleString('en-IN')}</td>
        <td class="num">${Number(sheet?.totalReceivedQty || 0).toLocaleString('en-IN')}</td>
        <td class="num">${Number(sheet?.totalProductionQty || 0).toLocaleString('en-IN')}</td>
        <td class="num">${Number(sheet?.totalIssuedQty || 0).toLocaleString('en-IN')}</td>
        <td class="num">${Number(sheet?.totalClosingQty || 0).toLocaleString('en-IN')}</td>
        <td></td>
        <td class="num">${Number(sheet?.totalStockWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      </tr>
      <tr class="grand-good"><td colspan="7">GOOD STOCK TOTAL (KG)</td><td class="num">${Number(sheet?.goodStockWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
      <tr class="grand-repair"><td colspan="7">REPAIR MATERIALS TOTAL (KG)</td><td class="num">${Number(sheet?.repairStockWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
      <tr class="grand-mt"><td colspan="7">TOTAL GODOWN STOCK (MT) = (Good + Repair) / 1000</td><td class="num">${godownMt.toFixed(3)}</td></tr>
      <tr class="grand-run"><td colspan="7">ISSUED TO PARTY (MT — Excl. Vendor IV)</td><td class="num">${runningStats.issuedToPartyMt.toFixed(3)} MT</td></tr>
      <tr class="grand-run"><td colspan="7">RECEIVED FROM PARTY (MT — Excl. Purchase)</td><td class="num">${runningStats.receivedFromPartyMt.toFixed(3)} MT</td></tr>
      <tr class="grand-run"><td colspan="7">TOTAL RUNNING MATERIAL (MT) = Issued to Party − Received from Party</td><td class="num">${runningStats.totalRunningMt.toFixed(3)} MT</td></tr>
      ${hasInv ? `
      <tr class="grand-combined"><td colspan="7">COMBINED TOTAL STOCK = GODOWN + RUNNING (MT)</td><td class="num">${combinedMt.toFixed(3)} MT</td></tr>` : ''}
    </tbody>
  </table>
</body>
</html>`;
  printHtmlCrossBrowser(html, EXPORT_COMPANY_NAME);
}

/**
 * Parses an uploaded .xlsx daily stock workbook using ExcelJS so users can import future Excel files directly.
 */
export async function parseDailyStockExcelFile(file) {
  const buf = await file.arrayBuffer();
  const ExcelJS = await loadExcelJs();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  // Use the last daily stock worksheet (skipping our 'Godown & Running' summary tab)
  const stockSheets = wb.worksheets.filter((s) => s.name !== 'Godown & Running');
  const ws = stockSheets[stockSheets.length - 1] || wb.worksheets[wb.worksheets.length - 1];
  if (!ws) throw new Error('Excel workbook contains no sheets.');

  const items = [];
  let runningMaterialIn = 0;
  let currentCategory = 'General';
  let isRepair = false;

  const numVal = (cell) => {
    const v = cell?.value;
    if (v == null) return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'object' && v.result != null) return Number(v.result) || 0;
    return Number(String(v).replace(/,/g, '')) || 0;
  };
  const strVal = (cell) => {
    const v = cell?.value;
    if (v == null) return '';
    if (typeof v === 'object' && v.richText) return v.richText.map((t) => t.text).join('').trim();
    if (typeof v === 'object' && v.result != null) return String(v.result).trim();
    return String(v).trim();
  };

  let hasProdCol = false;
  ws.eachRow((row, rNum) => {
    if (rNum <= 5) {
      const joined = [1, 2, 3, 4, 5, 6, 7, 8].map((c) => strVal(row.getCell(c)).toUpperCase()).join('|');
      if (joined.includes('PRODUCTION')) hasProdCol = true;
    }
  });

  ws.eachRow((row) => {
    const name = strVal(row.getCell(1));
    if (!name) return;
    const upper = name.toUpperCase();

    if (upper.includes('ITEMS NAME') || upper.includes('DAILY STOCK')) return;
    if (upper.includes('TOTAL RUNNING MATERIAL IN') || (upper.includes('RUNNING MATERIAL') && !upper.includes('AT SITES'))) {
      runningMaterialIn = Math.round(numVal(row.getCell(hasProdCol ? 8 : 2)) || numVal(row.getCell(2)));
      return;
    }
    if (
      upper === 'TOTAL'
      || upper.startsWith('GRAND TOTAL')
      || upper.startsWith('TOTA STOCK')
      || upper.startsWith('TOTAL STOCK')
      || upper.startsWith('TOTAL GODOWN STOCK')
      || upper.startsWith('TOTAL RUNNING MATERIAL AT SITES')
      || upper.startsWith('COMBINED TOTAL')
      || upper.includes('SUBTOTAL')
      || upper.startsWith('GOOD STOCK')
    ) {
      return;
    }
    if (upper.includes('REPAIR MATERIAL')) {
      currentCategory = 'Repair Materials';
      isRepair = true;
      return;
    }

    const colB = row.getCell(2).value;
    const colF = row.getCell(hasProdCol ? 7 : 6).value;
    const wt = numVal(row.getCell(hasProdCol ? 7 : 6));
    const isMergedBanner = row.getCell(2).isMerged && strVal(row.getCell(2)) === name;
    if (isMergedBanner || (colB == null && colF == null && wt === 0)) {
      currentCategory = name;
      isRepair = upper.includes('REPAIR');
      return;
    }

    items.push({
      itemName: name,
      category: currentCategory,
      isRepair,
      sortOrder: items.length + 1,
      openingQty: Math.round(numVal(row.getCell(2))),
      receivedQty: Math.round(numVal(row.getCell(3))),
      productionQty: hasProdCol ? Math.round(numVal(row.getCell(4))) : 0,
      issuedQty: Math.round(numVal(row.getCell(hasProdCol ? 5 : 4))),
      unitWeightKg: Math.round(wt * 1000) / 1000,
    });
  });

  return { items, runningMaterialIn, sheetName: ws.name };
}

function isEntityActive(row) {
  return row?.active !== false;
}

function getPartyStatus(p) {
  const raw = String(p?.status || '').trim().toUpperCase();
  if (raw === 'INTERNAL_BRANCH' || raw === 'INACTIVE' || raw === 'ACTIVE') return raw;
  return p?.active === false ? 'INACTIVE' : 'ACTIVE';
}

function getPartyStatusLabel(status) {
  if (status === 'INTERNAL_BRANCH') return 'INTERNAL BRANCH';
  if (status === 'INACTIVE') return 'INACTIVE';
  return 'ACTIVE';
}

function getPartySitesText(p, sites = []) {
  if (!Array.isArray(sites) || sites.length === 0) return '';
  const pid = p?.id != null ? String(p.id) : '';
  const pname = String(p?.name || '').trim().toLowerCase();
  const matched = sites.filter((s) => {
    if (pid && s?.partyId != null && String(s.partyId) === pid) return true;
    return pname && String(s?.partyName || '').trim().toLowerCase() === pname;
  });
  return matched
    .map((s) => [s?.siteName || s?.address, s?.addressLine2].filter(Boolean).join(', '))
    .filter(Boolean)
    .map((addr, idx) => `${idx + 1}. ${addr}`)
    .join('\n');
}

function formatPartyAddress(p) {
  return [p?.billingAddress || p?.address, p?.billingAddressLine2, p?.place || p?.city, p?.state, p?.pincode]
    .filter(Boolean)
    .join(', ');
}

function formatVendorBillAddress(v) {
  return [v?.address, v?.addressLine2, v?.place, v?.state, v?.pincode]
    .filter(Boolean)
    .join(', ');
}

function formatVendorShipAddress(v) {
  return [v?.shipAddress, v?.shipAddressLine2, v?.shipPlace, v?.shipState, v?.shipPincode]
    .filter(Boolean)
    .join(', ');
}

/**
 * Branded Parties Directory Excel (.xlsx) with SR. NO., Agreement, Work Orders, Total WO (MT),
 * Security Amount, Security Cheque (Blank/Expiry), Site Addresses & dedicated Expiry Alerts sheet.
 * (Excludes Party ID and Mobile Number per user request.)
 */
export async function exportPartiesExcel(parties = [], filterLabel = 'ALL', sites = []) {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();

  const today = new Date().toISOString().slice(0, 10);
  const ws = workbook.addWorksheet('Parties Directory');
  const headers = [
    'SR. NO.',
    'PARTY NAME',
    'STATUS',
    'AGREEMENT',
    'WORK ORDERS (Start → Expiry | MT)',
    'TOTAL WO (MT)',
    'SECURITY AMOUNT (₹)',
    'SECURITY CHEQUE',
    'CHEQUE BLANK / EXPIRY',
    'GST TYPE',
    'GSTIN',
    'PAN',
    'BILLING ADDRESS',
    'SITE ADDRESSES',
    'STATE',
    'PINCODE',
  ];

  const bannerEnd = await addBrandedExcelBanner(
    workbook,
    ws,
    headers.length,
    `PARTIES DIRECTORY (${filterLabel}) — WORK ORDERS, AGREEMENT & SECURITY`,
    today
  );

  const list = Array.isArray(parties) ? parties : [];
  const totalCount = list.length;
  const activeCount = list.filter((p) => getPartyStatus(p) === 'ACTIVE').length;
  const inactiveCount = list.filter((p) => getPartyStatus(p) === 'INACTIVE').length;
  const branchCount = list.filter((p) => getPartyStatus(p) === 'INTERNAL_BRANCH').length;
  const grandTotalTons = Math.round(
    list.reduce((s, p) => s + getTotalWorkOrderTons(p), 0) * 1000
  ) / 1000;
  const grandTotalSecAmt = Math.round(
    list.reduce((s, p) => s + (Number(p?.securityAmount) > 0 ? Number(p.securityAmount) : 0), 0) * 100
  ) / 100;

  const summaryRow = bannerEnd;
  const headerRowNum = bannerEnd + 2;
  const firstDataRow = headerRowNum + 1;
  const lastDataRow = headerRowNum + totalCount;

  const statusRange = lastDataRow >= firstDataRow ? `C${firstDataRow}:C${lastDataRow}` : null;
  const nameRange = lastDataRow >= firstDataRow ? `B${firstDataRow}:B${lastDataRow}` : null;
  const tonsRange = lastDataRow >= firstDataRow ? `F${firstDataRow}:F${lastDataRow}` : null;
  const secRange = lastDataRow >= firstDataRow ? `G${firstDataRow}:G${lastDataRow}` : null;

  ws.getRow(summaryRow).height = 24;
  const kpiCells = [
    { from: 'A', to: 'B', label: 'TOTAL PARTIES', val: nameRange ? { formula: `COUNTA(${nameRange})`, result: totalCount } : 0, bg: 'FFDBEAFE', fg: 'FF01276B', valCol: 'C', fmt: '#,##0' },
    { from: 'D', to: 'D', label: 'ACTIVE', val: statusRange ? { formula: `COUNTIF(${statusRange},"ACTIVE")`, result: activeCount } : 0, bg: 'FFDCFCE7', fg: 'FF166534', valCol: 'E', fmt: '#,##0' },
    { from: 'F', to: 'F', label: 'INACTIVE', val: statusRange ? { formula: `COUNTIF(${statusRange},"INACTIVE")`, result: inactiveCount } : 0, bg: 'FFFEE2E2', fg: 'FF991B1B', valCol: 'G', fmt: '#,##0' },
    { from: 'H', to: 'I', label: 'INTERNAL BRANCH', val: statusRange ? { formula: `COUNTIF(${statusRange},"INTERNAL BRANCH")`, result: branchCount } : 0, bg: 'FFE0E7FF', fg: 'FF3730A3', valCol: 'J', fmt: '#,##0' },
    { from: 'K', to: 'L', label: 'TOTAL WO (MT)', val: tonsRange ? { formula: `SUM(${tonsRange})`, result: grandTotalTons } : 0, bg: 'FFFEF3C7', fg: 'FF92400E', valCol: 'M', fmt: '#,##0.###' },
    { from: 'N', to: 'O', label: 'TOTAL SECURITY (₹)', val: secRange ? { formula: `SUM(${secRange})`, result: grandTotalSecAmt } : 0, bg: 'FFCCFBF1', fg: 'FF115E59', valCol: 'P', fmt: '#,##0.##' },
  ];
  for (const k of kpiCells) {
    if (k.from !== k.to) {
      ws.mergeCells(`${k.from}${summaryRow}:${k.to}${summaryRow}`);
    }
    const lbl = ws.getCell(`${k.from}${summaryRow}`);
    lbl.value = k.label;
    lbl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: k.fg } };
    lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    lbl.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(lbl, '94A3B8');

    const vc = ws.getCell(`${k.valCol}${summaryRow}`);
    vc.value = k.val;
    vc.numFmt = k.fmt;
    vc.font = { name: 'Calibri', size: 11, bold: true, color: { argb: k.fg } };
    vc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    vc.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(vc, '94A3B8');
  }

  const hRow = ws.getRow(headerRowNum);
  hRow.height = 28;
  headers.forEach((h, i) => {
    const c = hRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(c, '0F172A');
  });

  list.forEach((p, idx) => {
    const status = getPartyStatus(p);
    const statusLabel = getPartyStatusLabel(status);
    const sitesText = getPartySitesText(p, sites);
    const wos = parsePartyWorkOrders(p);
    const woText = wos
      .map((w, wi) => {
        const tag = w.woNo ? `WO #${wi + 1} (${w.woNo})` : `WO #${wi + 1}`;
        const dates = `${w.startDate ? formatIsoDateDisplay(w.startDate) : '—'} → ${w.expiryDate ? formatIsoDateDisplay(w.expiryDate) : '—'}`;
        const days = w.expiryDate ? getDaysUntilIsoDate(w.expiryDate) : null;
        const expTag = days != null && days <= 0 ? ' [EXPIRED]' : '';
        return `${tag}: ${dates} | ${formatTons(w.tons)} MT${expTag}`;
      })
      .join('\n');
    const totalTons = getTotalWorkOrderTons(p);
    const agreementYes = normalizeYesNoFlag(p.agreementSigned) === 'YES';
    const chequeYes = normalizeYesNoFlag(p.securityCheque) === 'YES';
    const chequeBlankStatus = normalizeChequeBlankStatus(p.securityChequeBlank, p.securityCheque);
    const hasGivenCheque = chequeYes && chequeBlankStatus !== 'NOT_GIVEN';
    const chequeDetail = hasGivenCheque
      ? `${chequeBlankStatus === 'YES' ? 'Blank Cheque' : 'Filled Cheque'}${p.securityChequeExpiryDate ? ` | Exp: ${formatIsoDateDisplay(p.securityChequeExpiryDate)}` : ''}`
      : 'No';
    const secAmt = Number(p?.securityAmount) > 0 ? Number(p.securityAmount) : 0;

    const r = ws.getRow(firstDataRow + idx);
    const lineCount = Math.max(1, sitesText ? sitesText.split('\n').length : 1, wos.length);
    r.height = Math.max(22, Math.min(110, lineCount * 15 + 6));
    const vals = [
      idx + 1,
      String(p.name || '').toUpperCase(),
      statusLabel,
      agreementYes ? 'YES' : 'NO',
      woText || '—',
      totalTons,
      secAmt,
      chequeYes ? 'YES' : 'NO',
      chequeDetail,
      p.gstRegistrationType === 'UNREGISTERED' ? 'URP' : 'REGISTERED',
      p.gstin || '',
      p.pan || '',
      formatPartyAddress(p),
      sitesText || '—',
      p.state || '',
      p.pincode || '',
    ];
    const statusColors =
      status === 'INTERNAL_BRANCH'
        ? { fg: 'FF3730A3', bg: 'FFE0E7FF' }
        : status === 'INACTIVE'
        ? { fg: 'FF991B1B', bg: 'FFFEE2E2' }
        : { fg: 'FF166534', bg: 'FFDCFCE7' };
    vals.forEach((v, ci) => {
      const cell = r.getCell(ci + 1);
      cell.value = v;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: ci === 1 || ci === 2 || ci === 5,
        color: { argb: ci === 2 ? statusColors.fg : ci === 5 ? 'FF01276B' : 'FF0F172A' },
      };
      if (ci === 2) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusColors.bg } };
      }
      if (ci === 5) cell.numFmt = '#,##0.###';
      if (ci === 6) cell.numFmt = '#,##0.##';
      cell.alignment = {
        horizontal: ci === 0 || ci === 2 || ci === 3 || ci === 5 || ci === 7 ? 'center' : ci === 6 ? 'right' : 'left',
        vertical: 'middle',
        wrapText: ci === 4 || ci === 8 || ci === 12 || ci === 13,
      };
      applyThinBorder(cell, 'CBD5E1');
    });
  });

  [8, 28, 17, 12, 42, 13, 16, 13, 28, 12, 18, 13, 30, 34, 15, 10].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  // Second sheet: Work Order & Security Cheque Expiry Alerts
  const alerts = buildPartyExpiryAlerts(list, 30);
  const wsAlerts = workbook.addWorksheet('Expiry Alerts');
  const alertHeaders = ['SR. NO.', 'PARTY NAME', 'EXPIRED / EXPIRING ITEM', 'START DATE', 'EXPIRY DATE', 'ORDER TONS (MT)', 'STATUS'];
  const alertBannerEnd = await addBrandedExcelBanner(
    workbook,
    wsAlerts,
    alertHeaders.length,
    'WORK ORDER & SECURITY CHEQUE EXPIRY ALERTS (EXPIRED & ≤30 DAYS)',
    today
  );
  const ahRow = wsAlerts.getRow(alertBannerEnd + 1);
  ahRow.height = 24;
  alertHeaders.forEach((h, i) => {
    const c = ahRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(c, '0F172A');
  });
  if (alerts.length === 0) {
    const r = wsAlerts.getRow(alertBannerEnd + 2);
    wsAlerts.mergeCells(`A${alertBannerEnd + 2}:G${alertBannerEnd + 2}`);
    const cell = r.getCell(1);
    cell.value = 'No expired or expiring Work Orders / Security Cheques.';
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(cell, 'CBD5E1');
  } else {
    alerts.forEach((a, idx) => {
      const r = wsAlerts.getRow(alertBannerEnd + 2 + idx);
      r.height = 20;
      const isExp = a.severity === 'EXPIRED';
      const vals = [
        idx + 1,
        String(a.partyName || '').toUpperCase(),
        a.label,
        a.startDate ? formatIsoDateDisplay(a.startDate) : '—',
        formatIsoDateDisplay(a.expiryDate),
        a.kind === 'WORK_ORDER' && a.tons > 0 ? a.tons : '—',
        `${isExp ? 'EXPIRED' : 'EXPIRING SOON'} — ${a.statusText}`,
      ];
      vals.forEach((v, ci) => {
        const cell = r.getCell(ci + 1);
        cell.value = v;
        cell.font = { name: 'Calibri', size: 10, bold: ci === 1 || ci === 6, color: { argb: ci === 6 ? (isExp ? 'FF991B1B' : 'FF92400E') : 'FF0F172A' } };
        if (isExp) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        }
        cell.alignment = { horizontal: ci === 0 || ci >= 3 ? 'center' : 'left', vertical: 'middle' };
        applyThinBorder(cell, 'CBD5E1');
      });
    });
  }
  [8, 28, 30, 14, 14, 16, 30].forEach((w, i) => {
    wsAlerts.getColumn(i + 1).width = w;
  });

  const buf = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buf, `SKYWINN-PARTIES-LIST-${today}.xlsx`);
}

/**
 * Branded Parties Directory PDF with SR. NO., Agreement, Work Orders, Total WO (MT),
 * Security Amount, Security Cheque (Blank/Expiry), Billing & Site Addresses.
 * (Excludes Party ID and Mobile Number per user request.)
 */
export function exportPartiesPdf(parties = [], filterLabel = 'ALL', logoUrl = '', sites = []) {
  const list = Array.isArray(parties) ? parties : [];
  const totalCount = list.length;
  const activeCount = list.filter((p) => getPartyStatus(p) === 'ACTIVE').length;
  const inactiveCount = list.filter((p) => getPartyStatus(p) === 'INACTIVE').length;
  const branchCount = list.filter((p) => getPartyStatus(p) === 'INTERNAL_BRANCH').length;
  const totalTons = Math.round(
    list.reduce((s, p) => s + getTotalWorkOrderTons(p), 0) * 1000
  ) / 1000;
  const expiredAlertsCount = buildPartyExpiryAlerts(list, 30).filter((a) => a.severity === 'EXPIRED').length;
  const formattedDate = formatReportDate();
  const logoSrc = resolvePdfLogoUrl(logoUrl);

  const rowsHtml = list.length > 0
    ? list.map((p, idx) => {
        const status = getPartyStatus(p);
        const statusLabel = getPartyStatusLabel(status);
        const badgeClass =
          status === 'INTERNAL_BRANCH'
            ? 'badge-branch'
            : status === 'INACTIVE'
            ? 'badge-inactive'
            : 'badge-active';
        const sitesText = getPartySitesText(p, sites);
        const sitesHtml = sitesText
          ? escapeHtml(sitesText).replace(/\n/g, '<br/>')
          : '—';
        const wos = parsePartyWorkOrders(p);
        const woHtml = wos.length > 0
          ? wos.map((w, wi) => {
              const days = w.expiryDate ? getDaysUntilIsoDate(w.expiryDate) : null;
              const isExp = days != null && days <= 0;
              const lbl = w.woNo ? `WO #${wi + 1} (${w.woNo})` : `WO #${wi + 1}`;
              const dRange = `${w.startDate ? formatIsoDateDisplay(w.startDate) : '—'} → ${w.expiryDate ? formatIsoDateDisplay(w.expiryDate) : '—'}`;
              return `<div><strong>${escapeHtml(lbl)}</strong>: ${escapeHtml(dRange)} | ${escapeHtml(formatTons(w.tons))} MT${isExp ? ' <span class="badge-inactive">EXPIRED</span>' : ''}</div>`;
            }).join('')
          : '—';
        const woTotal = getTotalWorkOrderTons(p);
        const agreementYes = normalizeYesNoFlag(p.agreementSigned) === 'YES';
        const chequeYes = normalizeYesNoFlag(p.securityCheque) === 'YES';
        const chequeBlankStatus = normalizeChequeBlankStatus(p.securityChequeBlank, p.securityCheque);
        const hasGivenCheque = chequeYes && chequeBlankStatus !== 'NOT_GIVEN';
        const chequeDays = hasGivenCheque && p.securityChequeExpiryDate ? getDaysUntilIsoDate(p.securityChequeExpiryDate) : null;
        const chequeHtml = !hasGivenCheque
          ? '<span class="badge-no">NO</span>'
          : `<div><strong>YES</strong> (${chequeBlankStatus === 'YES' ? 'Blank' : 'Filled'})${p.securityChequeExpiryDate ? `<br/>Exp: ${escapeHtml(formatIsoDateDisplay(p.securityChequeExpiryDate))}${chequeDays != null && chequeDays <= 0 ? ' <span class="badge-inactive">EXPIRED</span>' : ''}` : ''}</div>`;

        return `<tr>
          <td class="num">${idx + 1}</td>
          <td class="bold">${escapeHtml(String(p.name || '').toUpperCase())}<div class="sub">${escapeHtml(p.gstRegistrationType === 'UNREGISTERED' ? 'Unregistered' : (p.gstin || 'Registered'))}</div></td>
          <td class="status"><span class="${badgeClass}">${statusLabel}</span></td>
          <td class="num"><span class="${agreementYes ? 'badge-active' : 'badge-no'}">${agreementYes ? 'YES' : 'NO'}</span></td>
          <td>${woHtml}</td>
          <td class="num bold">${woTotal > 0 ? `${escapeHtml(formatTons(woTotal))} MT` : '0'}</td>
          <td class="num">${escapeHtml(formatInrAmount(p.securityAmount))}</td>
          <td class="num">${chequeHtml}</td>
          <td>${escapeHtml(formatPartyAddress(p) || '—')}</td>
          <td>${sitesHtml}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="10" style="text-align:center;padding:18px;color:#64748b;">No parties found.</td></tr>';

  const html = `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(EXPORT_COMPANY_NAME)} - Parties List</title>
<style>
  @page { size: A4 portrait; margin: 6mm; }
  * { box-sizing: border-box; }
  html, body { width: 100%; margin: 0; padding: 0; background: #fff; }
  body { font-family: Arial, sans-serif; color: #0f172a; padding: 4px; font-size: 7.5px; line-height: 1.25; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #01276b; padding-bottom: 6px; margin-bottom: 8px; }
  .left { display: flex; align-items: center; gap: 8px; }
  .logo { height: 34px; width: auto; object-fit: contain; }
  .brand { font-size: 13px; font-weight: 800; color: #01276b; }
  .title { font-size: 8.5px; color: #475569; margin-top: 1px; font-weight: 600; }
  .date { font-size: 8.5px; font-weight: 700; color: #01276b; background: #eff6ff; padding: 4px 8px; border-radius: 4px; border: 1px solid #bfdbfe; white-space: nowrap; }
  .summary { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin-bottom: 8px; }
  .box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 3px; text-align: center; }
  .box.total { background: #eff6ff; border-color: #93c5fd; color: #01276b; }
  .box.active { background: #f0fdf4; border-color: #86efac; color: #166534; }
  .box.inactive { background: #fef2f2; border-color: #fca5a5; color: #991b1b; }
  .box.branch { background: #eef2ff; border-color: #a5b4fc; color: #3730a3; }
  .box.tons { background: #fffbeb; border-color: #fcd34d; color: #92400e; }
  .box.expired { background: #fef2f2; border-color: #f87171; color: #991b1b; }
  .lbl { font-size: 6.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2px; }
  .val { font-size: 11px; font-weight: 800; margin-top: 1px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #01276b; color: #fff; padding: 4px 3px; border: 1px solid #01276b; text-align: left; font-size: 7px; word-break: break-word; }
  td { padding: 3.5px 3px; border: 1px solid #cbd5e1; vertical-align: top; word-break: break-word; overflow-wrap: anywhere; }
  .num { text-align: center; }
  .bold { font-weight: 700; }
  .sub { font-size: 6.5px; font-weight: 400; color: #475569; margin-top: 1px; }
  .status { text-align: center; }
  .badge-active { display: inline-block; background: #dcfce7; color: #166534; padding: 1px 4px; border-radius: 99px; font-size: 6.2px; font-weight: 800; }
  .badge-inactive { display: inline-block; background: #fee2e2; color: #991b1b; padding: 1px 4px; border-radius: 99px; font-size: 6.2px; font-weight: 800; }
  .badge-branch { display: inline-block; background: #e0e7ff; color: #3730a3; padding: 1px 4px; border-radius: 99px; font-size: 6.2px; font-weight: 800; }
  .badge-no { display: inline-block; background: #f1f5f9; color: #475569; padding: 1px 4px; border-radius: 99px; font-size: 6.2px; font-weight: 700; }
  @media print {
    html, body { padding: 0; margin: 0; }
    .brand, .brand-name, th, .badge-active, .badge-inactive, .badge-branch, .box, .date { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
  <div class="header">
    <div class="left">
      <img class="logo" src="${escapeHtml(logoSrc)}" alt="SKYWINN Logo" />
      <div>
        <div class="brand">${escapeHtml(EXPORT_COMPANY_NAME)}</div>
        <div class="title">Parties Directory (${escapeHtml(filterLabel)}) — Work Orders, Agreement &amp; Security Details</div>
      </div>
    </div>
    <div class="date">Date: ${escapeHtml(formattedDate)}</div>
  </div>
  <div class="summary">
    <div class="box total"><div class="lbl">Total Parties</div><div class="val">${totalCount}</div></div>
    <div class="box active"><div class="lbl">Active</div><div class="val">${activeCount}</div></div>
    <div class="box inactive"><div class="lbl">Inactive</div><div class="val">${inactiveCount}</div></div>
    <div class="box branch"><div class="lbl">Internal Branch</div><div class="val">${branchCount}</div></div>
    <div class="box tons"><div class="lbl">Total WO (MT)</div><div class="val">${escapeHtml(formatTons(totalTons))}</div></div>
    <div class="box expired"><div class="lbl">Expired Alerts</div><div class="val">${expiredAlertsCount}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:4%;text-align:center;">SR.</th>
        <th style="width:14%;">Party Name</th>
        <th style="width:8%;text-align:center;">Status</th>
        <th style="width:5%;text-align:center;">Agr.</th>
        <th style="width:20%;">Work Orders (Start → Exp | MT)</th>
        <th style="width:6%;text-align:center;">Total MT</th>
        <th style="width:8%;text-align:center;">Security ₹</th>
        <th style="width:10%;text-align:center;">Sec. Cheque</th>
        <th style="width:12%;">Billing Address</th>
        <th style="width:13%;">Site Addresses</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body></html>`;
  printHtmlCrossBrowser(html, EXPORT_COMPANY_NAME);
}

/**
 * Branded Excel (.xlsx) export for Party Work Order & Security Cheque Expiry Alerts.
 */
export async function exportPartyExpiryAlertsExcel(alerts = [], filterLabel = 'ALL') {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();

  const today = new Date().toISOString().slice(0, 10);
  const ws = workbook.addWorksheet('Expiry Alerts');
  const headers = [
    'SR. NO.',
    'PARTY NAME',
    'EXPIRED / EXPIRING ITEM',
    'START DATE',
    'EXPIRY DATE',
    'ORDER TONS (MT)',
    'STATUS / WHEN',
  ];

  const bannerEnd = await addBrandedExcelBanner(
    workbook,
    ws,
    headers.length,
    `PARTY EXPIRY ALERTS (${filterLabel}) — WORK ORDERS & SECURITY CHEQUES`,
    today
  );

  const list = Array.isArray(alerts) ? alerts : [];
  const expiredCount = list.filter((a) => a.severity === 'EXPIRED').length;
  const soonCount = list.filter((a) => a.severity === 'EXPIRING_SOON').length;

  const summaryRow = bannerEnd;
  ws.getRow(summaryRow).height = 24;
  const kpis = [
    { from: 'A', to: 'B', label: 'TOTAL ALERTS', val: list.length, bg: 'FFDBEAFE', fg: 'FF01276B', valCol: 'C' },
    { from: 'D', to: 'D', label: 'EXPIRED', val: expiredCount, bg: 'FFFEE2E2', fg: 'FF991B1B', valCol: 'E' },
    { from: 'F', to: 'F', label: 'EXPIRING ≤30d', val: soonCount, bg: 'FFFEF3C7', fg: 'FF92400E', valCol: 'G' },
  ];
  for (const k of kpis) {
    if (k.from !== k.to) ws.mergeCells(`${k.from}${summaryRow}:${k.to}${summaryRow}`);
    const lbl = ws.getCell(`${k.from}${summaryRow}`);
    lbl.value = k.label;
    lbl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: k.fg } };
    lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    lbl.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(lbl, '94A3B8');

    const vc = ws.getCell(`${k.valCol}${summaryRow}`);
    vc.value = k.val;
    vc.numFmt = '#,##0';
    vc.font = { name: 'Calibri', size: 11, bold: true, color: { argb: k.fg } };
    vc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    vc.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(vc, '94A3B8');
  }

  const hRowNum = bannerEnd + 2;
  const hRow = ws.getRow(hRowNum);
  hRow.height = 25;
  headers.forEach((h, i) => {
    const c = hRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(c, '0F172A');
  });

  if (list.length === 0) {
    const r = ws.getRow(hRowNum + 1);
    ws.mergeCells(`A${hRowNum + 1}:G${hRowNum + 1}`);
    const cell = r.getCell(1);
    cell.value = 'No expired or expiring Work Orders / Security Cheques.';
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(cell, 'CBD5E1');
  } else {
    list.forEach((a, idx) => {
      const isExp = a.severity === 'EXPIRED';
      const r = ws.getRow(hRowNum + 1 + idx);
      r.height = 22;
      const vals = [
        idx + 1,
        String(a.partyName || '').toUpperCase(),
        a.label || '',
        a.startDate ? formatIsoDateDisplay(a.startDate) : '—',
        formatIsoDateDisplay(a.expiryDate),
        a.kind === 'WORK_ORDER' && a.tons > 0 ? a.tons : '—',
        `${isExp ? 'EXPIRED' : 'EXPIRING SOON'} — ${a.statusText}`,
      ];
      vals.forEach((v, ci) => {
        const cell = r.getCell(ci + 1);
        cell.value = v;
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: ci === 1 || ci === 6,
          color: { argb: ci === 6 ? (isExp ? 'FF991B1B' : 'FF92400E') : 'FF0F172A' },
        };
        if (isExp) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        }
        cell.alignment = { horizontal: ci === 0 || ci >= 3 ? 'center' : 'left', vertical: 'middle', wrapText: true };
        applyThinBorder(cell, 'CBD5E1');
      });
    });
  }

  [9, 28, 30, 14, 14, 16, 30].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const buf = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buf, `SKYWINN-PARTY-EXPIRY-ALERTS-${today}.xlsx`);
}

/**
 * Branded upright A4 portrait PDF export for Party Work Order & Security Cheque Expiry Alerts.
 */
export function exportPartyExpiryAlertsPdf(alerts = [], filterLabel = 'ALL', logoUrl = '') {
  const list = Array.isArray(alerts) ? alerts : [];
  const expiredCount = list.filter((a) => a.severity === 'EXPIRED').length;
  const soonCount = list.filter((a) => a.severity === 'EXPIRING_SOON').length;
  const formattedDate = formatReportDate();
  const logoSrc = resolvePdfLogoUrl(logoUrl);

  const rowsHtml = list.length > 0
    ? list.map((a, idx) => {
        const isExp = a.severity === 'EXPIRED';
        return `<tr class="${isExp ? 'row-exp' : 'row-soon'}">
          <td class="num">${idx + 1}</td>
          <td class="bold">${escapeHtml(String(a.partyName || '').toUpperCase())}</td>
          <td>${escapeHtml(a.label || '')}</td>
          <td class="num">${escapeHtml(a.startDate ? formatIsoDateDisplay(a.startDate) : '—')}</td>
          <td class="num bold">${escapeHtml(formatIsoDateDisplay(a.expiryDate))}</td>
          <td class="num">${a.kind === 'WORK_ORDER' && a.tons > 0 ? `${escapeHtml(formatTons(a.tons))} MT` : '—'}</td>
          <td class="num"><span class="${isExp ? 'badge-exp' : 'badge-soon'}">${isExp ? 'EXPIRED • ' : 'SOON • '}${escapeHtml(a.statusText || '')}</span></td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="7" style="text-align:center;padding:18px;color:#166534;font-weight:700;">No expired or expiring Work Orders / Security Cheques right now!</td></tr>';

  const html = `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(EXPORT_COMPANY_NAME)} - Party Expiry Alerts</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  html, body { width: 100%; margin: 0; padding: 0; background: #fff; }
  body { font-family: Arial, sans-serif; color: #0f172a; padding: 6px; font-size: 9px; line-height: 1.3; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #01276b; padding-bottom: 8px; margin-bottom: 10px; }
  .left { display: flex; align-items: center; gap: 10px; }
  .logo { height: 42px; width: auto; object-fit: contain; }
  .brand { font-size: 15px; font-weight: 800; color: #01276b; }
  .title { font-size: 10px; color: #991b1b; margin-top: 2px; font-weight: 700; }
  .date { font-size: 10px; font-weight: 700; color: #01276b; background: #eff6ff; padding: 5px 10px; border-radius: 5px; border: 1px solid #bfdbfe; white-space: nowrap; }
  .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
  .box { border: 1px solid #cbd5e1; border-radius: 5px; padding: 7px; text-align: center; }
  .box.total { background: #eff6ff; border-color: #93c5fd; color: #01276b; }
  .box.exp { background: #fef2f2; border-color: #f87171; color: #991b1b; }
  .box.soon { background: #fffbeb; border-color: #fcd34d; color: #92400e; }
  .lbl { font-size: 8px; font-weight: 700; text-transform: uppercase; }
  .val { font-size: 16px; font-weight: 800; margin-top: 1px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #991b1b; color: #fff; padding: 6px 4px; border: 1px solid #7f1d1d; text-align: left; font-size: 8.5px; }
  td { padding: 5px 4px; border: 1px solid #cbd5e1; vertical-align: top; word-break: break-word; }
  .row-exp td { background: #fef2f2; }
  .row-soon td { background: #fffbeb; }
  .num { text-align: center; }
  .bold { font-weight: 700; }
  .badge-exp { display: inline-block; background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; padding: 2px 6px; border-radius: 99px; font-size: 7.5px; font-weight: 800; }
  .badge-soon { display: inline-block; background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; padding: 2px 6px; border-radius: 99px; font-size: 7.5px; font-weight: 800; }
  @media print {
    html, body { padding: 0; margin: 0; }
    .brand, th, .box, .row-exp td, .row-soon td, .badge-exp, .badge-soon, .date { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
  <div class="header">
    <div class="left">
      <img class="logo" src="${escapeHtml(logoSrc)}" alt="SKYWINN Logo" />
      <div>
        <div class="brand">${escapeHtml(EXPORT_COMPANY_NAME)}</div>
        <div class="title">Party Expiry Alerts (${escapeHtml(filterLabel)}) — Expired &amp; Expiring Work Orders / Cheques</div>
      </div>
    </div>
    <div class="date">Date: ${escapeHtml(formattedDate)}</div>
  </div>
  <div class="summary">
    <div class="box total"><div class="lbl">Total Alerts</div><div class="val">${list.length}</div></div>
    <div class="box exp"><div class="lbl">Expired</div><div class="val">${expiredCount}</div></div>
    <div class="box soon"><div class="lbl">Expiring Soon (≤30d)</div><div class="val">${soonCount}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:6%;text-align:center;">SR.</th>
        <th style="width:20%;">Party Name</th>
        <th style="width:22%;">Expired / Expiring Item</th>
        <th style="width:11%;text-align:center;">Start Date</th>
        <th style="width:11%;text-align:center;">Expiry Date</th>
        <th style="width:10%;text-align:center;">Tons (MT)</th>
        <th style="width:20%;text-align:center;">Status / When</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body></html>`;
  printHtmlCrossBrowser(html, `${EXPORT_COMPANY_NAME} - Party Expiry Alerts`);
}

/**
 * Branded Vendors Directory Excel (.xlsx) showing ONLY vendor details + Total / Active / Inactive counts.
 */
export async function exportVendorsExcel(vendors = [], filterLabel = 'ALL') {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = EXPORT_COMPANY_NAME;
  workbook.created = new Date();

  const today = new Date().toISOString().slice(0, 10);
  const ws = workbook.addWorksheet('Vendors Directory');
  const headers = [
    'S.NO',
    'VENDOR NAME',
    'STATUS',
    'MOBILE NUMBER',
    'GST TYPE',
    'GSTIN',
    'BILL TO ADDRESS',
    'SHIP TO NAME',
    'SHIP TO ADDRESS',
    'SHIP TO GSTIN',
  ];

  const bannerEnd = await addBrandedExcelBanner(
    workbook,
    ws,
    headers.length,
    `VENDORS DIRECTORY (${filterLabel}) — VENDOR COUNT & DETAILS ONLY`,
    today
  );

  const list = Array.isArray(vendors) ? vendors : [];
  const totalCount = list.length;
  const activeCount = list.filter(isEntityActive).length;
  const inactiveCount = totalCount - activeCount;

  const summaryRow = bannerEnd;
  const headerRowNum = bannerEnd + 2;
  const firstDataRow = headerRowNum + 1;
  const lastDataRow = headerRowNum + totalCount;

  const statusRange = lastDataRow >= firstDataRow ? `C${firstDataRow}:C${lastDataRow}` : null;
  const nameRange = lastDataRow >= firstDataRow ? `B${firstDataRow}:B${lastDataRow}` : null;

  ws.getRow(summaryRow).height = 24;
  const kpiCells = [
    { from: 'A', to: 'B', label: 'TOTAL VENDORS', val: nameRange ? { formula: `COUNTA(${nameRange})`, result: totalCount } : 0, bg: 'FFDBEAFE', fg: 'FF01276B', valCol: 'C' },
    { from: 'D', to: 'E', label: 'ACTIVE VENDORS', val: statusRange ? { formula: `COUNTIF(${statusRange},"ACTIVE")`, result: activeCount } : 0, bg: 'FFDCFCE7', fg: 'FF166534', valCol: 'F' },
    { from: 'G', to: 'I', label: 'INACTIVE VENDORS', val: statusRange ? { formula: `COUNTIF(${statusRange},"INACTIVE")`, result: inactiveCount } : 0, bg: 'FFFEE2E2', fg: 'FF991B1B', valCol: 'J' },
  ];
  for (const k of kpiCells) {
    ws.mergeCells(`${k.from}${summaryRow}:${k.to}${summaryRow}`);
    const lbl = ws.getCell(`${k.from}${summaryRow}`);
    lbl.value = k.label;
    lbl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: k.fg } };
    lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    lbl.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(lbl, '94A3B8');

    const vc = ws.getCell(`${k.valCol}${summaryRow}`);
    vc.value = k.val;
    vc.numFmt = '#,##0';
    vc.font = { name: 'Calibri', size: 12, bold: true, color: { argb: k.fg } };
    vc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };
    vc.alignment = { horizontal: 'center', vertical: 'middle' };
    applyThinBorder(vc, '94A3B8');
  }

  const hRow = ws.getRow(headerRowNum);
  hRow.height = 24;
  headers.forEach((h, i) => {
    const c = hRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    applyThinBorder(c, '0F172A');
  });

  list.forEach((v, idx) => {
    const active = isEntityActive(v);
    const r = ws.getRow(firstDataRow + idx);
    r.height = 20;
    const billAddr = formatVendorBillAddress(v);
    const shipAddr = formatVendorShipAddress(v);
    const vals = [
      idx + 1,
      String(v.name || '').toUpperCase(),
      active ? 'ACTIVE' : 'INACTIVE',
      v.phone || '',
      v.gstRegistrationType || '',
      v.gstin || '',
      billAddr,
      v.shipName || '',
      shipAddr || (billAddr ? 'Same as Bill To' : ''),
      v.shipGstin || '',
    ];
    vals.forEach((val, ci) => {
      const cell = r.getCell(ci + 1);
      cell.value = val;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: ci === 1 || ci === 2,
        color: { argb: ci === 2 ? (active ? 'FF166534' : 'FF991B1B') : 'FF0F172A' },
      };
      if (ci === 2) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: active ? 'FFDCFCE7' : 'FFFEE2E2' } };
      }
      cell.alignment = { horizontal: ci === 0 || ci === 2 ? 'center' : 'left', vertical: 'middle', wrapText: ci === 6 || ci === 8 };
      applyThinBorder(cell, 'CBD5E1');
    });
  });

  [7, 28, 12, 16, 16, 18, 34, 24, 34, 18].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const buf = await workbook.xlsx.writeBuffer();
  triggerWorkbookDownload(buf, `SKYWINN-VENDORS-LIST-${today}.xlsx`);
}

/**
 * Branded Vendors Directory PDF showing ONLY vendor details + Total / Active / Inactive counts.
 */
export function exportVendorsPdf(vendors = [], filterLabel = 'ALL', logoUrl = '') {
  const list = Array.isArray(vendors) ? vendors : [];
  const totalCount = list.length;
  const activeCount = list.filter(isEntityActive).length;
  const inactiveCount = totalCount - activeCount;
  const formattedDate = formatReportDate();
  const logoSrc = resolvePdfLogoUrl(logoUrl);

  const rowsHtml = list.length > 0
    ? list.map((v, idx) => {
        const active = isEntityActive(v);
        const billAddr = formatVendorBillAddress(v);
        const shipAddr = formatVendorShipAddress(v);
        const shipDisplay = shipAddr
          ? `${v.shipName ? `<strong>${escapeHtml(v.shipName)}</strong><br/>` : ''}${escapeHtml(shipAddr)}`
          : '<span style="color:#94a3b8;font-style:italic;">Same as Bill To</span>';
        return `<tr>
          <td class="num">${idx + 1}</td>
          <td class="bold">${escapeHtml(String(v.name || '').toUpperCase())}${v.gstin ? `<div style="font-size:9px;color:#64748b;font-weight:400;">${escapeHtml(v.gstin)}</div>` : ''}</td>
          <td class="status"><span class="${active ? 'badge-active' : 'badge-inactive'}">${active ? 'ACTIVE' : 'INACTIVE'}</span></td>
          <td>${escapeHtml(v.phone || '—')}</td>
          <td>${escapeHtml(billAddr || '—')}</td>
          <td>${shipDisplay}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="6" style="text-align:center;padding:18px;color:#64748b;">No vendors found.</td></tr>';

  const html = `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(EXPORT_COMPANY_NAME)} - Vendors List</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, sans-serif; color: #0f172a; padding: 18px; font-size: 11px; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #01276b; padding-bottom: 10px; margin-bottom: 14px; }
  .left { display: flex; align-items: center; gap: 12px; }
  .logo { height: 50px; width: auto; object-fit: contain; }
  .brand { font-size: 18px; font-weight: 800; color: #01276b; }
  .title { font-size: 12px; color: #475569; margin-top: 2px; font-weight: 600; }
  .date { font-size: 12px; font-weight: 700; color: #01276b; background: #eff6ff; padding: 6px 12px; border-radius: 6px; border: 1px solid #bfdbfe; }
  .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
  .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; text-align: center; }
  .box.total { background: #eff6ff; border-color: #93c5fd; color: #01276b; }
  .box.active { background: #f0fdf4; border-color: #86efac; color: #166534; }
  .box.inactive { background: #fef2f2; border-color: #fca5a5; color: #991b1b; }
  .lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
  .val { font-size: 20px; font-weight: 800; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #01276b; color: #fff; padding: 7px 6px; border: 1px solid #01276b; text-align: left; font-size: 10px; }
  td { padding: 6px; border: 1px solid #cbd5e1; vertical-align: top; }
  .num { text-align: center; white-space: nowrap; }
  .bold { font-weight: 700; }
  .status { text-align: center; white-space: nowrap; }
  .badge-active { background: #dcfce7; color: #166534; padding: 2px 7px; border-radius: 99px; font-size: 9px; font-weight: 800; }
  .badge-inactive { background: #fee2e2; color: #991b1b; padding: 2px 7px; border-radius: 99px; font-size: 9px; font-weight: 800; }
  @media print { body { padding: 0; } .brand, .brand-name, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head>
<body>
  <div class="header">
    <div class="left">
      <img class="logo" src="${escapeHtml(logoSrc)}" alt="SKYWINN Logo" />
      <div>
        <div class="brand">${escapeHtml(EXPORT_COMPANY_NAME)}</div>
        <div class="title">Vendors Directory (${escapeHtml(filterLabel)}) — Vendor Count &amp; Details Only</div>
      </div>
    </div>
    <div class="date">Date: ${escapeHtml(formattedDate)}</div>
  </div>
  <div class="summary">
    <div class="box total"><div class="lbl">Total Vendors</div><div class="val">${totalCount}</div></div>
    <div class="box active"><div class="lbl">Active Vendors</div><div class="val">${activeCount}</div></div>
    <div class="box inactive"><div class="lbl">Inactive Vendors</div><div class="val">${inactiveCount}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:40px;text-align:center;">#</th>
        <th>Vendor Name / GSTIN</th>
        <th style="width:80px;text-align:center;">Status</th>
        <th style="width:110px;">Mobile</th>
        <th>Bill To Address</th>
        <th>Ship To Address</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body></html>`;
  printHtmlCrossBrowser(html, EXPORT_COMPANY_NAME);
}
