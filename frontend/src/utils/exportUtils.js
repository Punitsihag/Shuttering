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

async function fetchImageAsBase64(url) {
  try {
    const res = await fetch(url);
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
  }
}

async function resolveExcelLogo() {
  // ExcelJS embeds PNG/JPEG natively across Excel, LibreOffice, and Google Sheets.
  return fetchImageAsBase64(DEFAULT_EXPORT_LOGO_PNG);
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
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const ExcelJS = (await import('exceljs')).default;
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
  const ExcelJS = (await import('exceljs')).default;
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

  const totalRunningQty = issuedToPartyQty - receivedFromPartyQty;
  const totalRunningWtKg = Math.round((issuedToPartyWtKg - receivedFromPartyWtKg) * 100) / 100;
  const totalRunningMt = Math.round((totalRunningWtKg / 1000) * 1000) / 1000;

  return {
    issuedToPartyQty,
    receivedFromPartyQty,
    totalRunningQty,
    issuedToPartyWtKg: Math.round(issuedToPartyWtKg * 100) / 100,
    receivedFromPartyWtKg: Math.round(receivedFromPartyWtKg * 100) / 100,
    totalRunningWtKg,
    totalRunningMt,
  };
}

/**
 * Branded Daily Godown Stock Report (.xlsx) WITH LIVE EXCEL FORMULAS matching the Chandigarh workbook!
 */
