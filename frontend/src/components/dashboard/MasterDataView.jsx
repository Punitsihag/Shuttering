import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { exportBrandedPdf } from '../../utils/exportUtils';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { useDriverDirectory } from '../../utils/driverDirectory';
import { getCurrentFinancialYear, getFinancialYearForMonth, getFinancialYearRange } from '../../utils/financialYear';
import { showTopToast } from './TopToast';

const SECTIONS = [
  { id: 'ISSUE_MASTER', label: 'Issue Master', fullTitle: 'ISSUE MASTER TRACKING' },
  { id: 'RETURN_MASTER', label: 'Return Material', fullTitle: 'TRANSPORTATION REPORT ON RETURN MATERIAL FROM PARTIES' },
  { id: 'ONE_SIDED', label: 'One Sided', fullTitle: 'TRANSPORTATION REPORT FOR ONE SIDED FROM SKYWINN' },
  { id: 'PURCHASE', label: 'Purchase', fullTitle: 'TRANSPORTATION ON PURCHASE REPORT' },
  { id: 'RENTAL_MATERIAL', label: 'Rental Material', fullTitle: 'RENTAL MATERIAL REPORT' },
  { id: 'PRODUCTION_REPORT', label: 'Production', fullTitle: 'MONTH MANUFACTURING / PRODUCTION REPORT' },
  { id: 'LOADING_UNLOADING', label: 'Loading / Unloading', fullTitle: 'LOADING & UNLOADING MATERIAL REPORT' },
];

function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym || '2026-11';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase();
}

function n(v) {
  const num = Number(v);
  return Number.isFinite(num) ? num : 0;
}

function calcProfitLoss(diff) {
  if (diff > 0.005) return 'PROFIT';
  if (diff < -0.005) return 'LOSS';
  return 'NEUTRAL';
}

