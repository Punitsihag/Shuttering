import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { useDriverDirectory } from '../../utils/driverDirectory';
import { downloadBlobSafely, loadExcelJs, printHtmlCrossBrowser } from '../../utils/printDownloadHelper';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { showConfirmPopup, showDataPopup, showTopToast } from './TopToast';

const REGISTER_TITLE = 'SKYWINN SCAFFOLDING AND SHUTTERING — GODOWN SECURITY GATE REGISTER';
const REGISTER_SUBTITLE =
  'Record every vehicle entry & exit with Party Name, Loading/Unloading status, Driver details, and Entry/Exit Vehicle Photos';

function todayIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowTimeStr() {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
}

function computeStatus(entry) {
  const hasPartyOrVehicle =
    String(entry?.partyName || '').trim() !== '' || String(entry?.vehicleNo || '').trim() !== '';
  if (!hasPartyOrVehicle) return '';
  return String(entry?.timeOut || '').trim() !== '' ? 'OUT' : 'INSIDE GODOWN';
}

function storageKey(user) {
  return `skywinn_security_gate_v1_${user?.companyId || user?.id || 'default'}`;
}

function loadLocalEntries(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalEntries(key, list) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function isMissingEndpointErr(err) {
  const msg = String(err?.message || '');
  return err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg);
}

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type || '').startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WEBP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const MAX_DIM = 1024;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width >= height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.78),
          name: file.name || `gate-photo-${Date.now()}.jpg`,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const arr = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) arr[i] = binary.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function downloadRawGatePhoto(entry, kind) {
  const dataUrl = kind === 'OUT' ? entry.vehicleImageOutDataUrl : entry.vehicleImageInDataUrl;
  if (!dataUrl) return;
  const safeVeh = String(entry.vehicleNo || entry.id || 'vehicle').replace(/[^a-zA-Z0-9_-]/g, '_');
  const blob = dataUrlToBlob(dataUrl);
  downloadBlobSafely(blob, `SKYWINN-GATE-${kind}-${safeVeh}-${entry.entryDate || ''}.jpg`, blob.type);
}

async function downloadGatePhotoCard(entry, kind) {
  const dataUrl = kind === 'OUT' ? entry.vehicleImageOutDataUrl : entry.vehicleImageInDataUrl;
  if (!dataUrl) return;
  await new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onerror = () => reject(new Error('Could not load vehicle image.'));
    img.onload = () => {
      const W = 1280;
      const HEADER_H = 96;
      const META_H = 190;
      const maxImgW = W - 64;
      const maxImgH = 1100;
      const ratio = Math.min(maxImgW / img.width, maxImgH / img.height, 2);
      const dw = Math.round(img.width * ratio);
      const dh = Math.round(img.height * ratio);
      const FOOTER_H = 48;
      const H = HEADER_H + META_H + dh + 52 + FOOTER_H;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#1F4E78';
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.fillText('SKYWINN SCAFFOLDING AND SHUTTERING', 32, 44);
      ctx.fillStyle = kind === 'OUT' ? '#86efac' : '#fde68a';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.fillText(`GODOWN SECURITY GATE REGISTER — VEHICLE IMAGE (${kind})`, 32, 74);

      const metaY = HEADER_H + 16;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.fillRect(32, metaY, W - 64, META_H - 16);
      ctx.strokeRect(32, metaY, W - 64, META_H - 16);

      const drawField = (x, y, label, val, color = '#0f172a') => {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 13px Arial, sans-serif';
        ctx.fillText(label, x, y);
        ctx.fillStyle = color;
        ctx.font = 'bold 19px Arial, sans-serif';
        ctx.fillText(String(val || '—').slice(0, 34), x, y + 24);
      };

      drawField(54, metaY + 28, 'DATE', entry.entryDate);
      drawField(440, metaY + 28, 'LOADING / UNLOADING', entry.movementType);
      drawField(860, metaY + 28, 'STATUS', computeStatus(entry), computeStatus(entry) === 'OUT' ? '#15803d' : '#b45309');

      drawField(54, metaY + 80, 'PARTY NAME', entry.partyName || '—');
      drawField(440, metaY + 80, 'VEHICLE NO.', entry.vehicleNo || '—', '#1F4E78');
      drawField(860, metaY + 80, 'DRIVER MOBILE', entry.mobileNo || '—');

      drawField(54, metaY + 132, 'DRIVER NAME', entry.driverName || '—');
      drawField(440, metaY + 132, 'TIME IN', entry.timeIn || '—');
      drawField(860, metaY + 132, 'TIME OUT', entry.timeOut || '—');

      const imgX = Math.round((W - dw) / 2);
      const imgY = HEADER_H + META_H + 18;
      ctx.strokeStyle = kind === 'OUT' ? '#15803d' : '#2E6B62';
      ctx.lineWidth = 4;
      ctx.strokeRect(imgX - 4, imgY - 4, dw + 8, dh + 8);
      ctx.drawImage(img, imgX, imgY, dw, dh);

      ctx.fillStyle = '#334155';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.fillText(`Downloaded on: ${new Date().toLocaleString('en-IN')}`, 32, H - 18);

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to generate PNG image.'));
          return;
        }
        const safeVeh = String(entry.vehicleNo || entry.id || 'vehicle').replace(/[^a-zA-Z0-9_-]/g, '_');
        downloadBlobSafely(blob, `SKYWINN-GATE-${kind}-CARD-${safeVeh}.png`, 'image/png');
        resolve();
      }, 'image/png');
    };
    img.src = dataUrl;
  });
}

/**
 * Exact Excel replica of Skywinn_Security_Gate_Register.xlsx
 * (Navy #1F4E78 title, Blue #2F5597 subtitle, KPI formulas row 4-5, Teal #2E6B62 header row 6,
 * embedded Vehicle Image (IN) & (OUT), live STATUS formula, dropdown validation).
 */
