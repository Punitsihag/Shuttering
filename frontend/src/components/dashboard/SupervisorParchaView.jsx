import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ClipboardList,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { useDriverDirectory } from '../../utils/driverDirectory';
import { downloadBlobSafely, loadExcelJs, printHtmlCrossBrowser } from '../../utils/printDownloadHelper';
import { getFinancialYearForDate } from '../../utils/financialYear';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { showConfirmPopup, showDataPopup, showTopToast } from './TopToast';

const COMPANY_TITLE = 'SKYWINN SCAFFOLDING AND SHUTTERING';
const SUBTITLE = 'SUPERVISOR PARCHA — MATERIAL LOADING / UNLOADING SLIP';
const DEFAULT_SUPERVISORS = ['OM PARKASH', 'VIPIN', 'VIJAY', 'DEEPAK'];
const UNIT_OPTIONS = ['PCS', 'SET', 'MTR', 'KG', 'BUNDLE'];
const CONDITION_OPTIONS = ['OK', 'DAMAGE', 'SHORT', 'EXTRA'];
const DAMAGE_SHORT_RE = /\b(damage|damaged|dmg|short|shortage|broken|missing|crack|cracked|bent|loss|lost|defective)\b/i;

function todayIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isDamageOrShortItem(item) {
  if (!item) return false;
  const cond = String(item.condition || '').trim().toUpperCase();
  if (cond === 'DAMAGE' || cond === 'SHORT') return true;
  const txt = `${item.description || ''} ${item.remarks || ''}`;
  return DAMAGE_SHORT_RE.test(txt);
}

function makeEmptyRow(srNo) {
  return {
    srNo,
    description: '',
    qty: '',
    unit: 'PCS',
    condition: 'OK',
    remarks: '',
    imageDataUrl: '',
    imageName: '',
  };
}

function makeInitial20Rows(existingItems = []) {
  const count = Math.max(20, (existingItems || []).length);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const src = existingItems?.[i];
    if (src) {
      out.push({
        srNo: i + 1,
        description: String(src.description || '').toUpperCase(),
        qty: src.qty !== undefined && src.qty !== null && src.qty !== '' ? String(src.qty) : '',
        unit: String(src.unit || 'PCS').toUpperCase(),
        condition: String(src.condition || 'OK').toUpperCase(),
        remarks: src.remarks || '',
        imageDataUrl: src.imageDataUrl || '',
        imageName: src.imageName || '',
      });
    } else {
      out.push(makeEmptyRow(i + 1));
    }
  }
  return out;
}

function isMissingEndpointErr(err) {
  const msg = String(err?.message || '');
  return err?.status === 404 || err?.status === 405 || /not supported|404|405/i.test(msg);
}

function parchaStorageKey(user) {
  return `skywinn_supervisor_parchas_v1_${user?.companyId || user?.id || 'default'}`;
}

function supervisorsStorageKey(user) {
  return `skywinn_supervisor_names_v1_${user?.companyId || user?.id || 'default'}`;
}

function deletedParchasStorageKey(user) {
  return `skywinn_supervisor_parchas_deleted_v1_${user?.companyId || user?.id || 'default'}`;
}

function loadLocalJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveLocalJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Compresses an uploaded image client-side (max 1024px, JPEG 0.78) so uploads are fast
 * on mobile/slow PCs and stay compact inside DB & localStorage.
 */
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
          name: file.name || `photo-${Date.now()}.jpg`,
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

function downloadRawImage(item, parcha) {
  if (!item?.imageDataUrl) return;
  const safeCh = String(parcha?.challanNo || parcha?.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeDesc = String(item?.description || 'item').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
  const blob = dataUrlToBlob(item.imageDataUrl);
  downloadBlobSafely(blob, `SKYWINN-DMG-${safeCh}-${safeDesc}.jpg`, blob.type);
}

function downloadKataParchiRawImage(parcha) {
  if (!parcha?.kataParchiImageDataUrl) return;
  const safeCh = String(parcha?.challanNo || parcha?.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeVeh = String(parcha?.vehicleNo || 'vehicle').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  const blob = dataUrlToBlob(parcha.kataParchiImageDataUrl);
  downloadBlobSafely(blob, `SKYWINN-KATA-PARCHI-${safeCh}-${safeVeh}.jpg`, blob.type);
}

async function downloadKataParchiWithDetailsCard(parcha) {
  if (!parcha?.kataParchiImageDataUrl) return;
  await new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onerror = () => reject(new Error('Could not load Kata Parchi photo to build detail card.'));
    img.onload = () => {
      const W = 1400;
      const HEADER_H = 104;
      const META_H = 210;
      const maxImgW = W - 48;
      const maxImgH = 1650;
      let dw = img.width;
      let dh = img.height;
      const ratio = Math.min(maxImgW / dw, maxImgH / dh, 2.5);
      dw = Math.round(dw * ratio);
      dh = Math.round(dh * ratio);
      const FOOTER_H = 54;
      const H = HEADER_H + META_H + dh + 56 + FOOTER_H;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#01276B';
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText(COMPANY_TITLE, 36, 48);
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText('SUPERVISOR PARCHA — VEHICLE KATA PARCHI (FULL SIZE)', 36, 80);

      const metaY = HEADER_H + 18;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.fillRect(24, metaY, W - 48, META_H - 18);
      ctx.strokeRect(24, metaY, W - 48, META_H - 18);

      const drawField = (x, y, label, value, color = '#0f172a') => {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 14px Arial, sans-serif';
        ctx.fillText(label, x, y);
        ctx.fillStyle = color;
        ctx.font = 'bold 20px Arial, sans-serif';
        ctx.fillText(String(value || '—').slice(0, 38), x, y + 25);
      };

      drawField(48, metaY + 30, 'DATE', parcha.parchaDate);
      drawField(480, metaY + 30, 'TYPE', parcha.movementType);
      drawField(920, metaY + 30, 'KATA PARCHI WT', parcha.challanNo || '—', '#15803d');

      drawField(48, metaY + 86, 'PARTY NAME', parcha.partyName || '—');
      drawField(480, metaY + 86, 'SUPERVISOR NAME', parcha.supervisorName || '—');
      drawField(920, metaY + 86, 'VEHICLE NO.', parcha.vehicleNo || '—', '#01276B');

      drawField(48, metaY + 142, 'DRIVER NAME / MOBILE', `${parcha.driverName || '—'} ${parcha.driverMobile ? `(${parcha.driverMobile})` : ''}`);
      drawField(480, metaY + 142, 'TOTAL QUANTITY', `${parcha.totalQuantity || 0} PCS`);
      drawField(920, metaY + 142, 'DOCUMENT', 'VEHICLE KATA PARCHI', '#15803d');

      const imgX = Math.round((W - dw) / 2);
      const imgY = HEADER_H + META_H + 18;
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 4;
      ctx.strokeRect(imgX - 4, imgY - 4, dw + 8, dh + 8);
      ctx.drawImage(img, imgX, imgY, dw, dh);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px Arial, sans-serif';
      ctx.fillText(
        `Time In/Out: ${parcha.timeInOut || '—'}   |   Downloaded on: ${new Date().toLocaleString('en-IN')}`,
        28,
        H - 20
      );

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to generate PNG image.'));
          return;
        }
        const safeCh = String(parcha?.challanNo || parcha?.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeVeh = String(parcha?.vehicleNo || 'vehicle').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
        downloadBlobSafely(blob, `SKYWINN-KATA-PARCHI-CARD-${safeCh}-${safeVeh}.png`, 'image/png');
        resolve();
      }, 'image/png');
    };
    img.src = parcha.kataParchiImageDataUrl;
  });
}

/**
 * Generates and downloads a branded PNG evidence card containing the uploaded photo
 * PLUS all Supervisor Parcha details (Date, Party, Challan, Supervisor, Driver, Vehicle,
 * Item, Qty, Unit, Condition, Remarks).
 */
async function downloadImageWithDetailsCard(item, parcha) {
  if (!item?.imageDataUrl) return;
  await new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onerror = () => reject(new Error('Could not load photo to build detail card.'));
    img.onload = () => {
      const W = 1000;
      const HEADER_H = 88;
      const META_H = 190;
      const maxImgW = W - 64;
      const maxImgH = 680;
      let dw = img.width;
      let dh = img.height;
      const ratio = Math.min(maxImgW / dw, maxImgH / dh, 1);
      dw = Math.round(dw * ratio);
      dh = Math.round(dh * ratio);
      const FOOTER_H = 48;
      const H = HEADER_H + META_H + dh + 48 + FOOTER_H;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // White background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Header bar
      ctx.fillStyle = '#01276B';
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.fillText(COMPANY_TITLE, 32, 40);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 14px Arial, sans-serif';
      ctx.fillText('SUPERVISOR PARCHA — DAMAGE / SHORT EVIDENCE CARD', 32, 66);

      // Metadata grid box
      const metaY = HEADER_H + 16;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.fillRect(32, metaY, W - 64, META_H - 16);
      ctx.strokeRect(32, metaY, W - 64, META_H - 16);

      const drawField = (x, y, label, value, color = '#0f172a') => {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 12px Arial, sans-serif';
        ctx.fillText(label, x, y);
        ctx.fillStyle = color;
        ctx.font = 'bold 16px Arial, sans-serif';
        ctx.fillText(String(value || '—').slice(0, 36), x, y + 20);
      };

      drawField(50, metaY + 26, 'DATE', parcha.parchaDate);
      drawField(340, metaY + 26, 'TYPE', parcha.movementType);
      drawField(640, metaY + 26, 'KATA PARCHI WT', parcha.challanNo || '—');

      drawField(50, metaY + 76, 'PARTY NAME', parcha.partyName || '—');
      drawField(340, metaY + 76, 'SUPERVISOR NAME', parcha.supervisorName || '—');
      drawField(640, metaY + 76, 'VEHICLE NO.', parcha.vehicleNo || '—');

      drawField(50, metaY + 126, 'DRIVER NAME / MOBILE', `${parcha.driverName || '—'} ${parcha.driverMobile ? `(${parcha.driverMobile})` : ''}`);
      drawField(
        340,
        metaY + 126,
        'ITEM / QTY / UNIT',
        `${item.description || '—'} — ${item.qty || 0} ${item.unit || 'PCS'}`
      );
      drawField(
        640,
        metaY + 126,
        'CONDITION',
        `${item.condition || 'DAMAGE'}${item.remarks ? ` | ${item.remarks}` : ''}`,
        '#b91c1c'
      );

      // Photo frame
      const imgX = Math.round((W - dw) / 2);
      const imgY = HEADER_H + META_H + 16;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.strokeRect(imgX - 3, imgY - 3, dw + 6, dh + 6);
      ctx.drawImage(img, imgX, imgY, dw, dh);

      // Footer
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillText(
        `Time In/Out: ${parcha.timeInOut || '—'}   |   Downloaded on: ${new Date().toLocaleString('en-IN')}`,
        32,
        H - 18
      );

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to generate PNG image.'));
          return;
        }
        const safeCh = String(parcha?.challanNo || parcha?.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeDesc = String(item?.description || 'item').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
        downloadBlobSafely(blob, `SKYWINN-PARCHA-EVIDENCE-${safeCh}-${safeDesc}.png`, 'image/png');
        resolve();
      }, 'image/png');
    };
    img.src = item.imageDataUrl;
  });
}