function fmtMoney(v) {
  return n(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
}

function emptyForm(section, month) {
  return {
    sheetMonth: month,
    section,
    entryDate: `${month}-01`,
    partyName: '',
    challanNumber: '',
    kantaParchiWeight: '',
    extraRef: '',
    tptName: '',
    builtyNumber: '',
    paymentStatus: 'PENDING',
    paymentMethod: 'IN MONTHLY BILL',
    vehicleNumber: '',
    driverName: '',
    driverNumber: '',
    remarks: '',
    actualAmount: '',
    haulting: '',
    cartageFromParty: '',
    cartageFromSkywinn: '',
    material: '',
    qty: '',
    unit: 'PCS',
    wtPerPcs: '',
    loadingCount: '',
    unloadingCount: '',
  };
}

function MasterRowModal({ section, month, initialRow, onClose, onSaved }) {
  const isEdit = Boolean(initialRow?.id);
  const isProdLike = section === 'PRODUCTION_REPORT' || section === 'LOADING_UNLOADING';
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory();
  const isPnL = section === 'ISSUE_MASTER' || section === 'RETURN_MASTER';

  const [form, setForm] = useState(() =>
    initialRow
      ? {
          ...emptyForm(section, month),
          ...initialRow,
          entryDate: initialRow.entryDate ? String(initialRow.entryDate).slice(0, 10) : '',
          kantaParchiWeight: initialRow.kantaParchiWeight ?? '',
          actualAmount: initialRow.actualAmount ?? '',
          haulting: initialRow.haulting ?? '',
          cartageFromParty: initialRow.cartageFromParty ?? '',
          cartageFromSkywinn: initialRow.cartageFromSkywinn ?? '',
          qty: initialRow.qty ?? '',
          wtPerPcs: initialRow.wtPerPcs ?? '',
          loadingCount: initialRow.loadingCount ?? '',
          unloadingCount: initialRow.unloadingCount ?? '',
        }
      : emptyForm(section, month)
  );
  const [saving, setSaving] = useState(false);

  const totalSkywinn = n(form.actualAmount) + n(form.haulting);
  const diff = n(form.cartageFromParty) - totalSkywinn;
  const totalWt = n(form.qty) * n(form.wtPerPcs);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sheetMonth: month,
        section,
        entryDate: form.entryDate || null,
        partyName: form.partyName,
        challanNumber: form.challanNumber,
        kantaParchiWeight: form.kantaParchiWeight === '' ? 0 : n(form.kantaParchiWeight),
        extraRef: form.extraRef,
        tptName: form.tptName,
        builtyNumber: form.builtyNumber,
        paymentStatus: form.paymentStatus,
        paymentMethod: form.paymentMethod,
        vehicleNumber: form.vehicleNumber,
        driverName: form.driverName,
        driverNumber: form.driverNumber,
        remarks: form.remarks,
        actualAmount: form.actualAmount === '' ? 0 : n(form.actualAmount),
        haulting: form.haulting === '' ? 0 : n(form.haulting),
        cartageFromParty: form.cartageFromParty === '' ? 0 : n(form.cartageFromParty),
        cartageFromSkywinn: form.cartageFromSkywinn === '' ? 0 : n(form.cartageFromSkywinn),
        material: form.material,
        qty: form.qty === '' ? 0 : n(form.qty),
        unit: form.unit || 'PCS',
        wtPerPcs: form.wtPerPcs === '' ? 0 : n(form.wtPerPcs),
        loadingCount: form.loadingCount === '' ? 0 : n(form.loadingCount),
        unloadingCount: form.unloadingCount === '' ? 0 : n(form.unloadingCount),
      };
      if (isEdit) {
        await apiRequest(`/api/company/master-sheet/${initialRow.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/company/master-sheet', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      if (form.vehicleNumber && form.vehicleNumber.trim()) {
        saveDriver({
          vehicleNo: form.vehicleNumber,
          driverName: form.driverName,
          driverMobile: form.driverNumber,
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      alert(err.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const secMeta = SECTIONS.find((s) => s.id === section);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-[#0b2c59] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-bold">
            {isEdit ? 'Edit Entry' : 'Add Entry'} — {secMeta?.label} ({formatMonthLabel(month)})
          </h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-sm text-[#223354]">
          {isProdLike ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Date</label>
                  <input
                    type="date"
                    value={form.entryDate}
                    onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Material *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LED 1150 MM / PLATE 4'X2'"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Qty *</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={form.qty}
                    onChange={(e) => setForm({ ...form, qty: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Unit</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Wt / Pcs (KG)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.wtPerPcs}
                    onChange={(e) => setForm({ ...form, wtPerPcs: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Total Wt (Auto)</label>
                  <div className="px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 font-bold text-[#0d2c54]">
                    {totalWt.toFixed(2)} KG
                  </div>
                </div>
              </div>
              {section === 'LOADING_UNLOADING' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Loading</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.loadingCount}
                      onChange={(e) => setForm({ ...form, loadingCount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Unloading</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.unloadingCount}
                      onChange={(e) => setForm({ ...form, unloadingCount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Remark</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Date</label>
                  <input
                    type="date"
                    value={form.entryDate}
                    onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    {section === 'ONE_SIDED' ? 'Company Name *' : 'Party Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.partyName}
                    onChange={(e) => setForm({ ...form, partyName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Challan Number</label>
                  <input
                    type="text"
                    placeholder={section === 'ISSUE_MASTER' ? 'IH-393' : 'RH-423'}
                    value={form.challanNumber}
                    onChange={(e) => setForm({ ...form, challanNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-[#0d2c54]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kata Parchi Wt (KG)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.kantaParchiWeight}
                    onChange={(e) => setForm({ ...form, kantaParchiWeight: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                {(section === 'ISSUE_MASTER' || section === 'PURCHASE' || section === 'RENTAL_MATERIAL') && (
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {section === 'ISSUE_MASTER' ? 'Return to Vendor' : section === 'PURCHASE' ? 'Order For' : 'Rental For'}
                    </label>
                    <input
                      type="text"
                      value={form.extraRef}
                      onChange={(e) => setForm({ ...form, extraRef: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold mb-1">TPT Name</label>
                  <input
                    type="text"
                    placeholder="SELF / LOCAL / HRC / ASHISH ROAD"
                    value={form.tptName}
                    onChange={(e) => setForm({ ...form, tptName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Builty Number</label>
                  <input
                    type="text"
                    value={form.builtyNumber}
                    onChange={(e) => setForm({ ...form, builtyNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {isPnL ? (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-blue-50/60 border border-blue-100 rounded-lg p-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Actual Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.actualAmount}
                      onChange={(e) => setForm({ ...form, actualAmount: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Haulting (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.haulting}
                      onChange={(e) => setForm({ ...form, haulting: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Total Skywinn</label>
                    <div className="px-2.5 py-1.5 border border-slate-200 rounded bg-white font-bold text-[#0d2c54]">
                      ₹{fmtMoney(totalSkywinn)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Cartage From Party</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.cartageFromParty}
                      onChange={(e) => setForm({ ...form, cartageFromParty: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Diff / P&amp;L</label>
                    <div className={`px-2.5 py-1.5 border rounded font-bold text-xs ${diff > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : diff < 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-slate-200 text-slate-600'}`}>
                      ₹{fmtMoney(diff)} ({calcProfitLoss(diff)})
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Cartage From SKYWINN (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.cartageFromSkywinn}
                      onChange={(e) => setForm({ ...form, cartageFromSkywinn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Payment Status</label>
                    <select
                      value={form.paymentStatus}
                      onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="DONE">DONE</option>
                      <option value="NA">NA</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Vehicle No.</label>
                  <VehicleNoAutocomplete
                    value={form.vehicleNumber}
                    onChange={(val) => setForm((prev) => ({ ...prev, vehicleNumber: val }))}
                    drivers={savedDrivers}
                    onSelectDriver={(d) =>
                      setForm((prev) => ({
                        ...prev,
                        vehicleNumber: d.vehicleNo || prev.vehicleNumber,
                        driverName: d.driverName || prev.driverName,
                        driverNumber: d.driverMobile || prev.driverNumber,
                      }))
                    }
                    onExactMatch={(d) =>
                      setForm((prev) => ({
                        ...prev,
                        driverName: prev.driverName || d.driverName || '',
                        driverNumber: prev.driverNumber || d.driverMobile || '',
                      }))
                    }
                    placeholder="Vehicle No. (e.g. CH)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Driver Name</label>
                  <input
                    type="text"
                    value={form.driverName}
                    onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Driver Mobile</label>
                  <input
                    type="text"
                    value={form.driverNumber}
                    onChange={(e) => setForm({ ...form, driverNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                {isPnL && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Payment Status</label>
                    <select
                      value={form.paymentStatus}
                      onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="DONE">DONE</option>
                      <option value="NA">NA</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {section === 'ISSUE_MASTER' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Payment Method</label>
                    <input
                      type="text"
                      placeholder="IN MONTHLY BILL / CASH / NILL"
                      value={form.paymentMethod}
                      onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
                <div className={section === 'ISSUE_MASTER' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-bold mb-1">Remarks</label>
                  <input
                    type="text"
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#1261d4] hover:bg-[#0e4ead] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

async function fetchLogoPngBase64() {
  try {
    const res = await fetch('/images/brand-logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onloadend = () => {
        const s = String(r.result || '');
        const idx = s.indexOf(',');
        resolve(idx >= 0 ? s.slice(idx + 1) : null);
      };
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function exportMasterSheetExcel(month, entries) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SKYWINN SCAFFOLDING AND SHUTTERING CHANDIGARH';
  const monthLabel = formatMonthLabel(month);
  const logoBase64 = await fetchLogoPngBase64();
  const todayStr = new Date().toLocaleDateString('en-IN');

  const addBrandHeader = (ws, maxCol, subtitle) => {
    ws.getRow(1).height = 24;
    ws.getRow(2).height = 18;
    ws.mergeCells(1, 2, 1, maxCol - 1);
    ws.getCell(1, 2).value = 'SKYWINN SCAFFOLDING AND SHUTTERING CHANDIGARH';
    ws.getCell(1, 2).font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF0D2C54' } };
    ws.getCell(1, 2).alignment = { horizontal: 'center', vertical: 'middle' };

    ws.getCell(1, maxCol).value = `Date: ${todayStr}`;
    ws.getCell(1, maxCol).font = { name: 'Arial', size: 9.5, bold: true };
    ws.getCell(1, maxCol).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.mergeCells(2, 2, 2, maxCol);
    ws.getCell(2, 2).value = `${monthLabel} — ${subtitle}`;
    ws.getCell(2, 2).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1261D4' } };
    ws.getCell(2, 2).alignment = { horizontal: 'center', vertical: 'middle' };

    if (logoBase64) {
      const imgId = wb.addImage({ base64: logoBase64, extension: 'png' });
      ws.addImage(imgId, { tl: { col: 0.1, row: 0.1 }, ext: { width: 28, height: 38 } });
    }
  };

  const wsMaster = wb.addWorksheet('MASTER SHEET');
  addBrandHeader(wsMaster, 19, 'MASTER SHEET (ALL SECTIONS)');

  const bySec = (s) => entries.filter((e) => e.section === s);
  let rowPtr = 4;

  const writeSection = (title, headers, rows, buildRow, totalFn) => {
    wsMaster.mergeCells(rowPtr, 1, rowPtr, headers.length);
    const tCell = wsMaster.getCell(rowPtr, 1);
    tCell.value = `${monthLabel} — ${title}`;
    tCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    tCell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    wsMaster.getRow(rowPtr).height = 22;
    rowPtr += 1;

    const hRow = wsMaster.getRow(rowPtr);
    hRow.height = 26;
    headers.forEach((h, i) => {
      const c = hRow.getCell(i + 1);
      c.value = h;
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };
      c.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF0D2C54' } };
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });
    rowPtr += 1;

    const dataStart = rowPtr;
    rows.forEach((r, idx) => {
      const vals = buildRow(r, idx, rowPtr);
      const exRow = wsMaster.getRow(rowPtr);
      vals.forEach((v, ci) => {
        const c = exRow.getCell(ci + 1);
        c.value = v;
        c.font = { name: 'Arial', size: 9 };
        c.border = { top: { style: 'thin', color: { argb: 'FFCBD5E1' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
      });
      rowPtr += 1;
    });
    const dataEnd = Math.max(dataStart, rowPtr - 1);

    if (totalFn) {
      const tRow = wsMaster.getRow(rowPtr);
      const totVals = totalFn(dataStart, dataEnd, rows);
      totVals.forEach((v, ci) => {
        const c = tRow.getCell(ci + 1);
        c.value = v;
        c.font = { name: 'Arial', size: 9.5, bold: true };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        c.border = { top: { style: 'thin' }, bottom: { style: 'medium' }, left: { style: 'thin' }, right: { style: 'thin' } };
      });
      rowPtr += 1;
    }
    rowPtr += 2;
  };

  writeSection(
    'ISSUE MASTER TRACKING',
    ['S.NO', 'DATE', 'PARTY NAME', 'WT (KG)', 'RETURN TO VENDOR', 'CHALLAN NO', 'TPT NAME', 'BUILTY NO', 'STATUS', 'ACTUAL AMT', 'HAULTING', 'TOTAL SKYWINN', 'CARTAGE PARTY', 'DIFFERENCE', 'P/L', 'METHOD', 'VEHICLE NO', 'DRIVER NAME', 'DRIVER NO'],
    bySec('ISSUE_MASTER'),
    (r, idx, rn) => {
      const tot = n(r.actualAmount) + n(r.haulting);
      const diff = n(r.cartageFromParty) - tot;
      return [
        idx + 1, r.entryDate || '', r.partyName || '', n(r.kantaParchiWeight), r.extraRef || '',
        r.challanNumber || '', r.tptName || '', r.builtyNumber || '', r.paymentStatus || '',
        n(r.actualAmount), n(r.haulting),
        { formula: `J${rn}+K${rn}`, result: tot },
        n(r.cartageFromParty),
        { formula: `M${rn}-L${rn}`, result: diff },
        { formula: `IF(N${rn}>0,"PROFIT",IF(N${rn}<0,"LOSS","NEUTRAL"))`, result: calcProfitLoss(diff) },
        r.paymentMethod || '', r.vehicleNumber || '', r.driverName || '', r.driverNumber || '',
      ];
    },
    (s, e, rows) => [
      'TOTAL', '', '', { formula: `SUM(D${s}:D${e})`, result: rows.reduce((a, r) => a + n(r.kantaParchiWeight), 0) },
      '', '', '', '', '',
      { formula: `SUM(J${s}:J${e})`, result: rows.reduce((a, r) => a + n(r.actualAmount), 0) },
      { formula: `SUM(K${s}:K${e})`, result: rows.reduce((a, r) => a + n(r.haulting), 0) },
      { formula: `SUM(L${s}:L${e})`, result: rows.reduce((a, r) => a + n(r.actualAmount) + n(r.haulting), 0) },
      { formula: `SUM(M${s}:M${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromParty), 0) },
      { formula: `SUM(N${s}:N${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromParty) - (n(r.actualAmount) + n(r.haulting)), 0) },
      '', '', '', '', '',
    ]
  );

  writeSection(
    'TRANSPORTATION REPORT ON RETURN MATERIAL FROM PARTIES',
    ['S.NO', 'DATE', 'PARTY NAME', 'WT (KG)', 'CHALLAN NO', 'TPT NAME', 'BUILTY NO', 'STATUS', 'ACTUAL AMT', 'HAULTING', 'TOTAL SKYWINN', 'CARTAGE PARTY', 'DIFFERENCE', 'P/L', 'VEHICLE NO', 'DRIVER NAME', 'DRIVER NO', 'REMARKS'],
    bySec('RETURN_MASTER'),
    (r, idx, rn) => {
      const tot = n(r.actualAmount) + n(r.haulting);
      const diff = n(r.cartageFromParty) - tot;
      return [
        idx + 1, r.entryDate || '', r.partyName || '', n(r.kantaParchiWeight), r.challanNumber || '',
        r.tptName || '', r.builtyNumber || '', r.paymentStatus || '', n(r.actualAmount), n(r.haulting),
        { formula: `I${rn}+J${rn}`, result: tot },
        n(r.cartageFromParty),
        { formula: `L${rn}-K${rn}`, result: diff },
        { formula: `IF(M${rn}>0,"PROFIT",IF(M${rn}<0,"LOSS","NEUTRAL"))`, result: calcProfitLoss(diff) },
        r.vehicleNumber || '', r.driverName || '', r.driverNumber || '', r.remarks || '',
      ];
    },
    (s, e, rows) => [
      'TOTAL', '', '', { formula: `SUM(D${s}:D${e})`, result: rows.reduce((a, r) => a + n(r.kantaParchiWeight), 0) },
      '', '', '', '',
      { formula: `SUM(I${s}:I${e})`, result: rows.reduce((a, r) => a + n(r.actualAmount), 0) },
      { formula: `SUM(J${s}:J${e})`, result: rows.reduce((a, r) => a + n(r.haulting), 0) },
      { formula: `SUM(K${s}:K${e})`, result: rows.reduce((a, r) => a + n(r.actualAmount) + n(r.haulting), 0) },
      { formula: `SUM(L${s}:L${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromParty), 0) },
      { formula: `SUM(M${s}:M${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromParty) - (n(r.actualAmount) + n(r.haulting)), 0) },
      '', '', '', '', '',
    ]
  );

  writeSection(
    'ONE SIDED FROM SKYWINN',
    ['S.NO', 'DATE', 'COMPANY NAME', 'WT (KG)', 'CHALLAN NO', 'TPT NAME', 'VEHICLE NO', 'BUILTY NO', 'DRIVER NO', 'STATUS', 'CARTAGE SKYWINN', 'REMARKS'],
    bySec('ONE_SIDED'),
    (r, idx) => [idx + 1, r.entryDate || '', r.partyName || '', n(r.kantaParchiWeight), r.challanNumber || '', r.tptName || '', r.vehicleNumber || '', r.builtyNumber || '', r.driverNumber || '', r.paymentStatus || '', n(r.cartageFromSkywinn), r.remarks || ''],
    (s, e, rows) => ['TOTAL', '', '', { formula: `SUM(D${s}:D${e})`, result: rows.reduce((a, r) => a + n(r.kantaParchiWeight), 0) }, '', '', '', '', '', '', { formula: `SUM(K${s}:K${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromSkywinn), 0) }, '']
  );

  writeSection(
    'TRANSPORTATION ON PURCHASE REPORT',
    ['S.NO', 'DATE', 'PARTY NAME', 'WT (KG)', 'CHALLAN NO', 'ORDER FOR', 'TPT NAME', 'BUILTY NO', 'VEHICLE NO', 'DRIVER NAME', 'DRIVER NO', 'STATUS', 'CARTAGE SKYWINN', 'REMARKS'],
    bySec('PURCHASE'),
    (r, idx) => [idx + 1, r.entryDate || '', r.partyName || '', n(r.kantaParchiWeight), r.challanNumber || '', r.extraRef || '', r.tptName || '', r.builtyNumber || '', r.vehicleNumber || '', r.driverName || '', r.driverNumber || '', r.paymentStatus || '', n(r.cartageFromSkywinn), r.remarks || ''],
    (s, e, rows) => ['TOTAL', '', '', { formula: `SUM(D${s}:D${e})`, result: rows.reduce((a, r) => a + n(r.kantaParchiWeight), 0) }, '', '', '', '', '', '', '', '', { formula: `SUM(M${s}:M${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromSkywinn), 0) }, '']
  );

  writeSection(
    'RENTAL MATERIAL REPORT',
    ['S.NO', 'DATE', 'PARTY NAME', 'CHALLAN NO', 'WT (KG)', 'RENTAL FOR', 'TPT NAME', 'BUILTY NO', 'DRIVER NAME', 'VEHICLE NO', 'DRIVER NO', 'PAYMENT', 'CARTAGE SKYWINN', 'REMARKS'],
    bySec('RENTAL_MATERIAL'),
    (r, idx) => [idx + 1, r.entryDate || '', r.partyName || '', r.challanNumber || '', n(r.kantaParchiWeight), r.extraRef || '', r.tptName || '', r.builtyNumber || '', r.driverName || '', r.vehicleNumber || '', r.driverNumber || '', r.paymentStatus || '', n(r.cartageFromSkywinn), r.remarks || ''],
    (s, e, rows) => ['TOTAL', '', '', '', { formula: `SUM(E${s}:E${e})`, result: rows.reduce((a, r) => a + n(r.kantaParchiWeight), 0) }, '', '', '', '', '', '', '', { formula: `SUM(M${s}:M${e})`, result: rows.reduce((a, r) => a + n(r.cartageFromSkywinn), 0) }, '']
  );

  wsMaster.columns = [
    { width: 7 }, { width: 12 }, { width: 28 }, { width: 12 }, { width: 16 },
    { width: 13 }, { width: 14 }, { width: 11 }, { width: 11 }, { width: 12 },
    { width: 10 }, { width: 13 }, { width: 13 }, { width: 12 }, { width: 10 },
    { width: 16 }, { width: 15 }, { width: 16 }, { width: 14 },
  ];

  // Sheet 2: PRODUCTION + LOADING/UNLOADING
  const wsProd = wb.addWorksheet('PRODUCTION');
  addBrandHeader(wsProd, 10, 'PRODUCTION & LOADING/UNLOADING REPORT');
  const prodRows = bySec('PRODUCTION_REPORT');
  const luRows = bySec('LOADING_UNLOADING');
  wsProd.getCell(4, 1).value = `${monthLabel} — MANUFACTURING / PRODUCTION`;
  wsProd.getCell(4, 1).font = { bold: true, size: 11, color: { argb: 'FF0B2C59' } };
  ['S.NO', 'DATE', 'MATERIAL', 'QTY', 'UNIT', 'WT/PCS', 'TOTAL WT', 'REMARK'].forEach((h, i) => {
    const c = wsProd.getCell(5, i + 1);
    c.value = h;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9.5 };
  });
  prodRows.forEach((r, idx) => {
    const rn = 6 + idx;
    const tw = n(r.qty) * n(r.wtPerPcs);
    [idx + 1, r.entryDate || '', r.material || '', n(r.qty), r.unit || 'PCS', n(r.wtPerPcs), { formula: `D${rn}*F${rn}`, result: tw }, r.remarks || ''].forEach((v, ci) => {
      wsProd.getCell(rn, ci + 1).value = v;
    });
  });
  const pTotRow = 6 + prodRows.length;
  wsProd.getCell(pTotRow, 1).value = 'TOTAL';
  wsProd.getCell(pTotRow, 7).value = { formula: `SUM(G6:G${Math.max(6, pTotRow - 1)})`, result: prodRows.reduce((a, r) => a + n(r.qty) * n(r.wtPerPcs), 0) };
  wsProd.getRow(pTotRow).font = { bold: true };

  const luStart = pTotRow + 3;
  wsProd.getCell(luStart - 1, 1).value = `${monthLabel} — LOADING / UNLOADING REPORT`;
  wsProd.getCell(luStart - 1, 1).font = { bold: true, size: 11, color: { argb: 'FF0B2C59' } };
  ['S.NO', 'DATE', 'MATERIAL', 'QTY', 'UNIT', 'WT/PCS', 'TOTAL WT', 'LOADING', 'UNLOADING', 'REMARK'].forEach((h, i) => {
    const c = wsProd.getCell(luStart, i + 1);
    c.value = h;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2C59' } };
    c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9.5 };
  });
  luRows.forEach((r, idx) => {
    const rn = luStart + 1 + idx;
    const tw = n(r.qty) * n(r.wtPerPcs);
    [idx + 1, r.entryDate || '', r.material || '', n(r.qty), r.unit || 'PCS', n(r.wtPerPcs), { formula: `D${rn}*F${rn}`, result: tw }, n(r.loadingCount), n(r.unloadingCount), r.remarks || ''].forEach((v, ci) => {
      wsProd.getCell(rn, ci + 1).value = v;
    });
  });
  const luTotRow = luStart + 1 + luRows.length;
  wsProd.getCell(luTotRow, 1).value = 'TOTAL';
  wsProd.getCell(luTotRow, 4).value = { formula: `SUM(D${luStart + 1}:D${Math.max(luStart + 1, luTotRow - 1)})`, result: luRows.reduce((a, r) => a + n(r.qty), 0) };
  wsProd.getCell(luTotRow, 7).value = { formula: `SUM(G${luStart + 1}:G${Math.max(luStart + 1, luTotRow - 1)})`, result: luRows.reduce((a, r) => a + n(r.qty) * n(r.wtPerPcs), 0) };
  wsProd.getCell(luTotRow, 8).value = { formula: `SUM(H${luStart + 1}:H${Math.max(luStart + 1, luTotRow - 1)})`, result: luRows.reduce((a, r) => a + n(r.loadingCount), 0) };
  wsProd.getCell(luTotRow, 9).value = { formula: `SUM(I${luStart + 1}:I${Math.max(luStart + 1, luTotRow - 1)})`, result: luRows.reduce((a, r) => a + n(r.unloadingCount), 0) };
  wsProd.getRow(luTotRow).font = { bold: true };
  wsProd.columns = [{ width: 7 }, { width: 12 }, { width: 26 }, { width: 10 }, { width: 8 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 11 }, { width: 32 }];

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SKYWINN-MASTER-SHEET-${month}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function currentMonthYm() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function MasterDataView({ user, onBack }) {
  const [month, setMonth] = useState(() => currentMonthYm());
  const [months, setMonths] = useState(() => [currentMonthYm()]);
  const [selectedFy, setSelectedFy] = useState('ALL');
  const [entries, setEntries] = useState([]);
  const [activeSection, setActiveSection] = useState('ISSUE_MASTER');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [modalRow, setModalRow] = useState(null); // null | {} (new) | row (edit)

  const fyOptions = useMemo(() => {
    const set = new Set();
    const curFy = getCurrentFinancialYear();
    const curStart = Number(curFy.slice(0, 4));
    set.add(`${curStart + 1}-${String((curStart + 2) % 100).padStart(2, '0')}`);
    set.add(curFy);
    set.add(`${curStart - 1}-${String(curStart % 100).padStart(2, '0')}`);
    for (const m of months || []) {
      const f = getFinancialYearForMonth(m);
      if (f) set.add(f);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [months]);

  const visibleMonths = useMemo(() => {
    if (selectedFy === 'ALL') return months;
    return (months || []).filter((m) => getFinancialYearForMonth(m) === selectedFy);
  }, [months, selectedFy]);

  const loadData = useCallback(async (targetMonth) => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/company/master-sheet?month=${encodeURIComponent(targetMonth)}`);
      let rows = res?.entries || [];
      const initKey = `skywinn_nov_master_init_${user?.companyId || 'default'}`;
      if (targetMonth === '2026-11' && rows.length === 0 && !localStorage.getItem(initKey)) {
        await apiRequest('/api/company/master-sheet/import-november?month=2026-11', { method: 'POST' });
        localStorage.setItem(initKey, '1');
        const reloaded = await apiRequest(`/api/company/master-sheet?month=${encodeURIComponent(targetMonth)}`);
        rows = reloaded?.entries || [];
        setMonths(reloaded?.months || ['2026-11']);
      } else {
        setMonths(res?.months || [targetMonth]);
      }
      setEntries((rows || []).map((row) => (row?.material != null ? { ...row, material: String(row.material).toUpperCase() } : row)));
    } catch (err) {
      showTopToast('error', err.message || 'Failed to load Master Data.');
    } finally {
      setLoading(false);
    }
  }, [user?.companyId]);

  const buildContinuousMonths = useCallback((existingList = [], extraDates = []) => {
    const all = new Set((existingList || []).filter((m) => /^\d{4}-\d{2}$/.test(String(m || ''))));
    const today = new Date();
    const fyStartYear = today.getMonth() + 1 >= 4 ? today.getFullYear() : today.getFullYear() - 1;
    let earliest = `${fyStartYear}-04`;
    let latest = currentMonthYm();

    const consider = (ym) => {
      if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return;
      all.add(ym);
      if (ym < earliest) earliest = ym;
      if (ym > latest) latest = ym;
    };

    all.forEach(consider);
    (extraDates || []).forEach((d) => {
      if (d) consider(String(d).slice(0, 7));
    });

    const [ey, em] = earliest.split('-').map(Number);
    const [ly, lm] = latest.split('-').map(Number);
    let y = ey;
    let m = em;
    let guard = 0;
    while ((y < ly || (y === ly && m <= lm)) && guard < 120) {
      all.add(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      guard += 1;
    }

    return Array.from(all).sort((a, b) => b.localeCompare(a));
  }, []);

  const syncAllViaExistingEndpoints = useCallback(async (existingMonths = []) => {
    const safeFetchList = async (url) => {
      try {
        const res = await apiRequest(url);
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    };

    const [challans, vendorChallans, productions] = await Promise.all([
      safeFetchList('/api/company/challans'),
      safeFetchList('/api/company/vendor-challans'),
      safeFetchList('/api/company/production'),
    ]);

    const todayIso = new Date().toISOString().slice(0, 10);
    const upper = (v) => String(v || '').trim().toUpperCase();
    const trim = (v) => String(v || '').trim();
    const toDateStr = (d) => (d ? String(d).slice(0, 10) : todayIso);

    const pendingPayloads = [];
    const extraDates = [];

    // 1. Party challans grouped by (month, section, challanNumber)
    const partyGroups = new Map();
    for (const c of challans) {
      const type = upper(c?.type);
      const section = type === 'ISSUE' ? 'ISSUE_MASTER' : type === 'RECEIVE' ? 'RETURN_MASTER' : null;
      const challanNo = trim(c?.challanNumber);
      if (!section || !challanNo) continue;
      const dateStr = toDateStr(c?.challanDate);
      const ym = dateStr.slice(0, 7);
      extraDates.push(dateStr);
      const key = `${ym}::${section}::${upper(challanNo)}`;
      if (!partyGroups.has(key)) partyGroups.set(key, []);
      partyGroups.get(key).push({ ...c, _section: section, _dateStr: dateStr, _ym: ym, _challanNo: challanNo });
    }
    for (const lines of partyGroups.values()) {
      const first = lines[0];
      const isIssue = first._section === 'ISSUE_MASTER';
      const totalCartage = lines.reduce((sum, x) => sum + n(x?.transportCharge), 0);
      const kataWt = lines.map((x) => n(x?.estimateWeight)).find((w) => w > 0) || 0;
      pendingPayloads.push({
        sheetMonth: first._ym,
        section: first._section,
        entryDate: first._dateStr,
        partyName: upper(first?.partyName),
        challanNumber: first._challanNo,
        kantaParchiWeight: kataWt,
        cartageFromParty: isIssue ? totalCartage : 0,
        cartageFromSkywinn: isIssue ? 0 : totalCartage,
        vehicleNumber: upper(lines.map((x) => x?.vehicleNo).find((v) => trim(v))),
        driverName: upper(lines.map((x) => x?.transporterName).find((v) => trim(v))),
        driverNumber: trim(lines.map((x) => x?.driverMobile).find((v) => trim(v))),
        paymentStatus: isIssue ? 'PENDING' : 'NA',
        paymentMethod: isIssue ? 'IN MONTHLY BILL' : '',
        remarks: trim(lines.map((x) => x?.notes).find((v) => trim(v))),
      });
    }

    // 2. Vendor challans grouped by (month, section, challanNumber)
    const vendorGroups = new Map();
    for (const vc of vendorChallans) {
      const t = upper(vc?.challanType);
      const section = t === 'PURCHASE' ? 'PURCHASE' : t === 'RENTAL_IN' ? 'RENTAL_MATERIAL' : t === 'RETURN_VENDOR' ? 'ONE_SIDED' : null;
      const challanNo = trim(vc?.challanNumber);
      if (!section || !challanNo) continue;
      const dateStr = toDateStr(vc?.challanDate);
      const ym = dateStr.slice(0, 7);
      extraDates.push(dateStr);
      const key = `${ym}::${section}::${upper(challanNo)}`;
      if (!vendorGroups.has(key)) vendorGroups.set(key, []);
      vendorGroups.get(key).push({ ...vc, _section: section, _dateStr: dateStr, _ym: ym, _challanNo: challanNo });
    }
    for (const lines of vendorGroups.values()) {
      const first = lines[0];
      const totalCartage = lines.reduce((sum, x) => sum + n(x?.transportCharge), 0);
      const kataWt = lines.map((x) => n(x?.estimateWeight)).find((w) => w > 0) || 0;
      pendingPayloads.push({
        sheetMonth: first._ym,
        section: first._section,
        entryDate: first._dateStr,
        partyName: upper(first?.vendorName),
        challanNumber: first._challanNo,
        kantaParchiWeight: kataWt,
        cartageFromParty: 0,
        cartageFromSkywinn: totalCartage,
        vehicleNumber: upper(lines.map((x) => x?.vehicleNo).find((v) => trim(v))),
        driverName: upper(lines.map((x) => x?.transporterName).find((v) => trim(v))),
        driverNumber: trim(lines.map((x) => x?.driverMobile).find((v) => trim(v))),
        paymentStatus: '',
        paymentMethod: '',
        remarks: trim(lines.map((x) => x?.notes).find((v) => trim(v))),
      });
    }

    // 3. Production records
    for (const pr of productions) {
      const itemName = upper(pr?.itemName);
      if (!pr?.id || !itemName) continue;
      const dateStr = toDateStr(pr?.productionDate);
      const ym = dateStr.slice(0, 7);
      extraDates.push(dateStr);
      pendingPayloads.push({
        sheetMonth: ym,
        section: 'PRODUCTION_REPORT',
        entryDate: dateStr,
        extraRef: `PROD-${pr.id}`,
        material: itemName,
        qty: n(pr?.quantity),
        unit: 'PCS',
        wtPerPcs: n(pr?.unitWeightKg),
        remarks: trim(pr?.notes || pr?.batchNo),
      });
    }

    const touchedMonths = Array.from(new Set(pendingPayloads.map((p) => p.sheetMonth))).sort();
    const existingByMonth = new Map();
    const nextOrderByKey = new Map();
    const knownMonths = new Set(existingMonths || []);

    await Promise.all(
      touchedMonths.map(async (ym) => {
        try {
          const data = await apiRequest(`/api/company/master-sheet?month=${encodeURIComponent(ym)}`);
          const rows = Array.isArray(data?.entries) ? data.entries : [];
          (data?.months || []).forEach((m) => knownMonths.add(m));
          const keys = new Set();
          for (const row of rows) {
            const sec = upper(row?.section);
            if (sec === 'PRODUCTION_REPORT' && trim(row?.extraRef)) {
              keys.add(`PRODUCTION_REPORT::${upper(row.extraRef)}`);
            } else if (trim(row?.challanNumber)) {
              keys.add(`${sec}::${upper(row.challanNumber)}`);
            }
            const ok = `${ym}::${sec}`;
            nextOrderByKey.set(ok, Math.max(nextOrderByKey.get(ok) || 0, n(row?.sortOrder)));
          }
          existingByMonth.set(ym, keys);
        } catch {
          existingByMonth.set(ym, new Set());
        }
      })
    );

    let createdCount = 0;
    let skippedCount = 0;
    for (const payload of pendingPayloads) {
      const seen = existingByMonth.get(payload.sheetMonth) || new Set();
      const dedupeKey = payload.section === 'PRODUCTION_REPORT'
        ? `PRODUCTION_REPORT::${upper(payload.extraRef)}`
        : `${payload.section}::${upper(payload.challanNumber)}`;
      if (seen.has(dedupeKey)) {
        skippedCount += 1;
        continue;
      }
      const ok = `${payload.sheetMonth}::${payload.section}`;
      const sortOrder = (nextOrderByKey.get(ok) || 0) + 1;
      nextOrderByKey.set(ok, sortOrder);
      await apiRequest('/api/company/master-sheet', {
        method: 'POST',
        body: JSON.stringify({ ...payload, sortOrder }),
      });
      seen.add(dedupeKey);
      existingByMonth.set(payload.sheetMonth, seen);
      createdCount += 1;
    }

    const allMonths = buildContinuousMonths(Array.from(knownMonths), extraDates);
    return {
      created: createdCount,
      updated: skippedCount,
      months: allMonths,
      message: createdCount > 0
        ? `Synced Master Sheet: ${createdCount} new row(s) added, ${skippedCount} already present across ${touchedMonths.length} month(s).`
        : `Master Sheet is already up to date (${skippedCount} existing row(s) checked across ${touchedMonths.length} month(s)).`,
    };
  }, [buildContinuousMonths]);

  const handleSyncAllChallans = useCallback(async (silent = false) => {
    setSyncing(true);
    try {
      let res;
      try {
        res = await apiRequest('/api/company/master-sheet/sync-all', { method: 'POST' });
      } catch (err) {
        const msg = String(err?.message || '');
        const isMissingEndpoint = err?.status === 405 || err?.status === 404 || /not supported|method|405|404/i.test(msg);
        if (!isMissingEndpoint) throw err;
        res = await syncAllViaExistingEndpoints(months);
      }
      if (Array.isArray(res?.months) && res.months.length > 0) {
        setMonths(res.months);
      }
      await loadData(month);
      if (Array.isArray(res?.months) && res.months.length > 0) {
        setMonths((prev) => buildContinuousMonths([...prev, ...res.months]));
      }
      if (!silent || Number(res?.created || 0) > 0) {
        showTopToast('success', res?.message || 'All challans synced to monthly Master Sheets!');
      }
      return true;
    } catch (err) {
      if (!silent) {
        showTopToast('error', err.message || 'Failed to sync challans to Master Sheet.');
      }
      return false;
    } finally {
      setSyncing(false);
    }
  }, [buildContinuousMonths, loadData, month, months, syncAllViaExistingEndpoints]);

  useEffect(() => {
    loadData(month);
  }, [loadData, month]);

  useEffect(() => {
    const syncKey = `skywinn_master_auto_sync_v2_${user?.companyId || 'default'}`;
    if (!localStorage.getItem(syncKey)) {
      handleSyncAllChallans(true).then((ok) => {
        if (ok) localStorage.setItem(syncKey, '1');
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const summary = useMemo(() => {
    const wtSum = (sec) => entries.filter((e) => e.section === sec).reduce((a, e) => a + n(e.kantaParchiWeight), 0);
    const issueWt = wtSum('ISSUE_MASTER');
    const returnWt = wtSum('RETURN_MASTER');
    const oneSidedWt = wtSum('ONE_SIDED');
    const purchaseWt = wtSum('PURCHASE');
    const rentalWt = wtSum('RENTAL_MATERIAL');
    const prodWt = entries
      .filter((e) => e.section === 'PRODUCTION_REPORT')
      .reduce((a, e) => a + n(e.qty) * n(e.wtPerPcs), 0);
    const issueProfit = entries
      .filter((e) => e.section === 'ISSUE_MASTER')
      .reduce((a, e) => a + (n(e.cartageFromParty) - (n(e.actualAmount) + n(e.haulting))), 0);
    const returnProfit = entries
      .filter((e) => e.section === 'RETURN_MASTER')
      .reduce((a, e) => a + (n(e.cartageFromParty) - (n(e.actualAmount) + n(e.haulting))), 0);
    return { issueWt, returnWt, oneSidedWt, purchaseWt, rentalWt, prodWt, issueProfit, returnProfit };
  }, [entries]);

  const sectionRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (e.section !== activeSection) return false;
      if (!q) return true;
      return [e.partyName, e.challanNumber, e.vehicleNumber, e.driverName, e.material, e.tptName, e.remarks]
        .some((f) => String(f || '').toLowerCase().includes(q));
    });
  }, [entries, activeSection, search]);

  const handleDeleteRow = async (row) => {
    if (!window.confirm('Delete this master data entry?')) return;
    try {
      await apiRequest(`/api/company/master-sheet/${row.id}`, { method: 'DELETE' });
      showTopToast('success', 'Master data entry deleted!');
      await loadData(month);
    } catch (err) {
      showTopToast('error', err.message || 'Delete failed.');
    }
  };

  const handleNewMonth = () => {
    const input = window.prompt('Enter new month (YYYY-MM), e.g. 2027-01:', currentMonthYm());
    if (!input || !/^\d{4}-\d{2}$/.test(input.trim())) return;
    const ym = input.trim();
    if (!months.includes(ym)) setMonths((prev) => [ym, ...prev].sort().reverse());
    setMonth(ym);
  };

  const handleImportNov = async () => {
    if (!window.confirm(`Import/reset November 2026 Master Sheet data into ${formatMonthLabel(month)}? Existing rows for this month will be replaced.`)) return;
    try {
      const res = await apiRequest(`/api/company/master-sheet/import-november?month=${encodeURIComponent(month)}&replace=true`, { method: 'POST' });
      showTopToast('success', res?.message || `Imported November sheet into ${formatMonthLabel(month)}.`);
      await loadData(month);
    } catch (err) {
      showTopToast('error', err.message || 'Import failed.');
    }
  };

  const handleClearSection = async () => {
    const secMeta = SECTIONS.find((s) => s.id === activeSection);
    if (!window.confirm(`Delete ALL entries in "${secMeta?.label}" for ${formatMonthLabel(month)}? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/company/master-sheet/section?month=${encodeURIComponent(month)}&section=${encodeURIComponent(activeSection)}`, { method: 'DELETE' });
      showTopToast('success', `Cleared "${secMeta?.label}" for ${formatMonthLabel(month)}.`);
      await loadData(month);
    } catch (err) {
      showTopToast('error', err.message || 'Clear failed.');
    }
  };

  const handleDeleteMonth = async () => {
    if (!window.confirm(`Delete ALL master data across EVERY section for ${formatMonthLabel(month)}? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/company/master-sheet/month?month=${encodeURIComponent(month)}`, { method: 'DELETE' });
      showTopToast('success', `Cleared all entries for ${formatMonthLabel(month)}.`);
      await loadData(month);
    } catch (err) {
      showTopToast('error', err.message || 'Delete month failed.');
    }
  };

  const handleExportPdf = () => {
    const secMeta = SECTIONS.find((s) => s.id === activeSection);
    const isProdLike = activeSection === 'PRODUCTION_REPORT' || activeSection === 'LOADING_UNLOADING';
    const isPnL = activeSection === 'ISSUE_MASTER' || activeSection === 'RETURN_MASTER';
    if (isProdLike) {
      exportBrandedPdf(
        `${formatMonthLabel(month)} — ${secMeta?.fullTitle}`,
        activeSection === 'LOADING_UNLOADING'
          ? ['#', 'Date', 'Material', 'Qty', 'Unit', 'Wt/Pcs', 'Total Wt', 'Loading', 'Unloading', 'Remark']
          : ['#', 'Date', 'Material', 'Qty', 'Unit', 'Wt/Pcs', 'Total Wt', 'Remark'],
        sectionRows.map((r, i) => {
          const base = [i + 1, fmtDate(r.entryDate), r.material || '', n(r.qty), r.unit || 'PCS', n(r.wtPerPcs), (n(r.qty) * n(r.wtPerPcs)).toFixed(2)];
          return activeSection === 'LOADING_UNLOADING'
            ? [...base, n(r.loadingCount), n(r.unloadingCount), r.remarks || '']
            : [...base, r.remarks || ''];
        })
      );
    } else if (isPnL) {
      exportBrandedPdf(
        `${formatMonthLabel(month)} — ${secMeta?.fullTitle}`,
        ['#', 'Date', 'Party', 'Challan', 'Wt (KG)', 'TPT', 'Actual', 'Haulting', 'Total Skywinn', 'Cartage Party', 'Diff', 'P/L', 'Vehicle', 'Driver'],
        sectionRows.map((r, i) => {
          const tot = n(r.actualAmount) + n(r.haulting);
          const diff = n(r.cartageFromParty) - tot;
          return [i + 1, fmtDate(r.entryDate), r.partyName || '', r.challanNumber || '', n(r.kantaParchiWeight), r.tptName || '', fmtMoney(r.actualAmount), fmtMoney(r.haulting), fmtMoney(tot), fmtMoney(r.cartageFromParty), fmtMoney(diff), calcProfitLoss(diff), r.vehicleNumber || '', r.driverName || ''];
        })
      );
    } else {
      exportBrandedPdf(
        `${formatMonthLabel(month)} — ${secMeta?.fullTitle}`,
        ['#', 'Date', 'Party / Company', 'Challan', 'Wt (KG)', 'TPT', 'Vehicle', 'Driver', 'Status', 'Cartage Skywinn', 'Remarks'],
        sectionRows.map((r, i) => [i + 1, fmtDate(r.entryDate), r.partyName || '', r.challanNumber || '', n(r.kantaParchiWeight), r.tptName || '', r.vehicleNumber || '', r.driverName || '', r.paymentStatus || '', fmtMoney(r.cartageFromSkywinn), r.remarks || ''])
      );
    }
  };

  const isProdLike = activeSection === 'PRODUCTION_REPORT' || activeSection === 'LOADING_UNLOADING';
  const isPnL = activeSection === 'ISSUE_MASTER' || activeSection === 'RETURN_MASTER';

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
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
            <h1 className="text-[24px] font-extrabold text-[#0d2c54] leading-tight flex items-center gap-2">
              <FileSpreadsheet size={22} className="text-[#1261d4]" />
              Master Data
            </h1>
            <p className="text-xs text-slate-500">
              {formatMonthLabel(month)} — Complete editable Master Sheet &amp; Production Tracker
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setSelectedFy('ALL')}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                selectedFy === 'ALL' ? 'bg-[#0b2c59] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              All FY
            </button>
            {fyOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                title={getFinancialYearRange(opt).displayRange}
                onClick={() => {
                  setSelectedFy(opt);
                  const firstMatch = (months || []).find((m) => getFinancialYearForMonth(m) === opt);
                  if (firstMatch) setMonth(firstMatch);
                }}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  selectedFy === opt ? 'bg-[#1261d4] text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                FY {opt}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5">
            <Calendar size={14} className="text-[#1261d4]" />
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="text-xs font-bold text-[#0d2c54] bg-transparent focus:outline-none"
            >
              {(visibleMonths.length > 0 ? visibleMonths : months).map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)} (FY {getFinancialYearForMonth(m)})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleNewMonth}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0d2c54] text-xs font-bold cursor-pointer"
          >
            + New Month
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={() => handleSyncAllChallans(false)}
            title="Sync all existing challans, vendor challans, and production logs into monthly Master Sheets"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Syncing...' : 'Sync All Challans'}
          </button>
          <button
            type="button"
            onClick={handleImportNov}
            title="Re-import NOVEMBER_MASTER_SHEET.xlsx"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer"
          >
            <RefreshCw size={13} /> Import Nov Excel
          </button>
          <button
            type="button"
            onClick={handleClearSection}
            disabled={sectionRows.length === 0}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
          >
            <Trash2 size={13} /> Delete All (Tab)
          </button>
          <button
            type="button"
            onClick={handleDeleteMonth}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            <Trash2 size={13} /> Delete Month
          </button>
          <button
            type="button"
            onClick={() => exportMasterSheetExcel(month, entries)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
          >
            <Download size={13} /> Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b2c59] hover:bg-[#082447] text-white text-xs font-bold cursor-pointer"
          >
            <Printer size={13} /> PDF
          </button>
          <button
            type="button"
            onClick={() => setModalRow({})}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1261d4] hover:bg-[#0e4ead] text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={15} /> Add Row
          </button>
        </div>
      </div>

      {/* Live Operational Summary Strip (in Tons — matches Excel Summary Box) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Total Dispatch', val: `${(summary.issueWt / 1000).toFixed(3)} T`, sub: `P/L: ₹${fmtMoney(summary.issueProfit)}`, cls: 'border-blue-200 bg-blue-50/50 text-[#0d2c54]' },
          { label: 'Return Material', val: `${(summary.returnWt / 1000).toFixed(3)} T`, sub: `P/L: ₹${fmtMoney(summary.returnProfit)}`, cls: 'border-emerald-200 bg-emerald-50/50 text-emerald-900' },
          { label: 'New Purchase', val: `${(summary.purchaseWt / 1000).toFixed(3)} T`, sub: `${entries.filter((e) => e.section === 'PURCHASE').length} entries`, cls: 'border-indigo-200 bg-indigo-50/50 text-indigo-900' },
          { label: 'Rental Material', val: `${(summary.rentalWt / 1000).toFixed(3)} T`, sub: `${entries.filter((e) => e.section === 'RENTAL_MATERIAL').length} entries`, cls: 'border-amber-200 bg-amber-50/50 text-amber-900' },
          { label: 'One Sided', val: `${(summary.oneSidedWt / 1000).toFixed(3)} T`, sub: `${entries.filter((e) => e.section === 'ONE_SIDED').length} entries`, cls: 'border-slate-200 bg-slate-50 text-slate-800' },
          { label: 'Production Wt', val: `${(summary.prodWt / 1000).toFixed(3)} T`, sub: `${fmtMoney(summary.prodWt)} KG`, cls: 'border-purple-200 bg-purple-50/50 text-purple-900' },
        ].map((c) => (
          <div key={c.label} className={`rounded-xl border p-3 ${c.cls}`}>
            <div className="text-[10.5px] font-bold uppercase tracking-wide opacity-75">{c.label}</div>
            <div className="text-lg font-extrabold mt-0.5 tabular-nums">{c.val}</div>
            <div className="text-[10.5px] font-semibold opacity-75 mt-0.5">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Section Tabs + Search */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#0b2c59] px-2 pt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {SECTIONS.map((s) => {
              const count = entries.filter((e) => e.section === s.id).length;
              const active = activeSection === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSection(s.id)}
                  className={`px-3 py-2 rounded-t-lg text-xs font-bold transition cursor-pointer ${
                    active ? 'bg-white text-[#0d2c54]' : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {s.label} <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-blue-100 text-[#1261d4]' : 'bg-white/15 text-white'}`}>{count}</span>
                </button>
              );
            })}
          </div>
          <div className="relative pb-2 pr-2">
            <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              placeholder="Search section..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-7 pr-3 py-1.5 rounded-lg text-xs bg-white text-[#0d2c54] w-44 focus:outline-none"
            />
          </div>
        </div>

        {/* Table Body */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading Master Data...</div>
          ) : (
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-slate-100 text-[#0d2c54] font-bold border-b border-slate-200 whitespace-nowrap">
                  <th className="px-2.5 py-2.5">#</th>
                  <th className="px-2.5 py-2.5">Date</th>
                  {isProdLike ? (
                    <>
                      <th className="px-2.5 py-2.5">Material</th>
                      <th className="px-2.5 py-2.5 text-right">Qty</th>
                      <th className="px-2.5 py-2.5">Unit</th>
                      <th className="px-2.5 py-2.5 text-right">Wt/Pcs</th>
                      <th className="px-2.5 py-2.5 text-right">Total Wt</th>
                      {activeSection === 'LOADING_UNLOADING' && (
                        <>
                          <th className="px-2.5 py-2.5 text-right">Loading</th>
                          <th className="px-2.5 py-2.5 text-right">Unloading</th>
                        </>
                      )}
                      <th className="px-2.5 py-2.5">Remark</th>
                    </>
                  ) : (
                    <>
                      <th className="px-2.5 py-2.5">{activeSection === 'ONE_SIDED' ? 'Company' : 'Party Name'}</th>
                      <th className="px-2.5 py-2.5">Challan</th>
                      <th className="px-2.5 py-2.5 text-right">Kata Wt (KG)</th>
                      <th className="px-2.5 py-2.5">TPT</th>
                      <th className="px-2.5 py-2.5">Builty</th>
                      {isPnL ? (
                        <>
                          <th className="px-2.5 py-2.5 text-right">Actual</th>
                          <th className="px-2.5 py-2.5 text-right">Haulting</th>
                          <th className="px-2.5 py-2.5 text-right">Total Skywinn</th>
                          <th className="px-2.5 py-2.5 text-right">Cartage Party</th>
                          <th className="px-2.5 py-2.5 text-right">Diff / P&amp;L</th>
                        </>
                      ) : (
                        <>
                          <th className="px-2.5 py-2.5">Status</th>
                          <th className="px-2.5 py-2.5 text-right">Cartage Skywinn</th>
                        </>
                      )}
                      <th className="px-2.5 py-2.5">Vehicle</th>
                      <th className="px-2.5 py-2.5">Driver</th>
                    </>
                  )}
                  <th className="px-2.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sectionRows.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="py-12 text-center text-slate-400">
                      No entries in this section for {formatMonthLabel(month)}. Click <strong>+ Add Row</strong> to create one.
                    </td>
                  </tr>
                ) : (
                  sectionRows.map((r, idx) => {
                    const tot = n(r.actualAmount) + n(r.haulting);
                    const diff = n(r.cartageFromParty) - tot;
                    const pl = calcProfitLoss(diff);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80 whitespace-nowrap">
                        <td className="px-2.5 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-2.5 py-2">{fmtDate(r.entryDate)}</td>
                        {isProdLike ? (
                          <>
                            <td className="px-2.5 py-2 font-semibold text-[#0d2c54]">{r.material}</td>
                            <td className="px-2.5 py-2 text-right font-bold tabular-nums">{fmtMoney(r.qty)}</td>
                            <td className="px-2.5 py-2">{r.unit || 'PCS'}</td>
                            <td className="px-2.5 py-2 text-right tabular-nums">{n(r.wtPerPcs)}</td>
                            <td className="px-2.5 py-2 text-right font-bold text-[#0d2c54] tabular-nums">
                              {(n(r.qty) * n(r.wtPerPcs)).toFixed(1)}
                            </td>
                            {activeSection === 'LOADING_UNLOADING' && (
                              <>
                                <td className="px-2.5 py-2 text-right tabular-nums">{n(r.loadingCount) || '—'}</td>
                                <td className="px-2.5 py-2 text-right tabular-nums">{n(r.unloadingCount) || '—'}</td>
                              </>
                            )}
                            <td className="px-2.5 py-2 text-slate-500 max-w-[220px] truncate">{r.remarks || '—'}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-2.5 py-2 font-semibold text-[#0d2c54] max-w-[200px] truncate">{r.partyName}</td>
                            <td className="px-2.5 py-2 font-mono font-bold text-[#1261d4]">{r.challanNumber || '—'}</td>
                            <td className="px-2.5 py-2 text-right font-bold tabular-nums">{fmtMoney(r.kantaParchiWeight)}</td>
                            <td className="px-2.5 py-2">{r.tptName || '—'}</td>
                            <td className="px-2.5 py-2">{r.builtyNumber || '—'}</td>
                            {isPnL ? (
                              <>
                                <td className="px-2.5 py-2 text-right tabular-nums">₹{fmtMoney(r.actualAmount)}</td>
                                <td className="px-2.5 py-2 text-right tabular-nums">₹{fmtMoney(r.haulting)}</td>
                                <td className="px-2.5 py-2 text-right font-semibold tabular-nums">₹{fmtMoney(tot)}</td>
                                <td className="px-2.5 py-2 text-right font-semibold tabular-nums">₹{fmtMoney(r.cartageFromParty)}</td>
                                <td className="px-2.5 py-2 text-right">
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold ${pl === 'PROFIT' ? 'bg-emerald-100 text-emerald-800' : pl === 'LOSS' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'}`}>
                                    ₹{fmtMoney(diff)} {pl}
                                  </span>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-2.5 py-2">{r.paymentStatus || '—'}</td>
                                <td className="px-2.5 py-2 text-right font-semibold tabular-nums">₹{fmtMoney(r.cartageFromSkywinn)}</td>
                              </>
                            )}
                            <td className="px-2.5 py-2 font-mono text-[11px]">{r.vehicleNumber || '—'}</td>
                            <td className="px-2.5 py-2">
                              {r.driverName || '—'}
                              {r.driverNumber && <span className="block text-[10px] text-slate-400">{r.driverNumber}</span>}
                            </td>
                          </>
                        )}
                        <td className="px-2.5 py-2 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => setModalRow(r)}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[#0d2c54] font-bold cursor-pointer"
                          >
                            <Edit2 size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(r)}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer"
                          >
                            <Trash2 size={11} /> Delete
                          </button>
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

      {modalRow && (
        <MasterRowModal
          section={activeSection}
          month={month}
          initialRow={modalRow.id ? modalRow : null}
          onClose={() => setModalRow(null)}
          onSaved={() => loadData(month)}
        />
      )}
    </div>
  );
}