async function exportSecurityGateExcel(entries, includeImages = true) {
  const ExcelJS = await loadExcelJs();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SKYWINN SCAFFOLDING AND SHUTTERING';
  wb.created = new Date();

  const ws = wb.addWorksheet('Security Gate Register', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 6 }],
  });

  ws.columns = [
    { width: 7 },
    { width: 13 },
    { width: 28 },
    { width: 18 },
    { width: 16 },
    { width: 20 },
    { width: 16 },
    { width: 12 },
    { width: 24 },
    { width: 12 },
    { width: 24 },
    { width: 15 },
  ];

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // Row 1: Title
  ws.mergeCells('A1:L1');
  ws.getCell('A1').value = REGISTER_TITLE;
  ws.getCell('A1').font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
  ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 28;

  // Row 2: Subtitle
  ws.mergeCells('A2:L2');
  ws.getCell('A2').value = REGISTER_SUBTITLE;
  ws.getCell('A2').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5597' } };
  ws.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 20;

  const totalRows = Math.max(100, entries.length);
  const lastRow = 6 + totalRows;

  // Row 4 & 5: KPI strip with exact Excel formulas
  const kpis = [
    ['A4:B4', 'A5:B5', 'TOTAL ENTRIES', `COUNTA(C7:C${lastRow})`, 'FF1F4E78'],
    ['C4:D4', 'C5:D5', 'LOADING', `COUNTIF(D7:D${lastRow},"LOADING")`, 'FF1D4ED8'],
    ['E4:F4', 'E5:F5', 'UNLOADING', `COUNTIF(D7:D${lastRow},"UNLOADING")`, 'FF0F766E'],
    ['G4:H4', 'G5:H5', 'INSIDE GODOWN', `COUNTIF(L7:L${lastRow},"INSIDE GODOWN")`, 'FFB45309'],
    ['I4:L4', 'I5:L5', 'EXITED', `COUNTIF(L7:L${lastRow},"OUT")`, 'FF15803D'],
  ];
  ws.getRow(4).height = 17;
  ws.getRow(5).height = 24;
  for (const [lblRange, valRange, label, formula, textColor] of kpis) {
    ws.mergeCells(lblRange);
    ws.mergeCells(valRange);
    const lc = ws.getCell(lblRange.split(':')[0]);
    lc.value = label;
    lc.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF1F4E78' } };
    lc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
    lc.alignment = { horizontal: 'center', vertical: 'middle' };
    const vc = ws.getCell(valRange.split(':')[0]);
    vc.value = { formula };
    vc.font = { name: 'Arial', size: 13, bold: true, color: { argb: textColor } };
    vc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    vc.alignment = { horizontal: 'center', vertical: 'middle' };
  }
  for (let c = 1; c <= 12; c += 1) {
    ws.getCell(4, c).border = thinBorder;
    ws.getCell(5, c).border = thinBorder;
  }

  // Row 6: Exact 12-column header
  const headers = [
    'S.NO',
    'DATE',
    'PARTY NAME',
    'LOADING / UNLOADING',
    'VEHICLE NO.',
    'DRIVER NAME',
    'MOBILE NO.',
    'TIME IN',
    'VEHICLE IMAGE (IN)',
    'TIME OUT',
    'VEHICLE IMAGE (OUT)',
    'STATUS',
  ];
  ws.getRow(6).height = 28;
  headers.forEach((h, i) => {
    const cell = ws.getCell(6, i + 1);
    cell.value = h;
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E6B62' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder;
  });

  // Rows 7..lastRow
  for (let i = 0; i < totalRows; i += 1) {
    const r = 7 + i;
    const e = entries[i];
    const row = ws.getRow(r);
    const hasInImg = includeImages && e && String(e.vehicleImageInDataUrl || '').startsWith('data:image/');
    const hasOutImg = includeImages && e && String(e.vehicleImageOutDataUrl || '').startsWith('data:image/');
    row.height = hasInImg || hasOutImg ? 76 : e ? 24 : 52;
    const bgArgb = i % 2 === 1 ? 'FFF5F7FA' : 'FFFFFFFF';

    ws.getCell(r, 1).value = i + 1;
    ws.getCell(r, 2).value = e?.entryDate || '';
    ws.getCell(r, 3).value = e?.partyName || '';
    ws.getCell(r, 4).value = e?.movementType || '';
    ws.getCell(r, 4).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"LOADING,UNLOADING"'],
    };
    ws.getCell(r, 5).value = e?.vehicleNo || '';
    ws.getCell(r, 6).value = e?.driverName || '';
    ws.getCell(r, 7).value = e?.mobileNo || '';
    ws.getCell(r, 8).value = e?.timeIn || '';
    ws.getCell(r, 10).value = e?.timeOut || '';
    ws.getCell(r, 12).value = {
      formula: `IF(AND(C${r}="",E${r}=""),"",IF(J${r}<>"","OUT","INSIDE GODOWN"))`,
    };

    for (let c = 1; c <= 12; c += 1) {
      const cell = ws.getCell(r, c);
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.font = { name: 'Arial', size: 10, bold: c === 1 || c === 3 || c === 5 || c === 12 };
      cell.alignment = {
        horizontal: c === 3 || c === 6 ? 'left' : 'center',
        vertical: 'middle',
        wrapText: true,
      };
    }

    if (e) {
      const st = computeStatus(e);
      if (st === 'OUT') {
        ws.getCell(r, 12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        ws.getCell(r, 12).font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF15803D' } };
      } else if (st === 'INSIDE GODOWN') {
        ws.getCell(r, 12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        ws.getCell(r, 12).font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB45309' } };
      }
    }

    if (hasInImg) {
      try {
        const ext = e.vehicleImageInDataUrl.includes('image/png') ? 'png' : 'jpeg';
        const imgId = wb.addImage({ base64: e.vehicleImageInDataUrl.split(',')[1], extension: ext });
        ws.addImage(imgId, { tl: { col: 8.08, row: r - 0.92 }, ext: { width: 120, height: 84 } });
      } catch {
        ws.getCell(r, 9).value = '[Photo attached]';
      }
    }
    if (hasOutImg) {
      try {
        const ext = e.vehicleImageOutDataUrl.includes('image/png') ? 'png' : 'jpeg';
        const imgId = wb.addImage({ base64: e.vehicleImageOutDataUrl.split(',')[1], extension: ext });
        ws.addImage(imgId, { tl: { col: 10.08, row: r - 0.92 }, ext: { width: 120, height: 84 } });
      } catch {
        ws.getCell(r, 11).value = '[Photo attached]';
      }
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlobSafely(
    buf,
    `SKYWINN-Security-Gate-Register-${todayIso()}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

function printSecurityGatePdf(entries, showImages = true) {
  const total = entries.length;
  const loadingCount = entries.filter((e) => e.movementType === 'LOADING').length;
  const unloadingCount = entries.filter((e) => e.movementType === 'UNLOADING').length;
  const insideCount = entries.filter((e) => computeStatus(e) === 'INSIDE GODOWN').length;
  const outCount = entries.filter((e) => computeStatus(e) === 'OUT').length;

  const rowsHtml = entries
    .map((e, i) => {
      const st = computeStatus(e);
      const inImg =
        showImages && String(e.vehicleImageInDataUrl || '').startsWith('data:image/')
          ? `<img src="${escapeHtml(e.vehicleImageInDataUrl)}" class="thumb" alt="IN" />`
          : '—';
      const outImg =
        showImages && String(e.vehicleImageOutDataUrl || '').startsWith('data:image/')
          ? `<img src="${escapeHtml(e.vehicleImageOutDataUrl)}" class="thumb" alt="OUT" />`
          : '—';
      return `<tr class="${i % 2 === 1 ? 'alt' : ''}">
        <td class="c">${i + 1}</td>
        <td class="c">${escapeHtml(e.entryDate || '')}</td>
        <td class="b">${escapeHtml(e.partyName || '')}</td>
        <td class="c b">${escapeHtml(e.movementType || '')}</td>
        <td class="c b">${escapeHtml(e.vehicleNo || '')}</td>
        <td>${escapeHtml(e.driverName || '')}</td>
        <td class="c">${escapeHtml(e.mobileNo || '')}</td>
        <td class="c">${escapeHtml(e.timeIn || '')}</td>
        <td class="c">${inImg}</td>
        <td class="c">${escapeHtml(e.timeOut || '')}</td>
        <td class="c">${outImg}</td>
        <td class="c ${st === 'OUT' ? 'st-out' : 'st-in'}">${escapeHtml(st)}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8" />
    <title>${escapeHtml(REGISTER_TITLE)}</title>
    <style>
      @page { size: A4 landscape; margin: 7mm; }
      * { box-sizing: border-box; }
      body { font-family: Arial, sans-serif; color: #0f172a; font-size: 9.5px; margin: 0; }
      .title { background: #1F4E78; color: #fff; text-align: center; padding: 9px; font-size: 14px; font-weight: 800; }
      .sub { background: #2F5597; color: #fff; text-align: center; padding: 4px; font-size: 9.5px; font-style: italic; }
      .kpis { display: grid; grid-template-columns: repeat(5, 1fr); border: 1px solid #cbd5e1; margin: 6px 0; }
      .kpi { text-align: center; border-right: 1px solid #cbd5e1; padding: 4px; }
      .kpi:last-child { border-right: none; }
      .kpi-lbl { background: #D9E1F2; color: #1F4E78; font-weight: 800; font-size: 8.5px; padding: 2px; }
      .kpi-val { font-size: 13px; font-weight: 800; color: #1F4E78; padding-top: 2px; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      th, td { border: 1px solid #cbd5e1; padding: 3px 4px; vertical-align: middle; word-wrap: break-word; }
      th { background: #2E6B62; color: #fff; font-size: 8.5px; text-align: center; }
      tr.alt td { background: #F5F7FA; }
      .c { text-align: center; }
      .b { font-weight: 700; }
      .st-out { background: #dcfce7 !important; color: #15803d; font-weight: 800; }
      .st-in { background: #fef3c7 !important; color: #b45309; font-weight: 800; }
      .thumb { width: 88px; height: 58px; object-fit: cover; border-radius: 3px; border: 1px solid #94a3b8; display: block; margin: 0 auto; }
      .footer { margin-top: 10px; display: flex; justify-content: space-between; font-size: 9px; font-weight: 700; color: #334155; }
      @media print {
        .title, .sub, .kpi-lbl, th, tr.alt td, .st-out, .st-in { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    </style></head><body>
    <div class="title">${escapeHtml(REGISTER_TITLE)}</div>
    <div class="sub">${escapeHtml(REGISTER_SUBTITLE)}</div>
    <div class="kpis">
      <div class="kpi"><div class="kpi-lbl">TOTAL ENTRIES</div><div class="kpi-val">${total}</div></div>
      <div class="kpi"><div class="kpi-lbl">LOADING</div><div class="kpi-val" style="color:#1d4ed8">${loadingCount}</div></div>
      <div class="kpi"><div class="kpi-lbl">UNLOADING</div><div class="kpi-val" style="color:#0f766e">${unloadingCount}</div></div>
      <div class="kpi"><div class="kpi-lbl">INSIDE GODOWN</div><div class="kpi-val" style="color:#b45309">${insideCount}</div></div>
      <div class="kpi"><div class="kpi-lbl">EXITED</div><div class="kpi-val" style="color:#15803d">${outCount}</div></div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:4%">S.NO</th>
          <th style="width:8%">DATE</th>
          <th style="width:14%">PARTY NAME</th>
          <th style="width:9%">LOADING / UNLOADING</th>
          <th style="width:9%">VEHICLE NO.</th>
          <th style="width:10%">DRIVER NAME</th>
          <th style="width:8%">MOBILE NO.</th>
          <th style="width:6%">TIME IN</th>
          <th style="width:10%">VEHICLE IMAGE (IN)</th>
          <th style="width:6%">TIME OUT</th>
          <th style="width:10%">VEHICLE IMAGE (OUT)</th>
          <th style="width:6%">STATUS</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || '<tr><td colspan="12" class="c" style="padding:18px">No entries found.</td></tr>'}</tbody>
    </table>
    <div class="footer">
      <span>Printed on: ${escapeHtml(new Date().toLocaleString('en-IN'))}</span>
      <span>Security Guard Signature: ______________________</span>
      <span>Godown In-Charge Signature: ______________________</span>
    </div>
  </body></html>`;

  printHtmlCrossBrowser(html, 'SKYWINN Security Gate Register');
}

function LiveCameraModal({ title, onCapture, onFallbackFile, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [camError, setCamError] = useState(() =>
    !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function'
      ? 'Live camera is not available in this browser. Use "Open Device Camera" below.'
      : ''
  );
  const [ready, setReady] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return undefined;
    }
    let cancelled = false;
    stopStream();
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facingMode } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCamError('');
        setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setReady(false);
        setCamError(err?.message || 'Camera permission denied. Use "Open Device Camera" below.');
      });
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode]);

  const takePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const MAX_DIM = 1024;
    let w = v.videoWidth;
    let h = v.videoHeight;
    if (w > MAX_DIM || h > MAX_DIM) {
      if (w >= h) {
        h = Math.round((h * MAX_DIM) / w);
        w = MAX_DIM;
      } else {
        w = Math.round((w * MAX_DIM) / h);
        h = MAX_DIM;
      }
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(v, 0, 0, w, h);
    stopStream();
    onCapture({ dataUrl: c.toDataURL('image/jpeg', 0.8), name: `gate-cam-${Date.now()}.jpg` });
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-3">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border-2 border-[#1F4E78]">
        <div className="bg-[#1F4E78] text-white px-4 py-3 flex items-center justify-between">
          <div className="text-xs font-extrabold uppercase flex items-center gap-1.5">
            <Camera size={15} />
            {title}
          </div>
          <button type="button" onClick={() => { stopStream(); onClose(); }} className="p-1 cursor-pointer">
            <X size={18} />
          </button>
        </div>
        <div className="p-4 space-y-3 text-center">
          {camError ? (
            <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-lg p-3 text-xs">
              {camError}
            </div>
          ) : (
            <video ref={videoRef} playsInline muted className="w-full max-h-[340px] bg-black rounded-lg object-cover" />
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {ready && (
              <button
                type="button"
                onClick={takePhoto}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera size={14} /> Capture Photo
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setReady(false);
                setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
              }}
              className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={13} /> Flip Camera
            </button>
            <label className="px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1F4E78] border border-blue-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Upload size={13} /> Open Device Camera / Gallery
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    stopStream();
                    onFallbackFile(f);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SecurityGateRegisterView({
  user,
  challans = [],
  parties = [],
  onBack,
}) {
  const sKey = useMemo(() => storageKey(user), [user]);
  const canAdd = hasTaskPermission(user, 'SECURITY_GATE_ADD');
  const canEdit = hasTaskPermission(user, 'SECURITY_GATE_EDIT');
  const canDelete = hasTaskPermission(user, 'SECURITY_GATE_DELETE');
  const canDownloadImage = hasTaskPermission(user, 'SECURITY_GATE_DOWNLOAD_IMAGE');

  const [entries, setEntries] = useState([]);
  const [localMode, setLocalMode] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterDate, setFilterDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [exitMode, setExitMode] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewPhoto, setPreviewPhoto] = useState(null); // { entry, kind: 'IN' | 'OUT' }
  const [cameraTarget, setCameraTarget] = useState(null); // 'IN' | 'OUT' | null

  // Form state matching exact 12 Excel columns
  const [entryDate, setEntryDate] = useState(todayIso());
  const [partyName, setPartyName] = useState('');
  const [movementType, setMovementType] = useState('LOADING');
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [mobileNo, setMobileNo] = useState('');
  const [timeIn, setTimeIn] = useState('');
  const [vehicleImageInDataUrl, setVehicleImageInDataUrl] = useState('');
  const [vehicleImageInName, setVehicleImageInName] = useState('');
  const [timeOut, setTimeOut] = useState('');
  const [vehicleImageOutDataUrl, setVehicleImageOutDataUrl] = useState('');
  const [vehicleImageOutName, setVehicleImageOutName] = useState('');

  const { drivers: savedDrivers } = useDriverDirectory([challans]);

  useEffect(() => {
    let active = true;
    apiRequest('/api/company/security-gate-entries')
      .then((list) => {
        if (!active) return;
        const rows = Array.isArray(list) ? list : [];
        const localOnly = loadLocalEntries(sKey).filter((x) => String(x?.id || '').startsWith('local-'));
        const merged = localOnly.length > 0 ? [...localOnly, ...rows] : rows;
        setEntries(merged);
        setLocalMode(false);
        saveLocalEntries(sKey, merged);
      })
      .catch((err) => {
        if (!active) return;
        if (isMissingEndpointErr(err)) {
          setLocalMode(true);
          setEntries(loadLocalEntries(sKey));
        } else {
          showTopToast('error', err?.message || 'Could not load Security Gate Register.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sKey]);

  const partyNames = useMemo(() => {
    const set = new Set();
    for (const p of parties || []) {
      if (p.name) set.add(String(p.name).toUpperCase());
    }
    return Array.from(set).sort();
  }, [parties]);

  const kpis = useMemo(() => {
    const total = entries.length;
    const loadingCount = entries.filter((e) => e.movementType === 'LOADING').length;
    const unloadingCount = entries.filter((e) => e.movementType === 'UNLOADING').length;
    const insideCount = entries.filter((e) => computeStatus(e) === 'INSIDE GODOWN').length;
    const exitedCount = entries.filter((e) => computeStatus(e) === 'OUT').length;
    return { total, loadingCount, unloadingCount, insideCount, exitedCount };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filterDate && e.entryDate !== filterDate) return false;
      if (filterType !== 'ALL' && e.movementType !== filterType) return false;
      if (filterStatus !== 'ALL' && computeStatus(e) !== filterStatus) return false;
      if (!q) return true;
      return `${e.entryDate} ${e.partyName} ${e.movementType} ${e.vehicleNo} ${e.driverName} ${e.mobileNo} ${e.timeIn} ${e.timeOut} ${computeStatus(e)}`
        .toLowerCase()
        .includes(q);
    });
  }, [entries, search, filterType, filterStatus, filterDate]);

  const openNewEntry = () => {
    if (!canAdd) return;
    setEditingId(null);
    setExitMode(false);
    setEntryDate(todayIso());
    setPartyName('');
    setMovementType('LOADING');
    setVehicleNo('');
    setDriverName('');
    setMobileNo('');
    setTimeIn(nowTimeStr());
    setVehicleImageInDataUrl('');
    setVehicleImageInName('');
    setTimeOut('');
    setVehicleImageOutDataUrl('');
    setVehicleImageOutName('');
    setModalOpen(true);
  };

  const openEditEntry = (e, markExit = false) => {
    if (!canEdit) return;
    setEditingId(e.id);
    setExitMode(markExit);
    setEntryDate(e.entryDate || todayIso());
    setPartyName(e.partyName || '');
    setMovementType(e.movementType || 'LOADING');
    setVehicleNo(e.vehicleNo || '');
    setDriverName(e.driverName || '');
    setMobileNo(e.mobileNo || '');
    setTimeIn(e.timeIn || '');
    setVehicleImageInDataUrl(e.vehicleImageInDataUrl || '');
    setVehicleImageInName(e.vehicleImageInName || '');
    setTimeOut(markExit ? (e.timeOut || nowTimeStr()) : (e.timeOut || ''));
    setVehicleImageOutDataUrl(e.vehicleImageOutDataUrl || '');
    setVehicleImageOutName(e.vehicleImageOutName || '');
    setModalOpen(true);
  };

  const handlePhotoUpload = async (kind, file) => {
    if (!file) return;
    try {
      const { dataUrl, name } = await compressImageFile(file);
      if (kind === 'IN') {
        setVehicleImageInDataUrl(dataUrl);
        setVehicleImageInName(name);
      } else {
        setVehicleImageOutDataUrl(dataUrl);
        setVehicleImageOutName(name);
      }
      showTopToast('success', `Vehicle ${kind} photo attached!`);
    } catch (err) {
      showDataPopup('error', 'PHOTO NOT ATTACHED', err?.message || 'Could not process image.');
    }
  };

  const handleSaveEntry = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    if (editingId != null ? !canEdit : !canAdd) {
      showDataPopup('error', 'PERMISSION DENIED', 'You do not have permission to save this entry.');
      return;
    }
    const cleanParty = String(partyName || '').trim().toUpperCase();
    const cleanVehicle = String(vehicleNo || '').trim().toUpperCase();
    if (!cleanParty && !cleanVehicle) {
      showDataPopup('error', 'DATA IS NOT SAVED', 'Please enter Party Name or Vehicle No.');
      return;
    }

    const payload = {
      entryDate: entryDate || todayIso(),
      partyName: cleanParty,
      movementType: movementType === 'UNLOADING' ? 'UNLOADING' : 'LOADING',
      vehicleNo: cleanVehicle,
      driverName: String(driverName || '').trim(),
      mobileNo: String(mobileNo || '').trim(),
      timeIn: String(timeIn || '').trim(),
      vehicleImageInDataUrl,
      vehicleImageInName,
      timeOut: String(timeOut || '').trim(),
      vehicleImageOutDataUrl,
      vehicleImageOutName,
    };

    setSaving(true);
    try {
      if (localMode || (editingId != null && String(editingId).startsWith('local-'))) {
        const now = new Date().toISOString();
        const st = computeStatus(payload);
        if (editingId != null) {
          const next = entries.map((x) => (x.id === editingId ? { ...x, ...payload, status: st, updatedAt: now } : x));
          setEntries(next);
          saveLocalEntries(sKey, next);
          showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', 'Security Gate Register entry updated.');
        } else {
          const created = { id: `local-${Date.now()}`, ...payload, status: st, createdAt: now, updatedAt: now };
          const next = [created, ...entries];
          setEntries(next);
          saveLocalEntries(sKey, next);
          showDataPopup('success', 'DATA IS SUCCESSFULLY SAVED', 'Vehicle entry saved to Security Gate Register.');
        }
        setModalOpen(false);
        return;
      }

      if (editingId != null) {
        const updated = await apiRequest(`/api/company/security-gate-entries/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        const next = entries.map((x) => (x.id === editingId ? updated : x));
        setEntries(next);
        saveLocalEntries(sKey, next);
        showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', 'Security Gate Register entry updated.');
      } else {
        const created = await apiRequest('/api/company/security-gate-entries', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const next = [created, ...entries];
        setEntries(next);
        saveLocalEntries(sKey, next);
        showDataPopup('success', 'DATA IS SUCCESSFULLY SAVED', 'Vehicle entry saved to Security Gate Register.');
      }
      setModalOpen(false);
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT SAVED', `${err?.message || 'Failed to save entry.'}${code}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (e) => {
    if (!canDelete) return;
    if (!await showConfirmPopup(`Delete Security Gate entry for ${e.vehicleNo || e.partyName || 'vehicle'} (${e.entryDate})?`)) {
      return;
    }
    try {
      if (!localMode && !String(e.id || '').startsWith('local-')) {
        await apiRequest(`/api/company/security-gate-entries/${e.id}`, { method: 'DELETE' });
      }
      const next = entries.filter((x) => x.id !== e.id);
      setEntries(next);
      saveLocalEntries(sKey, next);
      showTopToast('success', 'Security Gate entry deleted.');
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT DELETED', `${err?.message || 'Delete failed.'}${code}`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-[4px] bg-[#1F4E78] text-white text-xs font-bold cursor-pointer"
            >
              ← Back
            </button>
          )}
          <div>
            <h1 className="text-[22px] sm:text-[24px] font-bold text-[#1F4E78] flex items-center gap-2">
              <ShieldCheck className="text-[#2E6B62]" size={24} />
              Security Gate Register
            </h1>
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 inline-flex items-center gap-1 mt-0.5">
              <ShieldAlert size={13} />
              Isolated Vehicle IN/OUT Register — NOT added to Stock, Godown Sheet, Master Sheet, or Balance Sheets
              {localMode && ' (saved in browser until backend redeploys)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportSecurityGateExcel(filteredEntries, canDownloadImage)}
            className="h-[38px] px-3.5 bg-[#15803d] hover:bg-[#166534] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={15} />
            Excel
          </button>
          <button
            type="button"
            onClick={() => printSecurityGatePdf(filteredEntries, true)}
            className="h-[38px] px-3.5 bg-[#1F4E78] hover:bg-[#163a5a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={15} />
            Print / PDF
          </button>
          {canAdd && (
            <button
              type="button"
              onClick={openNewEntry}
              className="h-[38px] px-4 bg-[#2E6B62] hover:bg-[#23544d] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              New Vehicle Entry (IN)
            </button>
          )}
        </div>
      </div>

      {/* Exact Excel Banner + 5 KPI Strip */}
      <div className="rounded-md overflow-hidden border border-[#1F4E78]/30 shadow-sm">
        <div className="bg-[#1F4E78] text-white text-center font-extrabold text-sm sm:text-base py-2.5 px-3 tracking-wide">
          {REGISTER_TITLE}
        </div>
        <div className="bg-[#2F5597] text-white text-center text-[11px] italic py-1.5 px-3">
          {REGISTER_SUBTITLE}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 bg-white divide-x divide-y sm:divide-y-0 divide-slate-200">
          {[
            { label: 'TOTAL ENTRIES', value: kpis.total, color: 'text-[#1F4E78]' },
            { label: 'LOADING', value: kpis.loadingCount, color: 'text-blue-700' },
            { label: 'UNLOADING', value: kpis.unloadingCount, color: 'text-teal-700' },
            { label: 'INSIDE GODOWN', value: kpis.insideCount, color: 'text-amber-700' },
            { label: 'EXITED', value: kpis.exitedCount, color: 'text-emerald-700' },
          ].map((k) => (
            <div key={k.label} className="text-center">
              <div className="bg-[#D9E1F2] text-[#1F4E78] text-[10px] font-extrabold py-1 uppercase">
                {k.label}
              </div>
              <div className={`text-xl font-extrabold py-1.5 ${k.color}`}>{k.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search party, vehicle no., driver, mobile..."
            className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded text-xs bg-white"
          />
        </div>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
        />
        {filterDate && (
          <button
            type="button"
            onClick={() => setFilterDate('')}
            className="px-2 py-2 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            All Dates
          </button>
        )}
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
        >
          <option value="ALL">Loading &amp; Unloading</option>
          <option value="LOADING">LOADING</option>
          <option value="UNLOADING">UNLOADING</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
        >
          <option value="ALL">All Status</option>
          <option value="INSIDE GODOWN">INSIDE GODOWN</option>
          <option value="OUT">OUT (Exited)</option>
        </select>
      </div>

      {/* Exact 12-Column Excel Table */}
      <div className="bg-white rounded-[4px] border border-slate-300 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#2E6B62] text-white text-[11px] font-bold uppercase text-center">
                <th className="border border-white/25 px-2 py-2.5 w-12">S.NO</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">DATE</th>
                <th className="border border-white/25 px-3 py-2.5 text-left min-w-[160px]">PARTY NAME</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">LOADING /<br />UNLOADING</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">VEHICLE NO.</th>
                <th className="border border-white/25 px-2.5 py-2.5 text-left whitespace-nowrap">DRIVER NAME</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">MOBILE NO.</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">TIME IN</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">VEHICLE IMAGE<br />(IN)</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">TIME OUT</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">VEHICLE IMAGE<br />(OUT)</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">STATUS</th>
                <th className="border border-white/25 px-2 py-2.5 whitespace-nowrap">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-10 text-center text-sm text-slate-500">
                    Loading Security Gate Register...
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-sm text-slate-500">
                    No vehicle entries yet. Click <strong>New Vehicle Entry (IN)</strong> to record the first vehicle.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e, idx) => {
                  const st = computeStatus(e);
                  const hasIn = String(e.vehicleImageInDataUrl || '').startsWith('data:image/');
                  const hasOut = String(e.vehicleImageOutDataUrl || '').startsWith('data:image/');
                  return (
                    <tr
                      key={e.id}
                      className={`border-b border-slate-200 hover:bg-blue-50/40 ${
                        idx % 2 === 1 ? 'bg-[#F5F7FA]' : 'bg-white'
                      }`}
                    >
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-bold text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center whitespace-nowrap font-semibold">
                        {e.entryDate || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-2 font-bold text-slate-900">
                        {e.partyName || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            e.movementType === 'UNLOADING'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {e.movementType}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-mono font-bold text-[#1F4E78] whitespace-nowrap">
                        {e.vehicleNo || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-2 font-semibold text-slate-800">
                        {e.driverName || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-mono text-[11px] whitespace-nowrap">
                        {e.mobileNo || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-bold text-slate-800 whitespace-nowrap">
                        {e.timeIn || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1.5 text-center">
                        {hasIn ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto({ entry: e, kind: 'IN' })}
                            className="inline-flex flex-col items-center gap-0.5 cursor-pointer group"
                            title="View Entry Vehicle Photo"
                          >
                            <img
                              src={e.vehicleImageInDataUrl}
                              alt="Vehicle IN"
                              className="w-16 h-12 object-cover rounded border border-emerald-400 group-hover:scale-105 transition"
                            />
                            <span className="text-[9px] font-bold text-emerald-700">View IN</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-bold text-slate-800 whitespace-nowrap">
                        {e.timeOut || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1.5 text-center">
                        {hasOut ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto({ entry: e, kind: 'OUT' })}
                            className="inline-flex flex-col items-center gap-0.5 cursor-pointer group"
                            title="View Exit Vehicle Photo"
                          >
                            <img
                              src={e.vehicleImageOutDataUrl}
                              alt="Vehicle OUT"
                              className="w-16 h-12 object-cover rounded border border-blue-400 group-hover:scale-105 transition"
                            />
                            <span className="text-[9px] font-bold text-blue-700">View OUT</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center whitespace-nowrap">
                        {st === 'OUT' ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                            OUT
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[10px]">
                            INSIDE GODOWN
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center justify-center gap-1">
                          {canEdit && st === 'INSIDE GODOWN' && (
                            <button
                              type="button"
                              onClick={() => openEditEntry(e, true)}
                              title="Mark Vehicle OUT & capture exit photo"
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                            >
                              <LogOut size={11} /> OUT
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditEntry(e, false)}
                              title="Edit Entry"
                              className="p-1.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                            >
                              <Edit3 size={12} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(e)}
                              title="Delete Entry"
                              className="p-1.5 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit / Mark Exit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3">
          <form
            onSubmit={handleSaveEntry}
            className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[94vh] flex flex-col overflow-hidden border-2 border-[#1F4E78]"
          >
            <div className={`${exitMode ? 'bg-emerald-700' : 'bg-[#1F4E78]'} text-white px-5 py-3 flex items-center justify-between`}>
              <div>
                <h2 className="font-extrabold text-sm sm:text-base uppercase">
                  {exitMode
                    ? 'Mark Vehicle Exit (OUT) — Security Gate Register'
                    : editingId != null
                      ? 'Edit Security Gate Register Entry'
                      : 'New Vehicle Entry (IN) — Security Gate Register'}
                </h2>
                <p className="text-[11px] text-blue-100">
                  Capture live camera photo or upload image from gallery
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Date *</label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Loading / Unloading *</label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded font-bold bg-white"
                  >
                    <option value="LOADING">LOADING</option>
                    <option value="UNLOADING">UNLOADING</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Party Name</label>
                  <input
                    type="text"
                    list="sg-party-list"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value.toUpperCase())}
                    placeholder="Enter or pick party name"
                    className="w-full px-3 py-2 border border-slate-300 rounded font-semibold uppercase"
                  />
                  <datalist id="sg-party-list">
                    {partyNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Vehicle No.</label>
                  <VehicleNoAutocomplete
                    value={vehicleNo}
                    onChange={setVehicleNo}
                    drivers={savedDrivers}
                    onSelectDriver={(d) => {
                      setVehicleNo(d.vehicleNo || '');
                      if (d.driverName) setDriverName(d.driverName);
                      if (d.driverMobile) setMobileNo(d.driverMobile);
                    }}
                    onExactMatch={(d) => {
                      if (d.driverName && !driverName) setDriverName(d.driverName);
                      if (d.driverMobile && !mobileNo) setMobileNo(d.driverMobile);
                    }}
                    placeholder="e.g. CH01AB1234"
                    className="w-full px-3 py-2 border border-slate-300 rounded font-mono font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Driver Name</label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Driver name"
                    className="w-full px-3 py-2 border border-slate-300 rounded font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 uppercase">Mobile No.</label>
                  <input
                    type="tel"
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    placeholder="Driver mobile number"
                    className="w-full px-3 py-2 border border-slate-300 rounded font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Entry (IN) & Exit (OUT) Time + Photos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* IN Card */}
                <div className="border-2 border-teal-200 bg-teal-50/40 rounded-lg p-3 space-y-2.5">
                  <div className="font-extrabold text-teal-900 uppercase flex items-center justify-between">
                    <span>Entry Details (IN)</span>
                    <button
                      type="button"
                      onClick={() => setTimeIn(nowTimeStr())}
                      className="text-[10px] px-2 py-0.5 rounded bg-teal-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Clock size={10} /> Set Now
                    </button>
                  </div>
                  <input
                    type="text"
                    value={timeIn}
                    onChange={(e) => setTimeIn(e.target.value)}
                    placeholder="e.g. 10:30 AM"
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white font-bold"
                  />
                  <div className="text-[10.5px] font-bold text-slate-700 uppercase">Vehicle Image (IN)</div>
                  {vehicleImageInDataUrl ? (
                    <div className="relative">
                      <img
                        src={vehicleImageInDataUrl}
                        alt="Vehicle IN"
                        className="w-full h-36 object-cover rounded border-2 border-teal-500 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVehicleImageInDataUrl('');
                          setVehicleImageInName('');
                        }}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600 text-white cursor-pointer"
                        title="Remove IN Photo"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className="h-24 rounded border-2 border-dashed border-teal-300 bg-white flex flex-col items-center justify-center text-teal-700 text-[10px] font-bold">
                      <Camera size={22} className="mb-1 opacity-70" />
                      No Entry Photo Yet
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCameraTarget('IN')}
                      className="flex-1 py-2 rounded bg-[#1F4E78] hover:bg-[#163a5a] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera size={13} /> Camera (IN)
                    </button>
                    <label className="flex-1 py-2 rounded bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer">
                      <Upload size={13} /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(ev) => {
                          const f = ev.target.files?.[0];
                          if (f) handlePhotoUpload('IN', f);
                          ev.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* OUT Card */}
                <div className="border-2 border-emerald-200 bg-emerald-50/40 rounded-lg p-3 space-y-2.5">
                  <div className="font-extrabold text-emerald-900 uppercase flex items-center justify-between">
                    <span>Exit Details (OUT)</span>
                    <button
                      type="button"
                      onClick={() => setTimeOut(nowTimeStr())}
                      className="text-[10px] px-2 py-0.5 rounded bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Clock size={10} /> Set Now
                    </button>
                  </div>
                  <input
                    type="text"
                    value={timeOut}
                    onChange={(e) => setTimeOut(e.target.value)}
                    placeholder="Leave blank if still inside"
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white font-bold"
                  />
                  <div className="text-[10.5px] font-bold text-slate-700 uppercase">Vehicle Image (OUT)</div>
                  {vehicleImageOutDataUrl ? (
                    <div className="relative">
                      <img
                        src={vehicleImageOutDataUrl}
                        alt="Vehicle OUT"
                        className="w-full h-36 object-cover rounded border-2 border-emerald-500 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVehicleImageOutDataUrl('');
                          setVehicleImageOutName('');
                        }}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600 text-white cursor-pointer"
                        title="Remove OUT Photo"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className="h-24 rounded border-2 border-dashed border-emerald-300 bg-white flex flex-col items-center justify-center text-emerald-700 text-[10px] font-bold">
                      <Camera size={22} className="mb-1 opacity-70" />
                      No Exit Photo Yet
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCameraTarget('OUT')}
                      className="flex-1 py-2 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera size={13} /> Camera (OUT)
                    </button>
                    <label className="flex-1 py-2 rounded bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer">
                      <Upload size={13} /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(ev) => {
                          const f = ev.target.files?.[0];
                          if (f) handlePhotoUpload('OUT', f);
                          ev.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2 text-[11px] font-bold flex items-center justify-between">
                <span className="text-slate-600">AUTO STATUS (matches Excel formula):</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    String(timeOut || '').trim()
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {String(timeOut || '').trim() ? 'OUT' : 'INSIDE GODOWN'}
                </span>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded border border-slate-300 bg-white text-xs font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`px-6 py-2 rounded text-white text-xs font-bold uppercase cursor-pointer disabled:opacity-60 ${
                  exitMode ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#2E6B62] hover:bg-[#23544d]'
                }`}
              >
                {saving ? 'SAVING...' : exitMode ? 'MARK OUT & SAVE' : editingId != null ? 'UPDATE ENTRY' : 'SAVE ENTRY'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Size Vehicle Image Preview & Download Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="bg-[#1F4E78] text-white px-5 py-3 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm uppercase">
                  Vehicle Image ({previewPhoto.kind}) — {previewPhoto.entry.vehicleNo || 'Vehicle'}
                </h3>
                <p className="text-[11px] text-blue-200">
                  {previewPhoto.entry.partyName || '—'} | {previewPhoto.entry.entryDate} | Time {previewPhoto.kind}:{' '}
                  {previewPhoto.kind === 'OUT' ? previewPhoto.entry.timeOut || '—' : previewPhoto.entry.timeIn || '—'}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewPhoto(null)} className="p-1 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 flex flex-col items-center gap-3">
              <img
                src={
                  previewPhoto.kind === 'OUT'
                    ? previewPhoto.entry.vehicleImageOutDataUrl
                    : previewPhoto.entry.vehicleImageInDataUrl
                }
                alt={`Vehicle ${previewPhoto.kind}`}
                className="w-full max-h-[58vh] object-contain rounded border border-slate-300 bg-slate-50"
              />
              {canDownloadImage ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadRawGatePhoto(previewPhoto.entry, previewPhoto.kind)}
                    className="px-3.5 py-2 rounded bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} /> Photo Only
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await downloadGatePhotoCard(previewPhoto.entry, previewPhoto.kind);
                        showTopToast('success', 'Vehicle photo card downloaded!');
                      } catch (err) {
                        showTopToast('error', err?.message || 'Download failed.');
                      }
                    }}
                    className="px-3.5 py-2 rounded bg-[#2E6B62] hover:bg-[#23544d] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} /> Photo + Full Details (PNG)
                  </button>
                </div>
              ) : (
                <span className="text-xs font-bold text-slate-500 inline-flex items-center gap-1">
                  <Lock size={13} /> Image download permission controlled by Owner
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {cameraTarget && (
        <LiveCameraModal
          title={`Capture Vehicle Photo (${cameraTarget})`}
          onCapture={({ dataUrl, name }) => {
            if (cameraTarget === 'IN') {
              setVehicleImageInDataUrl(dataUrl);
              setVehicleImageInName(name);
            } else {
              setVehicleImageOutDataUrl(dataUrl);
              setVehicleImageOutName(name);
            }
            showTopToast('success', `Vehicle ${cameraTarget} photo captured!`);
            setCameraTarget(null);
          }}
          onFallbackFile={async (file) => {
            const target = cameraTarget;
            setCameraTarget(null);
            await handlePhotoUpload(target, file);
          }}
          onClose={() => setCameraTarget(null)}
        />
      )}
    </div>
  );
}