export async function exportDailyStockExcel(sheet, reportDate, inventory = [], challans = []) {
  const date = reportDate || sheet?.stockDate || new Date().toISOString().slice(0, 10);
  const runningStats = computeTotalRunningMaterial(challans, inventory, date);
  const ExcelJS = (await import('exceljs')).default;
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
  ws.getCell(`A${runRow}`).value = 'ISSUED TO PARTY (CUMULATIVE QTY — Excl. Vendor IV)';
  ws.getCell(`H${runRow}`).value = Number(runningStats.issuedToPartyQty || 0);

  ws.mergeCells(`A${runRecRow}:G${runRecRow}`);
  ws.getCell(`A${runRecRow}`).value = 'RECEIVED FROM PARTY (CUMULATIVE QTY — Excl. Purchase)';
  ws.getCell(`H${runRecRow}`).value = Number(runningStats.receivedFromPartyQty || 0);

  ws.mergeCells(`A${runNetRow}:G${runNetRow}`);
  ws.getCell(`A${runNetRow}`).value = 'TOTAL RUNNING MATERIAL = Issued to Party − Received from Party';
  ws.getCell(`H${runNetRow}`).value = {
    formula: `H${runRow}-H${runRecRow}`,
    result: Number(runningStats.totalRunningQty || 0),
  };

  const styledSummaryRows = [
    { r: goodRow, bg: 'FFDBEAFE', fg: 'FF01276B', fmt: '#,##0.00' },
    { r: repairRow, bg: 'FFFFEDD5', fg: 'FF9A3412', fmt: '#,##0.00' },
    { r: totalGodownKgRow, bg: 'FFBFDBFE', fg: 'FF01276B', fmt: '#,##0.00' },
    { r: totalMtRow, bg: 'FF01276B', fg: 'FFFFFFFF', fmt: '#,##0.000' },
    { r: runRow, bg: 'FFF1F5F9', fg: 'FF334155', fmt: '#,##0' },
    { r: runRecRow, bg: 'FFF1F5F9', fg: 'FF334155', fmt: '#,##0' },
    { r: runNetRow, bg: 'FFFEF3C7', fg: 'FF78350F', fmt: '#,##0' },
  ];

  if (hasInvSheet && invTotals) {
    const runSitesQtyRow = curRow++;
    const runSitesKgRow = curRow++;
    const runSitesMtRow = curRow++;
    const combinedMtRow = curRow++;

    ws.mergeCells(`A${runSitesQtyRow}:G${runSitesQtyRow}`);
    ws.getCell(`A${runSitesQtyRow}`).value = 'TOTAL RUNNING MATERIAL AT SITES (QTY / PCS)';
    ws.getCell(`H${runSitesQtyRow}`).value = {
      formula: `H${runNetRow}`,
      result: Number(runningStats.totalRunningQty || 0),
    };

    ws.mergeCells(`A${runSitesKgRow}:G${runSitesKgRow}`);
    ws.getCell(`A${runSitesKgRow}`).value = 'TOTAL RUNNING MATERIAL AT SITES (KG) = Issued Wt − Received Wt';
    ws.getCell(`H${runSitesKgRow}`).value = Number(runningStats.totalRunningWtKg || 0);

    ws.mergeCells(`A${runSitesMtRow}:G${runSitesMtRow}`);
    ws.getCell(`A${runSitesMtRow}`).value = 'TOTAL RUNNING MATERIAL AT SITES (MT / TONS)';
    ws.getCell(`H${runSitesMtRow}`).value = {
      formula: `H${runSitesKgRow}/1000`,
      result: Number(runningStats.totalRunningMt || 0),
    };

    ws.mergeCells(`A${combinedMtRow}:G${combinedMtRow}`);
    ws.getCell(`A${combinedMtRow}`).value = 'COMBINED TOTAL STOCK = GODOWN + RUNNING (MT / TONS)';
    ws.getCell(`H${combinedMtRow}`).value = {
      formula: `H${totalMtRow}+H${runSitesMtRow}`,
      result: Math.round(((Number(sheet?.totalStockWeightKg || 0) + Number(runningStats.totalRunningWtKg || 0)) / 1000) * 1000) / 1000,
    };

    styledSummaryRows.push(
      { r: runSitesQtyRow, bg: 'FFFEF3C7', fg: 'FF92400E', fmt: '#,##0' },
      { r: runSitesKgRow, bg: 'FFFEF3C7', fg: 'FF92400E', fmt: '#,##0.00' },
      { r: runSitesMtRow, bg: 'FFFDE68A', fg: 'FF78350F', fmt: '#,##0.000' },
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
  const win = window.open('', '_blank', 'width=1024,height=760');
  if (!win) return;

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

  win.document.write(`<!doctype html>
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
    @media print { body { padding: 0; } }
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
  <script>
    window.addEventListener('load', function() { setTimeout(function() { window.print(); }, 250); });
  </script>
</body>
</html>`);
  win.document.close();
}

/**
 * Branded Daily Godown Stock PDF with section subtotals, Repair Materials, Good/Repair/MT totals!
 */
export function exportDailyStockPdf(sheet, reportDate, logoUrl, inventory = [], challans = []) {
  const win = window.open('', '_blank', 'width=1100,height=780');
  if (!win) return;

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

  win.document.write(`<!doctype html>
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
    @media print { body { padding: 0; } }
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
    <div class="sum-box"><div class="lbl">Total Running Material (PCS)</div><div class="val">${runningStats.totalRunningQty.toLocaleString('en-IN')}</div></div>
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
      <tr class="grand-run"><td colspan="7">ISSUED TO PARTY (CUMULATIVE QTY — Excl. Vendor IV)</td><td class="num">${runningStats.issuedToPartyQty.toLocaleString('en-IN')}</td></tr>
      <tr class="grand-run"><td colspan="7">RECEIVED FROM PARTY (CUMULATIVE QTY — Excl. Purchase)</td><td class="num">${runningStats.receivedFromPartyQty.toLocaleString('en-IN')}</td></tr>
      <tr class="grand-run"><td colspan="7">TOTAL RUNNING MATERIAL = Issued to Party − Received from Party</td><td class="num">${runningStats.totalRunningQty.toLocaleString('en-IN')}</td></tr>
      ${hasInv ? `
      <tr class="grand-run"><td colspan="7">TOTAL RUNNING MATERIAL AT SITES (MT)</td><td class="num">${runMt.toFixed(3)}</td></tr>
      <tr class="grand-combined"><td colspan="7">COMBINED TOTAL STOCK = GODOWN + RUNNING (MT)</td><td class="num">${combinedMt.toFixed(3)}</td></tr>` : ''}
    </tbody>
  </table>
  <script>
    window.addEventListener('load', function() { setTimeout(function() { window.print(); }, 250); });
  </script>
</body>
</html>`);
  win.document.close();
}

/**
 * Parses an uploaded .xlsx daily stock workbook using ExcelJS so users can import future Excel files directly.
 */
export async function parseDailyStockExcelFile(file) {
  const buf = await file.arrayBuffer();
  const ExcelJS = (await import('exceljs')).default;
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