/**
 * Exact Excel replica of Skywinn_Supervisor_Parcha.xlsx (+ optional embedded Damage/Short Photos sheet).
 */
async function exportSupervisorParchaExcel(parcha, includeImages = false) {
  const ExcelJS = await loadExcelJs();
  const wb = new ExcelJS.Workbook();
  wb.creator = COMPANY_TITLE;
  wb.created = new Date();

  const ws = wb.addWorksheet('Supervisor Parcha', {
    views: [{ showGridLines: true }],
  });

  ws.columns = [
    { width: 18 },
    { width: 32 },
    { width: 12 },
    { width: 12 },
    { width: 20 },
    { width: 22 },
  ];

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FF334155' } },
    left: { style: 'thin', color: { argb: 'FF334155' } },
    bottom: { style: 'thin', color: { argb: 'FF334155' } },
    right: { style: 'thin', color: { argb: 'FF334155' } },
  };

  ws.mergeCells('A1:F1');
  ws.getCell('A1').value = COMPANY_TITLE;
  ws.getCell('A1').font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
  ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 28;

  ws.mergeCells('A2:F2');
  ws.getCell('A2').value = SUBTITLE;
  ws.getCell('A2').font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF01276B' } };
  ws.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
  ws.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 22;

  const metaRows = [
    [4, 'DATE', parcha.parchaDate || '', 'LOADING / UNLOADING', parcha.movementType || 'LOADING'],
    [5, 'PARTY NAME', parcha.partyName || '', 'KATA PARCHI WT', parcha.challanNo || ''],
    [6, 'DRIVER NAME', parcha.driverName || '', 'VEHICLE NO.', parcha.vehicleNo || ''],
    [7, 'DRIVER MOBILE NO.', parcha.driverMobile || '', 'SUPERVISOR NAME', parcha.supervisorName || ''],
  ];
  for (const [r, l1, v1, l2, v2] of metaRows) {
    ws.mergeCells(`B${r}:D${r}`);
    const row = ws.getRow(r);
    row.height = 20;
    ws.getCell(`A${r}`).value = l1;
    ws.getCell(`A${r}`).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    ws.getCell(`B${r}`).value = v1;
    ws.getCell(`B${r}`).font = { name: 'Arial', size: 10, bold: true };
    ws.getCell(`E${r}`).value = l2;
    ws.getCell(`E${r}`).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws.getCell(`E${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    ws.getCell(`F${r}`).value = v2;
    ws.getCell(`F${r}`).font = { name: 'Arial', size: 10, bold: true };
    for (let c = 1; c <= 6; c += 1) ws.getCell(r, c).border = thinBorder;
  }

  ws.getCell('F4').dataValidation = {
    type: 'list',
    allowBlank: true,
    formulae: ['"LOADING,UNLOADING"'],
  };

  // Header row 9
  const headers = ['S.NO', 'MATERIAL DESCRIPTION', 'QTY', 'UNIT', 'CONDITION (OK/DMG)', 'REMARKS'];
  ws.getRow(9).height = 24;
  headers.forEach((h, i) => {
    const cell = ws.getCell(9, i + 1);
    cell.value = h;
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    cell.alignment = { horizontal: i === 1 || i === 5 ? 'left' : 'center', vertical: 'middle' };
    cell.border = thinBorder;
  });

  const items = Array.isArray(parcha.items) ? parcha.items : [];
  const totalRows = Math.max(20, items.length);
  for (let i = 0; i < totalRows; i += 1) {
    const r = 10 + i;
    const it = items[i];
    ws.getRow(r).height = 19;
    ws.getCell(r, 1).value = i + 1;
    ws.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(r, 2).value = it?.description ? String(it.description).toUpperCase() : '';
    ws.getCell(r, 3).value = it?.qty != null && it.qty !== '' && Number(it.qty) > 0 ? Number(it.qty) : null;
    ws.getCell(r, 3).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(r, 4).value = it?.unit || 'PCS';
    ws.getCell(r, 4).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(r, 4).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"PCS,SET,MTR,KG,BUNDLE"'],
    };
    ws.getCell(r, 5).value = it?.condition || '';
    ws.getCell(r, 5).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(r, 5).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"OK,DAMAGE,SHORT,EXTRA"'],
    };
    if (it && isDamageOrShortItem(it)) {
      ws.getCell(r, 5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      ws.getCell(r, 5).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
    }
    ws.getCell(r, 6).value = it?.remarks || (it?.imageDataUrl ? '[PHOTO ATTACHED]' : '');
    for (let c = 1; c <= 6; c += 1) ws.getCell(r, c).border = thinBorder;
  }

  const totRow = 10 + totalRows;
  ws.mergeCells(`A${totRow}:B${totRow}`);
  ws.getRow(totRow).height = 22;
  ws.getCell(`A${totRow}`).value = 'TOTAL QUANTITY';
  ws.getCell(`A${totRow}`).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF01276B' } };
  ws.getCell(`A${totRow}`).alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getCell(`C${totRow}`).value = { formula: `SUM(C10:C${totRow - 1})` };
  ws.getCell(`C${totRow}`).font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF01276B' } };
  ws.getCell(`C${totRow}`).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell(`D${totRow}`).value = 'PCS';
  ws.getCell(`D${totRow}`).font = { name: 'Arial', size: 10, bold: true };
  ws.getCell(`D${totRow}`).alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 1; c <= 6; c += 1) {
    ws.getCell(totRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    ws.getCell(totRow, c).border = thinBorder;
  }

  const sigRow = totRow + 2;
  ws.mergeCells(`A${sigRow}:B${sigRow}`);
  ws.mergeCells(`C${sigRow}:D${sigRow}`);
  ws.mergeCells(`E${sigRow}:F${sigRow}`);
  ws.getCell(`A${sigRow}`).value = 'DRIVER SIGNATURE: ______________________';
  ws.getCell(`C${sigRow}`).value = `TIME IN/OUT: ${parcha.timeInOut || '____________'}`;
  ws.getCell(`E${sigRow}`).value = 'SUPERVISOR SIGNATURE: __________________';
  ws.getRow(sigRow).height = 26;
  for (const col of ['A', 'C', 'E']) {
    ws.getCell(`${col}${sigRow}`).font = { name: 'Arial', size: 10, bold: true };
    ws.getCell(`${col}${sigRow}`).alignment = { horizontal: 'left', vertical: 'middle' };
  }

  // Embed Kata Parchi + Damage/Short photos on a second sheet if permitted & present
  const hasKataImg = includeImages && String(parcha.kataParchiImageDataUrl || '').startsWith('data:image/');
  const photoItems = includeImages ? items.filter((it) => it?.imageDataUrl?.startsWith('data:image/')) : [];
  if (hasKataImg || photoItems.length > 0) {
    const pws = wb.addWorksheet('Kata Parchi & Photos');
    pws.columns = [{ width: 10 }, { width: 28 }, { width: 14 }, { width: 14 }, { width: 24 }, { width: 42 }];
    pws.mergeCells('A1:F1');
    pws.getCell('A1').value = `${COMPANY_TITLE} — KATA PARCHI & DAMAGE / SHORT PHOTOS (Kata Parchi Wt: ${parcha.challanNo || '—'} | Vehicle: ${parcha.vehicleNo || '—'} | Supervisor: ${parcha.supervisorName || '—'})`;
    pws.getCell('A1').font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    pws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
    pws.getRow(1).height = 28;

    let curRow = 3;
    if (hasKataImg) {
      pws.mergeCells(`A${curRow}:F${curRow}`);
      const hdrCell = pws.getCell(`A${curRow}`);
      hdrCell.value = `VEHICLE KATA PARCHI — FULL SIZE  |  Kata Parchi Wt: ${parcha.challanNo || '—'}  |  Vehicle: ${parcha.vehicleNo || '—'}  |  Date: ${parcha.parchaDate || '—'}`;
      hdrCell.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      hdrCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF15803D' } };
      hdrCell.alignment = { horizontal: 'center', vertical: 'middle' };
      pws.getRow(curRow).height = 26;
      for (let c = 1; c <= 6; c += 1) pws.getCell(curRow, c).border = thinBorder;
      curRow += 1;

      const imgRow = curRow;
      pws.mergeCells(`A${imgRow}:F${imgRow}`);
      pws.getRow(imgRow).height = 460;
      for (let c = 1; c <= 6; c += 1) pws.getCell(imgRow, c).border = thinBorder;
      try {
        const ext = parcha.kataParchiImageDataUrl.includes('image/png') ? 'png' : 'jpeg';
        const base64 = parcha.kataParchiImageDataUrl.split(',')[1];
        const imgId = wb.addImage({ base64, extension: ext });
        pws.addImage(imgId, {
          tl: { col: 0.15, row: imgRow - 0.96 },
          ext: { width: 760, height: 590 },
        });
      } catch {
        pws.getCell(imgRow, 1).value = '[Kata Parchi attached]';
      }
      curRow += 2;
    }

    if (photoItems.length > 0) {
      ['S.NO', 'ITEM / DOCUMENT', 'QTY / UNIT', 'TYPE / COND', 'REMARKS', 'UPLOADED PHOTO'].forEach((h, i) => {
        const c = pws.getCell(curRow, i + 1);
        c.value = h;
        c.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF01276B' } };
        c.border = thinBorder;
      });
      curRow += 1;

      for (const it of photoItems) {
        pws.getRow(curRow).height = 120;
        pws.getCell(curRow, 1).value = it.srNo;
        pws.getCell(curRow, 2).value = it.description;
        pws.getCell(curRow, 3).value = `${it.qty || 0} ${it.unit || 'PCS'}`;
        pws.getCell(curRow, 4).value = it.condition;
        pws.getCell(curRow, 5).value = it.remarks || '';
        for (let c = 1; c <= 6; c += 1) pws.getCell(curRow, c).border = thinBorder;

        try {
          const ext = it.imageDataUrl.includes('image/png') ? 'png' : 'jpeg';
          const base64 = it.imageDataUrl.split(',')[1];
          const imgId = wb.addImage({ base64, extension: ext });
          pws.addImage(imgId, {
            tl: { col: 5.05, row: curRow - 0.92 },
            ext: { width: 220, height: 145 },
          });
        } catch {
          pws.getCell(curRow, 6).value = '[Image attached]';
        }
        curRow += 1;
      }
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  const safeCh = String(parcha.challanNo || parcha.id || 'slip').replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadBlobSafely(
    buf,
    `SKYWINN-Supervisor-Parcha-${safeCh}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

function printSupervisorParchaPdf(parcha, showImages = true) {
  const items = Array.isArray(parcha.items) ? parcha.items : [];
  const rowsCount = Math.max(20, items.length);
  let rowsHtml = '';
  for (let i = 0; i < rowsCount; i += 1) {
    const it = items[i];
    const dmg = it && isDamageOrShortItem(it);
    rowsHtml += `<tr class="${dmg ? 'dmg-row' : ''}">
      <td class="c">${i + 1}</td>
      <td>${escapeHtml(it?.description || '')}</td>
      <td class="c b">${it?.qty != null && it.qty !== '' && Number(it.qty) > 0 ? escapeHtml(it.qty) : ''}</td>
      <td class="c">${escapeHtml(it?.unit || 'PCS')}</td>
      <td class="c ${dmg ? 'dmg-txt' : ''}">${escapeHtml(it?.condition || '')}</td>
      <td>${escapeHtml(it?.remarks || '')}</td>
    </tr>`;
  }

  const kataImgHtml = showImages && String(parcha.kataParchiImageDataUrl || '').startsWith('data:image/')
    ? `<div class="kata-page">
        <div class="kata-header">
          <div class="kata-company">${escapeHtml(COMPANY_TITLE)}</div>
          <div class="kata-title">VEHICLE KATA PARCHI PHOTO — FULL SIZE (${escapeHtml(parcha.vehicleNo || 'VEHICLE')})</div>
        </div>
        <div class="kata-meta">
          <strong>Kata Parchi Wt:</strong> ${escapeHtml(parcha.challanNo || '—')} &nbsp;|&nbsp;
          <strong>Vehicle:</strong> ${escapeHtml(parcha.vehicleNo || '—')} &nbsp;|&nbsp;
          <strong>Party:</strong> ${escapeHtml(parcha.partyName || '—')} &nbsp;|&nbsp;
          <strong>Supervisor:</strong> ${escapeHtml(parcha.supervisorName || '—')} &nbsp;|&nbsp;
          <strong>Date:</strong> ${escapeHtml(parcha.parchaDate || '—')}
        </div>
        <div class="kata-img-wrap">
          <img src="${escapeHtml(parcha.kataParchiImageDataUrl)}" alt="Vehicle Kata Parchi" />
        </div>
      </div>`
    : '';

  const photoItems = showImages ? items.filter((it) => it?.imageDataUrl?.startsWith('data:image/')) : [];
  const photosHtml = photoItems.length
    ? `<div class="photos-section ${kataImgHtml ? 'photos-break' : ''}">
        <div class="photos-title">ATTACHED DAMAGE / SHORT PHOTOS (${photoItems.length})</div>
        <div class="photos-grid">
          ${photoItems
            .map(
              (it) => `<div class="photo-card">
                <img src="${escapeHtml(it.imageDataUrl)}" alt="Damage/Short evidence" />
                <div class="photo-cap"><strong>#${it.srNo} ${escapeHtml(it.description)}</strong> (${escapeHtml(it.qty)} ${escapeHtml(it.unit)}) — <span class="dmg-txt">${escapeHtml(it.condition)}</span>${it.remarks ? `<br/>${escapeHtml(it.remarks)}` : ''}</div>
              </div>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const html = `<!doctype html><html><head><meta charset="utf-8" />
    <title>${escapeHtml(COMPANY_TITLE)} - Supervisor Parcha</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: Arial, sans-serif; color: #0f172a; padding: 14px; font-size: 11px; }
      .sheet { border: 2px solid #01276B; max-width: 820px; margin: 0 auto; }
      .title { background: #01276B; color: #fff; text-align: center; padding: 10px; font-size: 18px; font-weight: 800; }
      .sub { background: #dbeafe; color: #01276B; text-align: center; padding: 5px; font-size: 11px; font-weight: 800; border-bottom: 1.5px solid #01276B; }
      table { width: 100%; border-collapse: collapse; }
      th, td { border: 1px solid #334155; padding: 4px 6px; }
      .meta td.lbl { background: #f1f5f9; font-weight: 800; width: 20%; }
      .meta td.val { font-weight: 700; width: 30%; }
      .items th { background: #01276B; color: #fff; font-size: 10px; }
      .items td { height: 22px; }
      .c { text-align: center; }
      .b { font-weight: 800; }
      .dmg-row { background: #fef2f2; }
      .dmg-txt { color: #b91c1c; font-weight: 800; }
      .total td { background: #dbeafe; font-weight: 800; color: #01276B; }
      .sigs { display: flex; justify-content: space-between; padding: 24px 12px 10px; font-weight: 800; font-size: 10px; }
      .kata-page { max-width: 820px; margin: 18px auto 0; border: 2px solid #15803d; page-break-before: always; break-before: page; page-break-inside: avoid; }
      .kata-header { background: #15803d; color: #fff; padding: 10px 14px; text-align: center; }
      .kata-company { font-size: 16px; font-weight: 800; }
      .kata-title { font-size: 12px; font-weight: 700; margin-top: 2px; color: #dcfce7; }
      .kata-meta { background: #f0fdf4; border-bottom: 1.5px solid #15803d; padding: 7px 10px; font-size: 11px; text-align: center; color: #14532d; }
      .kata-img-wrap { padding: 10px; background: #fff; text-align: center; }
      .kata-img-wrap img { width: 100%; max-height: 920px; object-fit: contain; display: block; margin: 0 auto; border: 1px solid #cbd5e1; }
      .photos-section { max-width: 820px; margin: 14px auto 0; border: 2px solid #b91c1c; padding: 10px; page-break-inside: avoid; }
      .photos-break { page-break-before: always; break-before: page; }
      .photos-title { font-weight: 800; color: #b91c1c; margin-bottom: 8px; font-size: 11px; }
      .photos-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
      .photo-card { border: 1px solid #cbd5e1; padding: 6px; border-radius: 4px; page-break-inside: avoid; }
      .photo-card img { width: 100%; max-height: 220px; object-fit: contain; display: block; margin-bottom: 4px; }
      .photo-cap { font-size: 10px; }
      @media print {
        body { padding: 0; }
        .kata-page { margin: 0 auto; border: 2px solid #15803d; }
        .title, .sub, .items th, .total td, .dmg-row, .kata-header, .kata-meta { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    </style></head><body>
    <div class="sheet">
      <div class="title">${escapeHtml(COMPANY_TITLE)}</div>
      <div class="sub">${escapeHtml(SUBTITLE)}</div>
      <table class="meta">
        <tr>
          <td class="lbl">DATE</td><td class="val">${escapeHtml(parcha.parchaDate || '')}</td>
          <td class="lbl">LOADING / UNLOADING</td><td class="val">${escapeHtml(parcha.movementType || '')}</td>
        </tr>
        <tr>
          <td class="lbl">PARTY NAME</td><td class="val">${escapeHtml(parcha.partyName || '')}</td>
          <td class="lbl">KATA PARCHI WT</td><td class="val">${escapeHtml(parcha.challanNo || '')}</td>
        </tr>
        <tr>
          <td class="lbl">DRIVER NAME</td><td class="val">${escapeHtml(parcha.driverName || '')}</td>
          <td class="lbl">VEHICLE NO.</td><td class="val">${escapeHtml(parcha.vehicleNo || '')}</td>
        </tr>
        <tr>
          <td class="lbl">DRIVER MOBILE NO.</td><td class="val">${escapeHtml(parcha.driverMobile || '')}</td>
          <td class="lbl">SUPERVISOR NAME</td><td class="val">${escapeHtml(parcha.supervisorName || '')}</td>
        </tr>
      </table>
      <table class="items">
        <thead>
          <tr>
            <th style="width:45px">S.NO</th>
            <th>MATERIAL DESCRIPTION</th>
            <th style="width:65px">QTY</th>
            <th style="width:70px">UNIT</th>
            <th style="width:125px">CONDITION (OK/DMG)</th>
            <th style="width:140px">REMARKS</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="total">
            <td colspan="2" style="text-align:right">TOTAL QUANTITY</td>
            <td class="c">${escapeHtml(parcha.totalQuantity || 0)}</td>
            <td class="c">PCS</td>
            <td colspan="2"></td>
          </tr>
        </tbody>
      </table>
      <div class="sigs">
        <span>DRIVER SIGNATURE: ____________________</span>
        <span>TIME IN/OUT: ${escapeHtml(parcha.timeInOut || '____________')}</span>
        <span>SUPERVISOR SIGNATURE: ________________</span>
      </div>
    </div>
    ${kataImgHtml}
    ${photosHtml}
  </body></html>`;

  printHtmlCrossBrowser(html, `Supervisor Parcha - ${parcha.challanNo || ''}`);
}

function LiveCameraCaptureModal({ rowLabel, onCapture, onFallbackFile, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [camError, setCamError] = useState(() =>
    !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function'
      ? 'Live camera is not supported in this browser or requires HTTPS. Use "Open Device Camera" below.'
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
    let cancelled = false;
    stopStream();

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return undefined;
    }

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
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setCamError('Camera access denied or no camera detected. Please allow camera permission or use "Open Device Camera" below.');
        }
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const MAX_DIM = 1024;
    let width = video.videoWidth;
    let height = video.videoHeight;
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
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    stopStream();
    onCapture({ dataUrl, name: `camera-${Date.now()}.jpg` });
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-300">
        <div className="bg-[#01276B] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Camera size={18} />
            Click Photo — {rowLabel}
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-1 hover:bg-white/10 rounded cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {camError ? (
            <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-lg p-4 text-xs space-y-3 text-center">
              <p className="font-semibold">{camError}</p>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#01276B] hover:bg-[#021e54] text-white text-xs font-bold cursor-pointer">
                <Camera size={15} />
                Open Device Camera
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
          ) : (
            <div className="relative bg-black rounded-lg overflow-hidden aspect-[4/3] flex items-center justify-center">
              <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-semibold bg-black/50">
                  Starting camera...
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setReady(false);
                setCamError('');
                setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} />
              Switch Camera
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              {!camError && (
                <button
                  type="button"
                  disabled={!ready}
                  onClick={handleCapture}
                  className="px-5 py-2 rounded-lg bg-[#2ea043] hover:bg-[#27893a] disabled:opacity-50 text-white text-xs font-extrabold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera size={15} />
                  Capture Photo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SupervisorParchaView({
  user,
  inventory = [],
  challans = [],
  parties = [],
  onBack,
}) {
  const pKey = useMemo(() => parchaStorageKey(user), [user]);
  const dKey = useMemo(() => deletedParchasStorageKey(user), [user]);
  const sKey = useMemo(() => supervisorsStorageKey(user), [user]);

  const canAdd = hasTaskPermission(user, 'SUPERVISOR_PARCHA_ADD');
  const canEdit = hasTaskPermission(user, 'SUPERVISOR_PARCHA_EDIT');
  const canDelete = hasTaskPermission(user, 'SUPERVISOR_PARCHA_DELETE');
  const canManageSupervisors = hasTaskPermission(user, 'SUPERVISOR_PARCHA_SUPERVISORS');
  const canDownloadImage = hasTaskPermission(user, 'SUPERVISOR_PARCHA_DOWNLOAD_IMAGE');

  const isOwnerOrAllAccess =
    !user?.isStaffAccount ||
    String(user?.role || '').toUpperCase() === 'ADMIN' ||
    hasTaskPermission(user, 'SUPERVISOR_PARCHA_ALL_ACCESS');

  const assignedSupName = String(user?.assignedSupervisorName || '').trim().toUpperCase();
  const isLockedSupervisor = Boolean(user?.isStaffAccount && !isOwnerOrAllAccess && assignedSupName);

  const isOwnRecord = (p) => {
    if (!p) return false;
    if (isOwnerOrAllAccess) return true;
    if (p.createdByUserId != null && user?.id != null && Number(p.createdByUserId) === Number(user.id)) return true;
    const pEmail = String(p.createdByEmail || '').trim().toLowerCase();
    const uEmail = String(user?.email || '').trim().toLowerCase();
    if (pEmail && uEmail && pEmail === uEmail) return true;
    if (!pEmail && assignedSupName && String(p.supervisorName || '').trim().toUpperCase() === assignedSupName) {
      return true;
    }
    return false;
  };

  const [viewTab, setViewTab] = useState('ACTIVE'); // 'ACTIVE' | 'DELETED'
  const [parchas, setParchas] = useState([]);
  const [deletedParchas, setDeletedParchas] = useState([]);
  const [supervisors, setSupervisors] = useState(() =>
    DEFAULT_SUPERVISORS.map((name, i) => ({ id: `def-${i}`, name }))
  );
  const [localMode, setLocalMode] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterSupervisor, setFilterSupervisor] = useState('ALL');
  const [filterType, setFilterType] = useState('ALL');
  const [onlyDamageShort, setOnlyDamageShort] = useState(false);

  const [showSupManager, setShowSupManager] = useState(false);
  const [newSupervisorName, setNewSupervisorName] = useState('');
  const [supSaving, setSupSaving] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewingParcha, setViewingParcha] = useState(null);

  // Read-only searchable Stock Sheet item picker state
  const [activeSearchRow, setActiveSearchRow] = useState(null);
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  // Slip form fields matching Skywinn_Supervisor_Parcha.xlsx
  const [parchaDate, setParchaDate] = useState(todayIso());
  const [movementType, setMovementType] = useState('LOADING');
  const [partyName, setPartyName] = useState('');
  const [challanNo, setChallanNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [supervisorName, setSupervisorName] = useState(() => assignedSupName || 'OM PARKASH');
  const [timeInOut, setTimeInOut] = useState('');
  const [kataParchiImageDataUrl, setKataParchiImageDataUrl] = useState('');
  const [kataParchiImageName, setKataParchiImageName] = useState('');
  const [items, setItems] = useState(() => makeInitial20Rows());
  const [saving, setSaving] = useState(false);
  const [cameraTarget, setCameraTarget] = useState(null); // null | { type: 'kata' } | { type: 'row', idx }

  const { drivers: savedDrivers } = useDriverDirectory([challans]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/api/company/supervisor-parchas'),
      apiRequest('/api/company/supervisor-parchas/supervisors'),
      apiRequest('/api/company/supervisor-parchas/deleted').catch(() => null),
    ])
      .then(([pList, sList, dList]) => {
        if (!active) return;
        const serverRows = Array.isArray(pList) ? pList : [];
        const cachedLocal = loadLocalJson(pKey, []).filter((x) => String(x?.id || '').startsWith('local-'));
        const normP = cachedLocal.length > 0 ? [...cachedLocal, ...serverRows] : serverRows;
        const normS = Array.isArray(sList) && sList.length > 0
          ? sList
          : DEFAULT_SUPERVISORS.map((name, i) => ({ id: `def-${i}`, name }));
        const serverDel = Array.isArray(dList) ? dList : loadLocalJson(dKey, []);
        const cachedLocalDel = loadLocalJson(dKey, []).filter((x) => String(x?.id || '').startsWith('local-'));
        const normD = Array.isArray(dList) && cachedLocalDel.length > 0
          ? [...cachedLocalDel, ...serverDel]
          : serverDel;
        setParchas(normP);
        setDeletedParchas(normD);
        setSupervisors(normS);
        setLocalMode(false);
        saveLocalJson(pKey, normP);
        saveLocalJson(dKey, normD);
        saveLocalJson(sKey, normS);
      })
      .catch((err) => {
        if (!active) return;
        if (isMissingEndpointErr(err)) {
          setLocalMode(true);
          setParchas(loadLocalJson(pKey, []));
          setDeletedParchas(loadLocalJson(dKey, []));
          const storedSup = loadLocalJson(sKey, null);
          setSupervisors(
            Array.isArray(storedSup) && storedSup.length > 0
              ? storedSup
              : DEFAULT_SUPERVISORS.map((name, i) => ({ id: `def-${i}`, name }))
          );
        } else {
          showTopToast('error', err?.message || 'Failed to load Supervisor Parcha records.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pKey, dKey, sKey]);

  // Read-only catalog derived from Godown Stock Sheet — NEVER modifies stock or quantities
  const stockCatalog = useMemo(() => {
    return (inventory || [])
      .map((item, idx) => ({
        srNo: idx + 1,
        id: item?.id != null ? String(item.id) : '',
        itemName: String(item?.itemName || item?.name || '').trim().toUpperCase(),
        itemSize: String(item?.itemSize || item?.size || '').trim().toUpperCase(),
        category: String(item?.category || '').trim().toUpperCase(),
      }))
      .filter((it) => it.itemName);
  }, [inventory]);

  const matchedStockItems = useMemo(() => {
    const q = itemSearchQuery.trim().toLowerCase();
    if (!q) return stockCatalog.slice(0, 40);
    return stockCatalog
      .filter(
        (it) =>
          it.itemName.toLowerCase().includes(q) ||
          String(it.srNo) === q ||
          it.id.toLowerCase().includes(q) ||
          it.itemSize.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [stockCatalog, itemSearchQuery]);

  const inventoryNames = useMemo(() => {
    const set = new Set();
    for (const i of stockCatalog) {
      if (i.itemName) set.add(i.itemName);
    }
    return Array.from(set).sort();
  }, [stockCatalog]);

  const partyNames = useMemo(() => {
    const set = new Set();
    for (const p of parties || []) {
      if (p.name) set.add(String(p.name).toUpperCase());
    }
    return Array.from(set).sort();
  }, [parties]);

  const totalFormQty = useMemo(
    () => items.reduce((sum, r) => sum + (Number(r.qty) > 0 ? Number(r.qty) : 0), 0),
    [items]
  );

  const openNewSlip = () => {
    if (!canAdd) return;
    setEditingId(null);
    setParchaDate(todayIso());
    setMovementType('LOADING');
    setPartyName('');
    setChallanNo('');
    setDriverName('');
    setVehicleNo('');
    setDriverMobile('');
    setSupervisorName(isLockedSupervisor ? assignedSupName : (assignedSupName || supervisors[0]?.name || 'OM PARKASH'));
    setTimeInOut('');
    setKataParchiImageDataUrl('');
    setKataParchiImageName('');
    setItems(makeInitial20Rows());
    setActiveSearchRow(null);
    setItemSearchQuery('');
    setEditorOpen(true);
  };

  const openEditSlip = (p) => {
    if (!canEdit) return;
    if (!isOwnRecord(p)) {
      showDataPopup('error', 'PERMISSION DENIED', 'You can only edit your own Supervisor Parcha records.');
      return;
    }
    setEditingId(p.id);
    setParchaDate(p.parchaDate || todayIso());
    setMovementType(p.movementType || 'LOADING');
    setPartyName(p.partyName || '');
    setChallanNo(p.challanNo || '');
    setDriverName(p.driverName || '');
    setVehicleNo(p.vehicleNo || '');
    setDriverMobile(p.driverMobile || '');
    setSupervisorName(isLockedSupervisor ? assignedSupName : (p.supervisorName || assignedSupName || supervisors[0]?.name || 'OM PARKASH'));
    setTimeInOut(p.timeInOut || '');
    setKataParchiImageDataUrl(p.kataParchiImageDataUrl || '');
    setKataParchiImageName(p.kataParchiImageName || '');
    setItems(makeInitial20Rows(p.items || []));
    setActiveSearchRow(null);
    setItemSearchQuery('');
    setEditorOpen(true);
  };

  const updateRow = (idx, patch) => {
    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleRowImageUpload = async (idx, file) => {
    if (!file) return;
    try {
      const { dataUrl, name } = await compressImageFile(file);
      updateRow(idx, { imageDataUrl: dataUrl, imageName: name });
      showTopToast('success', `Photo attached to Row ${idx + 1}!`);
    } catch (err) {
      showDataPopup('error', 'IMAGE NOT ATTACHED', err?.message || 'Could not process image.');
    }
  };

  const handleKataParchiUpload = async (file) => {
    if (!file) return;
    try {
      const { dataUrl, name } = await compressImageFile(file);
      setKataParchiImageDataUrl(dataUrl);
      setKataParchiImageName(name);
      showTopToast('success', 'Vehicle Kata Parchi photo attached!');
    } catch (err) {
      showDataPopup('error', 'KATA PARCHI IMAGE NOT ATTACHED', err?.message || 'Could not process image.');
    }
  };

  const handleSaveSlip = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (editingId != null ? !canEdit : !canAdd) {
      showDataPopup('error', 'PERMISSION DENIED', 'You do not have permission to save this Supervisor Parcha.');
      return;
    }

    const filledRows = items
      .map((r, idx) => ({ ...r, srNo: idx + 1 }))
      .filter(
        (r) =>
          String(r.description || '').trim() !== '' ||
          Number(r.qty) > 0 ||
          String(r.remarks || '').trim() !== '' ||
          Boolean(r.imageDataUrl) ||
          r.condition === 'DAMAGE' ||
          r.condition === 'SHORT' ||
          r.condition === 'EXTRA'
      );

    if (filledRows.length === 0) {
      showDataPopup('error', 'DATA IS NOT SAVED', 'Please enter at least one material item row before saving.');
      return;
    }

    // MANDATORY IMAGE CHECK for any DAMAGE or SHORT item
    const missingPhoto = filledRows.find(
      (r) => isDamageOrShortItem(r) && !String(r.imageDataUrl || '').startsWith('data:image/')
    );
    if (missingPhoto) {
      showDataPopup(
        'error',
        'DATA IS NOT SAVED — PHOTO MANDATORY',
        `Row #${missingPhoto.srNo}${missingPhoto.description ? ` (${missingPhoto.description})` : ''} is marked as DAMAGE / SHORT.\n\nPlease upload a clear photo/image before saving this Supervisor Parcha.`
      );
      return;
    }

    const cleanItems = filledRows.map((r, idx) => ({
      srNo: idx + 1,
      description: String(r.description || '').trim().toUpperCase(),
      qty: Number(r.qty) > 0 ? Number(r.qty) : 0,
      unit: String(r.unit || 'PCS').toUpperCase(),
      condition: String(r.condition || 'OK').toUpperCase(),
      remarks: String(r.remarks || '').trim(),
      imageDataUrl: r.imageDataUrl || '',
      imageName: r.imageName || '',
    }));

    const effectiveSupervisor = isLockedSupervisor
      ? assignedSupName
      : String(supervisorName || '').trim().toUpperCase();

    const payload = {
      parchaDate: parchaDate || todayIso(),
      movementType: movementType || 'LOADING',
      partyName: String(partyName || '').trim().toUpperCase(),
      challanNo: String(challanNo || '').trim(),
      driverName: String(driverName || '').trim(),
      vehicleNo: String(vehicleNo || '').trim().toUpperCase(),
      driverMobile: String(driverMobile || '').trim(),
      supervisorName: effectiveSupervisor,
      timeInOut: String(timeInOut || '').trim(),
      kataParchiImageDataUrl,
      kataParchiImageName,
      items: cleanItems,
    };

    setSaving(true);
    try {
      if (localMode || (editingId != null && String(editingId).startsWith('local-'))) {
        const now = new Date().toISOString();
        const totalQuantity = cleanItems.reduce((sum, x) => sum + Number(x.qty || 0), 0);
        const hasDamageOrShort = cleanItems.some(isDamageOrShortItem);
        if (editingId != null) {
          const next = parchas.map((p) =>
            p.id === editingId ? { ...p, ...payload, totalQuantity, hasDamageOrShort, updatedAt: now } : p
          );
          setParchas(next);
          saveLocalJson(pKey, next);
          showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', 'Supervisor Parcha updated successfully.');
        } else {
          const created = {
            id: `local-${Date.now()}`,
            ...payload,
            totalQuantity,
            hasDamageOrShort,
            createdByEmail: user?.email || '',
            createdByName: user?.fullName || user?.name || user?.email || '',
            createdByUserId: user?.id ?? null,
            deleted: false,
            createdAt: now,
            updatedAt: now,
          };
          const next = [created, ...parchas];
          setParchas(next);
          saveLocalJson(pKey, next);
          showDataPopup('success', 'DATA IS SUCCESSFULLY SAVED', 'Supervisor Parcha saved successfully.');
        }
        setEditorOpen(false);
        return;
      }

      if (editingId != null) {
        const updated = await apiRequest(`/api/company/supervisor-parchas/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        const next = parchas.map((p) => (p.id === editingId ? updated : p));
        setParchas(next);
        saveLocalJson(pKey, next);
        showDataPopup('success', 'DATA IS SUCCESSFULLY UPDATED', 'Supervisor Parcha updated successfully.');
      } else {
        const created = await apiRequest('/api/company/supervisor-parchas', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const next = [created, ...parchas];
        setParchas(next);
        saveLocalJson(pKey, next);
        showDataPopup('success', 'DATA IS SUCCESSFULLY SAVED', 'Supervisor Parcha saved successfully.');
      }
      setEditorOpen(false);
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT SAVED', `${err?.message || 'Failed to save Supervisor Parcha.'}${code}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteParcha = async (p) => {
    if (!canDelete) return;
    if (!isOwnRecord(p)) {
      showDataPopup('error', 'PERMISSION DENIED', 'You can only delete your own Supervisor Parcha records.');
      return;
    }
    if (!await showConfirmPopup(`Move Supervisor Parcha (Kata Parchi Wt: ${p.challanNo || '—'}, Date: ${p.parchaDate}) to Deleted Parchas tab?`)) return;
    try {
      let archived = {
        ...p,
        deleted: true,
        deletedAt: new Date().toISOString(),
        deletedByEmail: user?.email || '',
        deletedByName: user?.fullName || user?.name || user?.email || '',
      };
      if (!localMode && !String(p.id || '').startsWith('local-')) {
        const resp = await apiRequest(`/api/company/supervisor-parchas/${p.id}`, { method: 'DELETE' });
        if (resp && resp.id) archived = resp;
      }
      const next = parchas.filter((x) => x.id !== p.id);
      const nextDel = [archived, ...deletedParchas.filter((x) => x.id !== p.id)];
      setParchas(next);
      setDeletedParchas(nextDel);
      saveLocalJson(pKey, next);
      saveLocalJson(dKey, nextDel);
      showTopToast('success', 'Moved to Deleted Parchas tab.');
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT DELETED', `${err?.message || 'Delete failed.'}${code}`);
    }
  };

  const handleRestoreParcha = async (p) => {
    if (!isOwnRecord(p)) {
      showDataPopup('error', 'PERMISSION DENIED', 'You can only restore your own Supervisor Parcha records.');
      return;
    }
    if (!await showConfirmPopup(`Restore Supervisor Parcha (Kata Parchi Wt: ${p.challanNo || '—'}, Date: ${p.parchaDate}) back to Active Parchas?`)) return;
    try {
      let restored = { ...p, deleted: false, deletedAt: null, deletedByEmail: null, deletedByName: null };
      if (!localMode && !String(p.id || '').startsWith('local-')) {
        const resp = await apiRequest(`/api/company/supervisor-parchas/${p.id}/restore`, { method: 'POST' });
        if (resp && resp.id) restored = resp;
      }
      const nextDel = deletedParchas.filter((x) => x.id !== p.id);
      const next = [restored, ...parchas.filter((x) => x.id !== p.id)];
      setDeletedParchas(nextDel);
      setParchas(next);
      saveLocalJson(dKey, nextDel);
      saveLocalJson(pKey, next);
      showTopToast('success', 'Supervisor Parcha restored to Active tab!');
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'NOT RESTORED', `${err?.message || 'Restore failed.'}${code}`);
    }
  };

  const handlePermanentDelete = async (p) => {
    if (!isOwnerOrAllAccess) {
      showDataPopup('error', 'PERMISSION DENIED', 'Only Owner / Admin can permanently delete archived parchas.');
      return;
    }
    if (!await showConfirmPopup(`PERMANENTLY delete Supervisor Parcha (Kata Parchi Wt: ${p.challanNo || '—'}, Date: ${p.parchaDate})? This cannot be undone!`)) return;
    try {
      if (!localMode && !String(p.id || '').startsWith('local-')) {
        await apiRequest(`/api/company/supervisor-parchas/${p.id}/permanent`, { method: 'DELETE' });
      }
      const nextDel = deletedParchas.filter((x) => x.id !== p.id);
      setDeletedParchas(nextDel);
      saveLocalJson(dKey, nextDel);
      showTopToast('success', 'Permanently deleted.');
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'NOT DELETED', `${err?.message || 'Permanent delete failed.'}${code}`);
    }
  };

  const handleAddSupervisor = async (e) => {
    e.preventDefault();
    const clean = String(newSupervisorName || '').trim().toUpperCase();
    if (!clean) return;
    if (supervisors.some((s) => String(s.name).toUpperCase() === clean)) {
      showTopToast('warning', `"${clean}" is already in the supervisor list.`);
      return;
    }
    setSupSaving(true);
    try {
      if (localMode) {
        const added = { id: `sup-${Date.now()}`, name: clean };
        const next = [...supervisors, added].sort((a, b) => a.name.localeCompare(b.name));
        setSupervisors(next);
        saveLocalJson(sKey, next);
      } else {
        const added = await apiRequest('/api/company/supervisor-parchas/supervisors', {
          method: 'POST',
          body: JSON.stringify({ name: clean }),
        });
        const next = [...supervisors, added].sort((a, b) => a.name.localeCompare(b.name));
        setSupervisors(next);
        saveLocalJson(sKey, next);
      }
      setNewSupervisorName('');
      showTopToast('success', `Supervisor "${clean}" added!`);
    } catch (err) {
      const code = err?.status ? ` (Error ${err.status})` : '';
      showDataPopup('error', 'DATA IS NOT SAVED', `${err?.message || 'Could not add supervisor.'}${code}`);
    } finally {
      setSupSaving(false);
    }
  };

  const handleRemoveSupervisor = async (sup) => {
    if (!await showConfirmPopup(`Remove supervisor "${sup.name}" from dropdown?`)) return;
    try {
      if (!localMode) {
        await apiRequest(`/api/company/supervisor-parchas/supervisors/${sup.id}`, { method: 'DELETE' });
      }
      const next = supervisors.filter((s) => s.id !== sup.id);
      setSupervisors(next);
      saveLocalJson(sKey, next);
      showTopToast('success', `Removed "${sup.name}".`);
    } catch (err) {
      showDataPopup('error', 'NOT REMOVED', err?.message || 'Could not remove supervisor.');
    }
  };

  const filterParchaRows = (rows, qRaw, supFilter, typeFilter, dmgOnly) => {
    const q = String(qRaw || '').trim().toLowerCase();
    return (rows || []).filter((p) => {
      if (supFilter !== 'ALL' && String(p.supervisorName || '').toUpperCase() !== supFilter) return false;
      if (typeFilter !== 'ALL' && String(p.movementType || '').toUpperCase() !== typeFilter) return false;
      if (dmgOnly && !p.hasDamageOrShort) return false;
      if (!q) return true;
      const itemsText = (p.items || []).map((i) => `${i.description} ${i.remarks} ${i.condition}`).join(' ');
      return `${p.parchaDate} ${p.partyName} ${p.challanNo} ${p.driverName} ${p.vehicleNo} ${p.supervisorName} ${p.deletedByName || ''} ${itemsText}`
        .toLowerCase()
        .includes(q);
    });
  };

  const filteredParchas = useMemo(
    () => filterParchaRows(parchas, search, filterSupervisor, filterType, onlyDamageShort),
    [parchas, search, filterSupervisor, filterType, onlyDamageShort]
  );

  const filteredDeletedParchas = useMemo(
    () => filterParchaRows(deletedParchas, search, filterSupervisor, filterType, onlyDamageShort),
    [deletedParchas, search, filterSupervisor, filterType, onlyDamageShort]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-[4px] bg-[#01276B] text-white text-xs font-bold cursor-pointer"
            >
              ← Back
            </button>
          )}
          <div>
            <h1 className="text-[24px] font-bold text-[#223354] flex items-center gap-2">
              <ClipboardList className="text-[#01276B]" size={24} />
              Supervisor Parcha
            </h1>
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 inline-flex items-center gap-1 mt-0.5">
              <ShieldAlert size={13} />
              Isolated Loading/Unloading Slip — NOT added to Stock, Godown Sheet, Master Sheet, or Balance Sheets
              {localMode && ' (saved in browser until backend jar is updated)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageSupervisors && (
            <button
              type="button"
              onClick={() => setShowSupManager((v) => !v)}
              className="h-[38px] px-3.5 bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus size={15} />
              Manage Supervisors ({supervisors.length})
            </button>
          )}
          {canAdd && (
            <button
              type="button"
              onClick={openNewSlip}
              className="h-[38px] px-4 bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              New Supervisor Parcha
            </button>
          )}
        </div>
      </div>

      {/* Owner Supervisor Names Manager */}
      {showSupManager && canManageSupervisors && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#01276B] uppercase">Manage Supervisor Names (Owner Control)</h2>
            <button type="button" onClick={() => setShowSupManager(false)} className="p-1 text-slate-600 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleAddSupervisor} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newSupervisorName}
              onChange={(e) => setNewSupervisorName(e.target.value.toUpperCase())}
              placeholder="Enter new supervisor name (e.g. RAJESH KUMAR)"
              className="flex-1 min-w-[240px] px-3 py-2 border border-slate-300 rounded bg-white text-sm font-semibold uppercase"
            />
            <button
              type="submit"
              disabled={supSaving}
              className="px-4 py-2 bg-[#01276B] hover:bg-[#021e54] text-white text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-60"
            >
              {supSaving ? 'SAVING...' : '+ Add Supervisor'}
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {supervisors.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-blue-200 text-xs font-bold text-[#01276B]"
              >
                {s.name}
                <button
                  type="button"
                  title={`Remove ${s.name}`}
                  onClick={() => handleRemoveSupervisor(s)}
                  className="text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Active / Deleted Parchas Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setViewTab('ACTIVE')}
          className={`px-4 py-2 rounded-t-[6px] text-xs font-extrabold uppercase cursor-pointer inline-flex items-center gap-1.5 transition ${
            viewTab === 'ACTIVE'
              ? 'bg-[#01276B] text-white shadow'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ClipboardList size={14} />
          Active Parchas ({parchas.length})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('DELETED')}
          className={`px-4 py-2 rounded-t-[6px] text-xs font-extrabold uppercase cursor-pointer inline-flex items-center gap-1.5 transition ${
            viewTab === 'DELETED'
              ? 'bg-red-700 text-white shadow'
              : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
          }`}
        >
          <Trash2 size={14} />
          Deleted Parchas ({deletedParchas.length})
        </button>
        {isLockedSupervisor && (
          <span className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
            <Lock size={12} />
            Auto-Assigned Supervisor: {assignedSupName}
          </span>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search party, Kata Parchi Wt, driver, vehicle, item..."
            className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded text-xs bg-white"
          />
        </div>
        <select
          value={filterSupervisor}
          onChange={(e) => setFilterSupervisor(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
        >
          <option value="ALL">All Supervisors</option>
          {supervisors.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
        >
          <option value="ALL">Loading &amp; Unloading</option>
          <option value="LOADING">LOADING</option>
          <option value="UNLOADING">UNLOADING</option>
        </select>
        <button
          type="button"
          onClick={() => setOnlyDamageShort((v) => !v)}
          className={`px-3 py-2 rounded text-xs font-bold border inline-flex items-center gap-1 cursor-pointer ${
            onlyDamageShort
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
          }`}
        >
          <AlertTriangle size={13} />
          Damage / Short Only
        </button>
      </div>

      {/* Saved / Deleted Parcha Register */}
      <div className="bg-white rounded-[4px] border border-[#e0e0e0] overflow-hidden">
        <div className="overflow-x-auto">
          {viewTab === 'ACTIVE' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="h-[44px] bg-[#01276B] text-white text-[12px] font-bold uppercase">
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Kata Parchi Wt</th>
                  <th className="px-3 py-2">Party Name</th>
                  <th className="px-3 py-2">Supervisor</th>
                  <th className="px-3 py-2">Driver / Vehicle</th>
                  <th className="px-3 py-2 text-right">Total Qty</th>
                  <th className="px-3 py-2 text-center">Kata Parchi</th>
                  <th className="px-3 py-2 text-center">Condition / Photos</th>
                  <th className="px-3 py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-sm text-slate-500">
                      Loading Supervisor Parchas...
                    </td>
                  </tr>
                ) : filteredParchas.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                      No Supervisor Parcha entries found. Click <strong>New Supervisor Parcha</strong> to fill one.
                    </td>
                  </tr>
                ) : (
                  filteredParchas.map((p) => {
                    const photoCount = (p.items || []).filter((i) => i?.imageDataUrl?.startsWith('data:image/')).length;
                    const hasKataPhoto = String(p.kataParchiImageDataUrl || '').startsWith('data:image/');
                    const ownRecord = isOwnRecord(p);
                    return (
                      <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold">{p.parchaDate}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              p.movementType === 'UNLOADING'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {p.movementType}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#01276B]">{p.challanNo || '—'}</td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">{p.partyName || '—'}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-indigo-800">{p.supervisorName || '—'}</div>
                          {p.createdByEmail && (
                            <div className="text-[10px] text-slate-400 truncate max-w-[140px]" title={p.createdByEmail}>
                              {p.createdByEmail}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div>{p.driverName || '—'} {p.driverMobile ? `(${p.driverMobile})` : ''}</div>
                          <div className="font-mono text-slate-500">{p.vehicleNo || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold">{p.totalQuantity || 0} PCS</td>
                        <td className="px-3 py-2.5 text-center">
                          {hasKataPhoto ? (
                            <button
                              type="button"
                              title="View Vehicle Kata Parchi Photo"
                              onClick={() => setViewingParcha(p)}
                              className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                            >
                              <img
                                src={p.kataParchiImageDataUrl}
                                alt="Kata Parchi"
                                className="w-7 h-7 object-cover rounded border border-emerald-300"
                              />
                              <span className="text-[10px] font-bold text-emerald-800">Attached</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-semibold">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {p.hasDamageOrShort ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[10px]">
                              <AlertTriangle size={11} />
                              DMG/SHORT {photoCount > 0 ? `(${photoCount} photo)` : ''}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                              OK {photoCount > 0 ? `(${photoCount} photo)` : ''}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              title="View Details & Photos"
                              onClick={() => setViewingParcha(p)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              title="Download Excel (exact Skywinn format)"
                              onClick={() => exportSupervisorParchaExcel(p, canDownloadImage)}
                              className="px-2 py-1 rounded bg-[#15803d] hover:bg-[#166534] text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                            >
                              <FileSpreadsheet size={11} /> xl
                            </button>
                            <button
                              type="button"
                              title="Print / Save PDF"
                              onClick={() => printSupervisorParchaPdf(p, true)}
                              className="px-2 py-1 rounded bg-[#01276B] hover:bg-[#021e54] text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                            >
                              <Printer size={11} /> PDF
                            </button>
                            {canEdit && ownRecord && (
                              <button
                                type="button"
                                title="Edit Slip"
                                onClick={() => openEditSlip(p)}
                                className="p-1.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                              >
                                <Edit3 size={13} />
                              </button>
                            )}
                            {canDelete && ownRecord && (
                              <button
                                type="button"
                                title="Move to Deleted Parchas"
                                onClick={() => handleDeleteParcha(p)}
                                className="p-1.5 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                            {!ownRecord && (
                              <span
                                title="Only the supervisor who created this record (or Owner) can edit/delete it"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[9px] font-bold uppercase"
                              >
                                <Lock size={10} /> View Only
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="h-[44px] bg-red-800 text-white text-[12px] font-bold uppercase">
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Kata Parchi Wt</th>
                  <th className="px-3 py-2">Party Name</th>
                  <th className="px-3 py-2">Supervisor</th>
                  <th className="px-3 py-2">Driver / Vehicle</th>
                  <th className="px-3 py-2 text-right">Total Qty</th>
                  <th className="px-3 py-2">Deleted By / Time</th>
                  <th className="px-3 py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeletedParchas.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                      Deleted Parchas tab is empty. Deleted Supervisor Parchas are archived here safely.
                    </td>
                  </tr>
                ) : (
                  filteredDeletedParchas.map((p) => {
                    const ownRecord = isOwnRecord(p);
                    return (
                      <tr key={p.id} className="border-b border-red-100 bg-red-50/20 hover:bg-red-50/60 text-xs">
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold">{p.parchaDate}</td>
                        <td className="px-3 py-2.5">
                          <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-slate-200 text-slate-800">
                            {p.movementType}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-red-900">{p.challanNo || '—'}</td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">{p.partyName || '—'}</td>
                        <td className="px-3 py-2.5 font-bold text-indigo-800">{p.supervisorName || '—'}</td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div>{p.driverName || '—'} {p.driverMobile ? `(${p.driverMobile})` : ''}</div>
                          <div className="font-mono text-slate-500">{p.vehicleNo || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold">{p.totalQuantity || 0} PCS</td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div className="font-bold text-red-800">{p.deletedByName || p.deletedByEmail || '—'}</div>
                          <div className="text-slate-500">
                            {p.deletedAt ? new Date(p.deletedAt).toLocaleString('en-IN') : '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              title="View Deleted Slip"
                              onClick={() => setViewingParcha(p)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            {ownRecord && (
                              <button
                                type="button"
                                title="Restore back to Active Parchas"
                                onClick={() => handleRestoreParcha(p)}
                                className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <RotateCcw size={11} /> Restore
                              </button>
                            )}
                            {isOwnerOrAllAccess && (
                              <button
                                type="button"
                                title="Permanently Delete (Owner Only)"
                                onClick={() => handlePermanentDelete(p)}
                                className="px-2 py-1 rounded bg-red-700 hover:bg-red-800 text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Trash2 size={11} /> Delete Forever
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
          )}
        </div>
      </div>

      {/* Create / Edit Exact Excel Slip Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3">
          <form
            onSubmit={handleSaveSlip}
            className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden border-2 border-[#01276B]"
          >
            <div className="bg-[#01276B] text-white px-5 py-3 flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-base tracking-wide">{COMPANY_TITLE}</h2>
                <p className="text-[11px] text-blue-200 font-semibold">{SUBTITLE}</p>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
              {/* Exact Excel Header Grid (Rows 4–7) */}
              <div className="grid grid-cols-1 md:grid-cols-2 border border-slate-400 rounded overflow-hidden">
                <div className="flex border-b border-r border-slate-300">
                  <div className="w-40 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    DATE
                    {getFinancialYearForDate(parchaDate) && (
                      <span className="ml-1 text-[9px] bg-blue-100 text-[#01276B] px-1 rounded">
                        FY {getFinancialYearForDate(parchaDate)}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    required
                    value={parchaDate}
                    onChange={(e) => setParchaDate(e.target.value)}
                    className="flex-1 p-2 font-semibold focus:outline-none"
                  />
                </div>
                <div className="flex border-b border-slate-300">
                  <div className="w-44 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    LOADING / UNLOADING
                  </div>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="flex-1 p-2 font-bold bg-white focus:outline-none"
                  >
                    <option value="LOADING">LOADING</option>
                    <option value="UNLOADING">UNLOADING</option>
                  </select>
                </div>

                <div className="flex border-b border-r border-slate-300">
                  <div className="w-40 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    PARTY NAME
                  </div>
                  <input
                    type="text"
                    list="sp-party-list"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value.toUpperCase())}
                    placeholder="Enter or pick party name"
                    className="flex-1 p-2 font-semibold uppercase focus:outline-none"
                  />
                  <datalist id="sp-party-list">
                    {partyNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
                <div className="flex border-b border-slate-300">
                  <div className="w-44 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    KATA PARCHI WT
                  </div>
                  <input
                    type="text"
                    value={challanNo}
                    onChange={(e) => setChallanNo(e.target.value)}
                    placeholder="e.g. 14250 KG"
                    className="flex-1 p-2 font-mono font-bold focus:outline-none"
                  />
                </div>

                <div className="flex border-b border-r border-slate-300">
                  <div className="w-40 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    DRIVER NAME
                  </div>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Driver name"
                    className="flex-1 p-2 font-semibold focus:outline-none"
                  />
                </div>
                <div className="flex border-b border-slate-300">
                  <div className="w-44 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    VEHICLE NO.
                  </div>
                  <div className="flex-1 p-1">
                    <VehicleNoAutocomplete
                      value={vehicleNo}
                      onChange={setVehicleNo}
                      drivers={savedDrivers}
                      onSelectDriver={(d) => {
                        setVehicleNo(d.vehicleNo || '');
                        if (d.driverName) setDriverName(d.driverName);
                        if (d.driverMobile) setDriverMobile(d.driverMobile);
                      }}
                      onExactMatch={(d) => {
                        if (d.driverName && !driverName) setDriverName(d.driverName);
                        if (d.driverMobile && !driverMobile) setDriverMobile(d.driverMobile);
                      }}
                      placeholder="e.g. CH01AB1234"
                      className="w-full px-2 py-1 text-xs font-semibold border border-slate-200 rounded"
                    />
                  </div>
                </div>

                <div className="flex border-r border-slate-300">
                  <div className="w-40 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                    DRIVER MOBILE NO.
                  </div>
                  <input
                    type="tel"
                    value={driverMobile}
                    onChange={(e) => setDriverMobile(e.target.value)}
                    placeholder="Mobile number"
                    className="flex-1 p-2 font-semibold focus:outline-none"
                  />
                </div>
                <div className="flex flex-col">
                  <div className="flex flex-1">
                    <div className="w-44 bg-slate-100 font-bold p-2 flex items-center border-r border-slate-300">
                      SUPERVISOR NAME *
                    </div>
                    <select
                      required
                      disabled={isLockedSupervisor}
                      value={isLockedSupervisor ? assignedSupName : supervisorName}
                      onChange={(e) => setSupervisorName(e.target.value)}
                      className={`flex-1 p-2 font-bold text-[#01276B] focus:outline-none ${
                        isLockedSupervisor ? 'bg-amber-50 cursor-not-allowed opacity-90' : 'bg-white'
                      }`}
                    >
                      {assignedSupName && !supervisors.some((s) => String(s.name).toUpperCase() === assignedSupName) && (
                        <option value={assignedSupName}>{assignedSupName}</option>
                      )}
                      {supervisors.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isLockedSupervisor && (
                    <div className="px-2 py-1 bg-amber-50 border-t border-amber-200 text-[10px] font-bold text-amber-800 flex items-center gap-1">
                      <Lock size={11} />
                      Locked to your account: {assignedSupName}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Vehicle Kata Parchi Photo Column */}
              <div
                className={`border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 ${
                  kataParchiImageDataUrl
                    ? 'bg-emerald-50/60 border-emerald-400'
                    : 'bg-blue-50/50 border-blue-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {kataParchiImageDataUrl ? (
                    <img
                      src={kataParchiImageDataUrl}
                      alt="Vehicle Kata Parchi"
                      className="w-16 h-16 object-cover rounded border-2 border-emerald-500 bg-white"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded border border-dashed border-blue-400 bg-white flex flex-col items-center justify-center text-[#01276B] text-[9px] font-bold text-center px-1">
                      <Camera size={18} />
                      <span>KATA</span>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 uppercase flex items-center gap-1.5">
                      Kata Parchi Photo of Vehicle
                      {vehicleNo && (
                        <span className="px-1.5 py-0.5 rounded bg-[#01276B] text-white font-mono text-[10px]">
                          {vehicleNo}
                        </span>
                      )}
                      {kataParchiImageDataUrl ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">
                          ATTACHED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[9px] font-bold">
                          OPTIONAL
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {kataParchiImageDataUrl
                        ? `Attached${kataParchiImageName ? `: ${kataParchiImageName}` : ''}`
                        : 'Optional: supervisors can click or upload a photo of the Kata Parchi (weighbridge slip) for this vehicle.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCameraTarget({ type: 'kata' })}
                    className="px-3 py-2 rounded text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer bg-blue-50 text-[#01276B] hover:bg-blue-100 border border-blue-200"
                  >
                    <Camera size={14} />
                    {kataParchiImageDataUrl ? 'Retake Photo' : 'Camera'}
                  </button>
                  <label className="px-3 py-2 rounded text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer bg-white text-slate-700 hover:bg-slate-100 border border-slate-300">
                    <Upload size={14} />
                    {kataParchiImageDataUrl ? 'Replace Upload' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleKataParchiUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {kataParchiImageDataUrl && (
                    <button
                      type="button"
                      title="Remove Kata Parchi Photo"
                      onClick={() => {
                        setKataParchiImageDataUrl('');
                        setKataParchiImageName('');
                      }}
                      className="p-2 rounded bg-red-100 hover:bg-red-200 text-red-700 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Mandatory Photo Hint */}
              <div className="bg-red-50 border border-red-200 text-red-800 rounded px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
                <Camera size={14} />
                If any item is marked <strong>DAMAGE</strong> or <strong>SHORT</strong> (or mentions damage/short/broken/missing in name/remarks), uploading an item <strong>PHOTO</strong> is <strong>MANDATORY</strong>. (Vehicle Kata Parchi photo is optional.)
              </div>

              {/* Read-Only Stock Sheet Item Search Picker (100% Isolated from Stock) */}
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-[#01276B] uppercase flex items-center gap-1.5">
                    <Search size={13} />
                    Search Stock Sheet Item (Name / No. / Size)
                    {activeSearchRow !== null && (
                      <span className="px-1.5 py-0.5 rounded bg-[#01276B] text-white text-[10px]">
                        Filling Row #{activeSearchRow + 1}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
                    Read-only lookup from Stock Sheet — Supervisor Parcha is 100% isolated from Godown Stock
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={itemSearchQuery}
                      onChange={(e) => setItemSearchQuery(e.target.value)}
                      placeholder="Type item name, item no. (e.g. 24), or size to auto-fill..."
                      className="w-full pl-8 pr-8 py-1.5 bg-white border border-blue-300 rounded text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#01276B]/30"
                    />
                    {itemSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setItemSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  {activeSearchRow !== null && (
                    <button
                      type="button"
                      onClick={() => setActiveSearchRow(null)}
                      className="px-2.5 py-1.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      Auto Next Empty Row
                    </button>
                  )}
                </div>
                {(itemSearchQuery.trim() !== '' || activeSearchRow !== null) && (
                  <div className="max-h-40 overflow-y-auto bg-white border border-blue-200 rounded divide-y divide-slate-100">
                    {matchedStockItems.length === 0 ? (
                      <div className="px-3 py-2 text-[11px] text-slate-500">
                        No matching items found in Stock Sheet ({stockCatalog.length} total items).
                      </div>
                    ) : (
                      matchedStockItems.map((it) => (
                        <button
                          key={`${it.srNo}-${it.id}-${it.itemName}`}
                          type="button"
                          onClick={() => {
                            const targetIdx = activeSearchRow !== null
                              ? activeSearchRow
                              : items.findIndex((r) => !String(r.description || '').trim());
                            const label = it.itemSize && !it.itemName.includes(it.itemSize)
                              ? `${it.itemName} (${it.itemSize})`
                              : it.itemName;
                            if (targetIdx >= 0) {
                              updateRow(targetIdx, { description: label });
                              showTopToast('success', `Row #${targetIdx + 1} filled: ${label}`);
                            } else {
                              setItems((prev) => [
                                ...prev,
                                { ...makeEmptyRow(prev.length + 1), description: label },
                              ]);
                              showTopToast('success', `Added new row: ${label}`);
                            }
                            setItemSearchQuery('');
                            setActiveSearchRow(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                              #{it.srNo}
                            </span>
                            <span className="font-bold text-[#01276B] truncate">{it.itemName}</span>
                            {it.itemSize && (
                              <span className="text-[10px] font-semibold text-slate-500">({it.itemSize})</span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-emerald-700 whitespace-nowrap">
                            {it.category || 'STOCK'} · Click to fill
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Exact 20-Row Excel Table + Photo Upload Column */}
              <datalist id="sp-inv-list">
                {inventoryNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              <div className="overflow-x-auto border border-slate-400 rounded">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#01276B] text-white font-bold uppercase text-[10.5px]">
                      <th className="border border-slate-500 px-2 py-2 w-12">S.NO</th>
                      <th className="border border-slate-500 px-2 py-2 text-left min-w-[220px]">MATERIAL DESCRIPTION</th>
                      <th className="border border-slate-500 px-2 py-2 w-20">QTY</th>
                      <th className="border border-slate-500 px-2 py-2 w-24">UNIT</th>
                      <th className="border border-slate-500 px-2 py-2 w-28">CONDITION (OK/DMG)</th>
                      <th className="border border-slate-500 px-2 py-2 text-left min-w-[140px]">REMARKS</th>
                      <th className="border border-slate-500 px-2 py-2 w-40">PHOTO (MANDATORY IF DMG/SHORT)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row, idx) => {
                      const needsPhoto = isDamageOrShortItem(row);
                      const hasPhoto = Boolean(row.imageDataUrl);
                      const isTargetRow = activeSearchRow === idx;
                      return (
                        <tr
                          key={idx}
                          className={
                            isTargetRow
                              ? 'bg-blue-50 ring-1 ring-inset ring-[#01276B]'
                              : needsPhoto
                                ? (hasPhoto ? 'bg-amber-50' : 'bg-red-50')
                                : ''
                          }
                        >
                          <td className="border border-slate-300 px-2 py-1 text-center font-bold text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-300 p-1">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                list="sp-inv-list"
                                value={row.description}
                                onChange={(e) => updateRow(idx, { description: e.target.value.toUpperCase() })}
                                placeholder="Item name..."
                                className="w-full px-1.5 py-1 bg-transparent uppercase font-semibold focus:outline-none focus:bg-white"
                              />
                              <button
                                type="button"
                                title={`Search Stock Sheet for Row #${idx + 1}`}
                                onClick={() => {
                                  setActiveSearchRow(idx);
                                  setItemSearchQuery('');
                                }}
                                className={`p-1 rounded border cursor-pointer shrink-0 ${
                                  isTargetRow
                                    ? 'bg-[#01276B] text-white border-[#01276B]'
                                    : 'bg-blue-50 text-[#01276B] border-blue-200 hover:bg-blue-100'
                                }`}
                              >
                                <Search size={11} />
                              </button>
                            </div>
                          </td>
                          <td className="border border-slate-300 p-1">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.qty}
                              onChange={(e) => updateRow(idx, { qty: e.target.value })}
                              className="w-full px-1.5 py-1 text-center font-bold bg-transparent focus:outline-none focus:bg-white"
                            />
                          </td>
                          <td className="border border-slate-300 p-1">
                            <select
                              value={row.unit}
                              onChange={(e) => updateRow(idx, { unit: e.target.value })}
                              className="w-full px-1 py-1 bg-white font-semibold focus:outline-none"
                            >
                              {UNIT_OPTIONS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border border-slate-300 p-1">
                            <select
                              value={row.condition}
                              onChange={(e) => updateRow(idx, { condition: e.target.value })}
                              className={`w-full px-1 py-1 font-bold focus:outline-none ${
                                needsPhoto ? 'bg-red-100 text-red-800' : 'bg-white text-slate-800'
                              }`}
                            >
                              {CONDITION_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border border-slate-300 p-1">
                            <input
                              type="text"
                              value={row.remarks}
                              onChange={(e) => updateRow(idx, { remarks: e.target.value })}
                              placeholder="Remarks..."
                              className="w-full px-1.5 py-1 bg-transparent focus:outline-none focus:bg-white"
                            />
                          </td>
                          <td className="border border-slate-300 p-1 text-center">
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {hasPhoto ? (
                                <>
                                  <img
                                    src={row.imageDataUrl}
                                    alt={`Row ${idx + 1}`}
                                    className="w-9 h-9 object-cover rounded border border-slate-300"
                                  />
                                  <button
                                    type="button"
                                    title="Retake with Camera"
                                    onClick={() => setCameraTarget({ type: 'row', idx })}
                                    className="p-1 rounded bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 cursor-pointer"
                                  >
                                    <Camera size={12} />
                                  </button>
                                  <label
                                    title="Upload another photo"
                                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 cursor-pointer"
                                  >
                                    <Upload size={12} />
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) handleRowImageUpload(idx, f);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    title="Remove photo"
                                    onClick={() => updateRow(idx, { imageDataUrl: '', imageName: '' })}
                                    className="p-1 rounded bg-red-100 text-red-700 cursor-pointer"
                                  >
                                    <X size={12} />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    title="Click photo using Camera"
                                    onClick={() => setCameraTarget({ type: 'row', idx })}
                                    className={`px-2 py-1 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                      needsPhoto
                                        ? 'bg-red-600 text-white hover:bg-red-700 animate-pulse'
                                        : 'bg-blue-50 text-[#01276B] hover:bg-blue-100 border border-blue-200'
                                    }`}
                                  >
                                    <Camera size={12} />
                                    Camera
                                  </button>
                                  <label
                                    title="Upload photo from Gallery / PC"
                                    className={`px-2 py-1 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                      needsPhoto
                                        ? 'bg-amber-600 text-white hover:bg-amber-700'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                                    }`}
                                  >
                                    <Upload size={12} />
                                    Upload
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) handleRowImageUpload(idx, f);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                  {needsPhoto && (
                                    <span className="w-full text-[9px] font-extrabold text-red-700 uppercase">
                                      Photo Required
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-blue-100 font-extrabold text-[#01276B]">
                      <td colSpan={2} className="border border-slate-400 px-3 py-2 text-right uppercase">
                        TOTAL QUANTITY
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center text-sm">{totalFormQty}</td>
                      <td className="border border-slate-400 px-2 py-2 text-center">PCS</td>
                      <td colSpan={3} className="border border-slate-400 px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setItems((prev) => [...prev, makeEmptyRow(prev.length + 1)])}
                          className="px-2.5 py-1 rounded bg-[#01276B] text-white text-[10px] font-bold cursor-pointer"
                        >
                          + Add Row
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Footer Signatures & Time In/Out */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-300 rounded p-3">
                <div className="font-bold text-slate-600 flex items-center">DRIVER SIGNATURE: ______________________</div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 whitespace-nowrap">TIME IN/OUT:</span>
                  <input
                    type="text"
                    value={timeInOut}
                    onChange={(e) => setTimeInOut(e.target.value)}
                    placeholder="e.g. 10:30 AM / 2:15 PM"
                    className="flex-1 px-2 py-1 border border-slate-300 rounded bg-white"
                  />
                </div>
                <div className="font-bold text-slate-600 flex items-center sm:justify-end">
                  SUPERVISOR SIGNATURE: __________________
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded border border-slate-300 bg-white text-xs font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 rounded bg-[#2ea043] hover:bg-[#27893a] text-white text-xs font-bold uppercase cursor-pointer disabled:opacity-60"
              >
                {saving ? 'SAVING...' : editingId != null ? 'UPDATE PARCHA' : 'SAVE PARCHA'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Parcha & Download Images Modal */}
      {viewingParcha && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className={`${viewingParcha.deleted ? 'bg-red-800' : 'bg-[#01276B]'} text-white px-5 py-3 flex items-center justify-between`}>
              <div>
                <h3 className="font-bold text-sm uppercase">
                  {viewingParcha.deleted ? '[DELETED] ' : ''}Supervisor Parcha — Kata Parchi Wt: {viewingParcha.challanNo || '—'} ({viewingParcha.parchaDate})
                </h3>
                <p className="text-[11px] text-blue-200">
                  {viewingParcha.partyName || '—'} | Supervisor: {viewingParcha.supervisorName || '—'} | {viewingParcha.movementType}
                </p>
              </div>
              <button type="button" onClick={() => setViewingParcha(null)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              {viewingParcha.deleted && (
                <div className="bg-red-50 border border-red-300 text-red-900 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span>
                    Archived in Deleted Parchas by {viewingParcha.deletedByName || viewingParcha.deletedByEmail || 'Unknown'}
                    {viewingParcha.deletedAt ? ` on ${new Date(viewingParcha.deletedAt).toLocaleString('en-IN')}` : ''}.
                  </span>
                  {isOwnRecord(viewingParcha) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingParcha;
                        setViewingParcha(null);
                        handleRestoreParcha(target);
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={11} /> Restore to Active
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded p-3">
                <div><span className="text-slate-500 font-bold block">Driver Name</span>{viewingParcha.driverName || '—'}</div>
                <div><span className="text-slate-500 font-bold block">Driver Mobile</span>{viewingParcha.driverMobile || '—'}</div>
                <div><span className="text-slate-500 font-bold block">Vehicle No.</span>{viewingParcha.vehicleNo || '—'}</div>
                <div><span className="text-slate-500 font-bold block">Time In/Out</span>{viewingParcha.timeInOut || '—'}</div>
              </div>

              <table className="w-full border-collapse border border-slate-300">
                <thead className="bg-slate-100 text-[#01276B]">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5">#</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Material Description</th>
                    <th className="border border-slate-300 px-2 py-1.5">Qty</th>
                    <th className="border border-slate-300 px-2 py-1.5">Unit</th>
                    <th className="border border-slate-300 px-2 py-1.5">Condition</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingParcha.items || []).map((it, idx) => (
                    <tr key={idx} className={isDamageOrShortItem(it) ? 'bg-red-50' : ''}>
                      <td className="border border-slate-300 px-2 py-1 text-center">{it.srNo || idx + 1}</td>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{it.description}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-bold">{it.qty}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{it.unit}</td>
                      <td className={`border border-slate-300 px-2 py-1 text-center font-bold ${isDamageOrShortItem(it) ? 'text-red-700' : ''}`}>
                        {it.condition}
                      </td>
                      <td className="border border-slate-300 px-2 py-1">{it.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {String(viewingParcha.kataParchiImageDataUrl || '').startsWith('data:image/') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                      <ImageIcon size={15} />
                      Vehicle Kata Parchi Photo ({viewingParcha.vehicleNo || 'Vehicle'})
                    </h4>
                    {!canDownloadImage && (
                      <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1">
                        <Lock size={12} /> Download permission controlled by Owner
                      </span>
                    )}
                  </div>
                  <div className="border-2 border-emerald-300 rounded-lg p-3 bg-emerald-50/40 space-y-2.5 max-w-3xl">
                    <img
                      src={viewingParcha.kataParchiImageDataUrl}
                      alt="Vehicle Kata Parchi"
                      className="w-full max-h-[460px] object-contain bg-white rounded border border-slate-200"
                    />
                    <div className="text-[11px]">
                      <div className="font-bold text-slate-900">
                        Vehicle: {viewingParcha.vehicleNo || '—'} | Kata Parchi Wt: {viewingParcha.challanNo || '—'}
                      </div>
                      <div className="text-slate-600">
                        Date: {viewingParcha.parchaDate || '—'} | Driver: {viewingParcha.driverName || '—'}
                      </div>
                    </div>
                    {canDownloadImage && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadKataParchiRawImage(viewingParcha)}
                          className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download size={12} /> Photo Only
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await downloadKataParchiWithDetailsCard(viewingParcha);
                              showTopToast('success', 'Full-size Kata Parchi + details card downloaded!');
                            } catch (err) {
                              showTopToast('error', err?.message || 'Download failed.');
                            }
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#15803d] hover:bg-[#166534] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download size={12} /> Kata Parchi + Full Size Details (PNG)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(viewingParcha.items || []).some((it) => it?.imageDataUrl?.startsWith('data:image/')) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-red-700 uppercase flex items-center gap-1.5">
                      <ImageIcon size={15} />
                      Damage / Short Uploaded Images
                    </h4>
                    {!canDownloadImage && (
                      <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1">
                        <Lock size={12} /> Download permission controlled by Owner
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(viewingParcha.items || [])
                      .filter((it) => it?.imageDataUrl?.startsWith('data:image/'))
                      .map((it, idx) => (
                        <div key={idx} className="border border-red-200 rounded-lg p-3 bg-red-50/40 space-y-2">
                          <img
                            src={it.imageDataUrl}
                            alt={it.description || 'Evidence'}
                            className="w-full h-56 object-contain bg-white rounded border border-slate-200"
                          />
                          <div className="text-[11px]">
                            <div className="font-bold text-slate-900">
                              #{it.srNo} {it.description} — {it.qty} {it.unit}{' '}
                              <span className="text-red-700">({it.condition})</span>
                            </div>
                            {it.remarks && <div className="text-slate-600">Remarks: {it.remarks}</div>}
                          </div>
                          {canDownloadImage && (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => downloadRawImage(it, viewingParcha)}
                                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download size={12} /> Photo Only
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await downloadImageWithDetailsCard(it, viewingParcha);
                                    showTopToast('success', 'Photo + full details card downloaded!');
                                  } catch (err) {
                                    showTopToast('error', err?.message || 'Download failed.');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded bg-[#01276B] hover:bg-[#021e54] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download size={12} /> Photo + Full Details (PNG)
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => exportSupervisorParchaExcel(viewingParcha, canDownloadImage)}
                className="px-4 py-2 rounded bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet size={14} /> Download Excel
              </button>
              <button
                type="button"
                onClick={() => printSupervisorParchaPdf(viewingParcha, true)}
                className="px-4 py-2 rounded bg-[#01276B] hover:bg-[#021e54] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer size={14} /> Print / PDF
              </button>
              <button
                type="button"
                onClick={() => setViewingParcha(null)}
                className="px-4 py-2 rounded border border-slate-300 bg-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {cameraTarget !== null && (
        <LiveCameraCaptureModal
          rowLabel={
            cameraTarget.type === 'kata'
              ? `Vehicle Kata Parchi${vehicleNo ? ` (${vehicleNo})` : ''}`
              : `Row #${cameraTarget.idx + 1}${items[cameraTarget.idx]?.description ? ` (${items[cameraTarget.idx].description})` : ''}`
          }
          onCapture={({ dataUrl, name }) => {
            if (cameraTarget.type === 'kata') {
              setKataParchiImageDataUrl(dataUrl);
              setKataParchiImageName(name);
              showTopToast('success', 'Vehicle Kata Parchi photo captured!');
            } else {
              updateRow(cameraTarget.idx, { imageDataUrl: dataUrl, imageName: name });
              showTopToast('success', `Photo captured for Row ${cameraTarget.idx + 1}!`);
            }
            setCameraTarget(null);
          }}
          onFallbackFile={async (file) => {
            const target = cameraTarget;
            setCameraTarget(null);
            if (target.type === 'kata') {
              await handleKataParchiUpload(file);
            } else {
              await handleRowImageUpload(target.idx, file);
            }
          }}
          onClose={() => setCameraTarget(null)}
        />
      )}
    </div>
  );
}
