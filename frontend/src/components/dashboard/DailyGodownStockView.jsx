import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit2,
  Factory,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EXPORT_COMPANY_NAME,
  computeTotalRunningMaterial,
  exportBrandedExcel,
  exportBrandedPdf,
  exportDailyStockExcel,
  exportDailyStockPdf,
  formatReportDate,
  parseDailyStockExcelFile,
} from '../../utils/exportUtils';
import { apiRequest } from '../../api/client';
import { showConfirmPopup, showTopToast } from './TopToast';
import { hasTaskPermission } from '../../constants/taskPermissions';

function localIsoDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(isoDate, delta) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return localIsoDate();
  d.setDate(d.getDate() + delta);
  return localIsoDate(d);
}

/* ============================================================================
 * DAILY GODOWN STOCK SHEET (Excel Formula View + Auto Rollover)
 * ==========================================================================*/
export function DailyGodownStockView({
  user,
  inventory = [],
  challans = [],
  logoUrl,
  onBack,
  onInventoryChanged,
  onGoToProduction,
  onEditItem,
}) {
  const canManageStock = hasTaskPermission(user, 'DAILY_STOCK_EDIT');
  const canEditItems = hasTaskPermission(user, 'INVENTORY_MANAGE');
  const canDeleteItems = hasTaskPermission(user, 'GODOWN_ITEM_DELETE');
  const canDeleteQty = hasTaskPermission(user, 'GODOWN_QTY_DELETE');
  const canForceDelete = !user?.isStaffAccount || hasTaskPermission(user, 'OWNER_FORCE_DELETE');
  const [stockDate, setStockDate] = useState(() => localIsoDate());
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [allowOpeningEdit, setAllowOpeningEdit] = useState(false);
  const [collapsed, setCollapsed] = useState({});
  const [edits, setEdits] = useState({}); // { [itemId]: { openingQty, receivedQty, productionQty, issuedQty } }
  const [toast, setToast] = useState(null);
  const fileRef = useRef(null);

  const runningStats = useMemo(
    () => computeTotalRunningMaterial(challans, inventory, stockDate),
    [challans, inventory, stockDate]
  );

  const showMsg = (type, text) => {
    setToast({ type, text });
    showTopToast(type, text);
    setTimeout(() => setToast(null), 5000);
  };

  const loadSheet = useCallback(async (date) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/company/godown-daily?date=${encodeURIComponent(date)}`);
      setSheet(data);
      setEdits({});
    } catch (err) {
      showMsg('error', err.message || 'Failed to load daily godown stock sheet.');
    } finally {
      setLoading(false);
    }
  }, []);

  const prevChallansSigRef = useRef(null);
  const challansSig = useMemo(() => {
    let qtySum = 0;
    let idSum = 0;
    for (const c of challans || []) {
      const t = String(c?.type || '').toUpperCase();
      if (t === 'ISSUE' || t === 'RECEIVE' || t === 'RECEIVE_EXCESS') {
        qtySum += Number(c?.quantity || 0);
        idSum += Number(c?.id || 0);
      }
    }
    return `${(challans || []).length}:${qtySum}:${idSum}`;
  }, [challans]);

  useEffect(() => {
    loadSheet(stockDate);
  }, [stockDate, loadSheet]);

  useEffect(() => {
    if (prevChallansSigRef.current === null) {
      prevChallansSigRef.current = challansSig;
      return;
    }
    if (prevChallansSigRef.current !== challansSig) {
      prevChallansSigRef.current = challansSig;
      apiRequest(`/api/company/godown-daily?date=${encodeURIComponent(stockDate)}`)
        .then((data) => setSheet(data))
        .catch(() => {});
    }
  }, [challansSig, stockDate]);

  const updateRowField = (item, field, rawVal) => {
    const val = Math.max(0, Math.floor(Number(rawVal) || 0));
    setEdits((prev) => {
      const base = prev[item.inventoryItemId] || {
        openingQty: item.openingQty,
        receivedQty: item.receivedQty,
        productionQty: item.productionQty,
        issuedQty: item.issuedQty,
      };
      return {
        ...prev,
        [item.inventoryItemId]: { ...base, [field]: val },
      };
    });
  };

  // Compute live Excel formulas directly on screen as the user types!
  const computed = useMemo(() => {
    if (!sheet) return null;
    const q = search.trim().toLowerCase();
    let totalOpen = 0;
    let totalRec = 0;
    let totalProd = 0;
    let totalIss = 0;
    let totalClose = 0;
    let goodWeightKg = 0;
    let repairWeightKg = 0;

    const sections = (sheet.sections || []).map((sec) => {
      const secItems = (sec.items || [])
        .map((item) => {
          const e = edits[item.inventoryItemId];
          const openingQty = e ? e.openingQty : item.openingQty;
          const receivedQty = e ? e.receivedQty : item.receivedQty;
          const productionQty = e ? e.productionQty : item.productionQty;
          const issuedQty = e ? e.issuedQty : item.issuedQty;
          const closingQty = openingQty + receivedQty + productionQty - issuedQty;
          const totalWeightKg = Math.round(closingQty * Number(item.unitWeightKg || 0) * 100) / 100;
          return {
            ...item,
            openingQty,
            receivedQty,
            productionQty,
            issuedQty,
            closingQty,
            totalWeightKg,
            dirty: Boolean(e),
          };
        });

      let sOpen = 0, sRec = 0, sProd = 0, sIss = 0, sClose = 0, sWt = 0;
      for (const i of secItems) {
        sOpen += i.openingQty;
        sRec += i.receivedQty;
        sProd += i.productionQty;
        sIss += i.issuedQty;
        sClose += i.closingQty;
        sWt += i.totalWeightKg;
      }
      totalOpen += sOpen;
      totalRec += sRec;
      totalProd += sProd;
      totalIss += sIss;
      totalClose += sClose;
      if (sec.isRepair) repairWeightKg += sWt;
      else goodWeightKg += sWt;

      const filteredItems = !q
        ? secItems
        : secItems.filter(
            (i) => i.itemName.toLowerCase().includes(q) || sec.category.toLowerCase().includes(q)
          );

      return {
        ...sec,
        totalOpeningQty: sOpen,
        totalReceivedQty: sRec,
        totalProductionQty: sProd,
        totalIssuedQty: sIss,
        totalClosingQty: sClose,
        totalWeightKg: Math.round(sWt * 100) / 100,
        items: filteredItems,
        allItems: secItems,
      };
    });

    const gRound = Math.round(goodWeightKg * 100) / 100;
    const rRound = Math.round(repairWeightKg * 100) / 100;
    const totalKg = Math.round((gRound + rRound) * 100) / 100;
    const totalMt = Math.round((totalKg / 1000) * 1000) / 1000;

    return {
      ...sheet,
      totalOpeningQty: totalOpen,
      totalReceivedQty: totalRec,
      totalProductionQty: totalProd,
      totalIssuedQty: totalIss,
      totalClosingQty: totalClose,
      goodStockWeightKg: gRound,
      repairStockWeightKg: rRound,
      totalStockWeightKg: totalKg,
      totalStockMt: totalMt,
      sections: q ? sections.filter((s) => s.items.length > 0) : sections,
      exportSections: sections.map((s) => ({ ...s, items: s.allItems })),
    };
  }, [sheet, edits, search]);

  const dirtyCount = Object.keys(edits).length;

  const handleSaveAll = async () => {
    if (!canManageStock || dirtyCount === 0) return;
    setSaving(true);
    try {
      const rows = Object.entries(edits).map(([id, vals]) => ({
        inventoryItemId: Number(id),
        openingQty: allowOpeningEdit ? vals.openingQty : undefined,
        receivedQty: vals.receivedQty,
        productionQty: vals.productionQty,
        issuedQty: vals.issuedQty,
      }));
      const updated = await apiRequest('/api/company/godown-daily', {
        method: 'PUT',
        body: JSON.stringify({
          stockDate,
          rows,
        }),
      });
      setSheet(updated);
      setEdits({});
      showMsg('success', `Saved daily godown stock for ${formatReportDate(stockDate)}. Closing stock will auto-open on ${formatReportDate(addDays(stockDate, 1))}.`);
      if (onInventoryChanged) Promise.resolve(onInventoryChanged()).catch(() => {});
    } catch (err) {
      showMsg('error', err.message || 'Failed to save daily stock.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportChandigarhTemplate = async () => {
    if (!await showConfirmPopup('Import all 155 Chandigarh Branch items & closing stocks (as on 27/12/2026) into your Godown Stock? Existing matching items will be updated safely without duplicates.')) {
      return;
    }
    setImporting(true);
    try {
      const res = await apiRequest('/api/company/godown-daily/import-chandigarh-template', {
        method: 'POST',
      });
      showMsg('success', `${res.message} Total Stock: ${Number(res.totalStockMt).toFixed(3)} MT.`);
      if (onInventoryChanged) await onInventoryChanged();
      await loadSheet(stockDate);
    } catch (err) {
      showMsg('error', err.message || 'Failed to import Chandigarh Excel template.');
    } finally {
      setImporting(false);
    }
  };

  const handleUploadExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const parsed = await parseDailyStockExcelFile(file);
      if (!parsed.items.length) {
        showMsg('error', 'No valid stock rows found in the selected Excel file.');
        return;
      }
      const res = await apiRequest('/api/company/godown-daily/import-excel', {
        method: 'POST',
        body: JSON.stringify({
          stockDate,
          runningMaterialIn: parsed.runningMaterialIn,
          items: parsed.items,
        }),
      });
      showMsg('success', `Imported ${res.entriesSaved} rows from "${parsed.sheetName}" (${Number(res.totalStockMt).toFixed(3)} MT).`);
      if (onInventoryChanged) await onInventoryChanged();
      await loadSheet(stockDate);
    } catch (err) {
      showMsg('error', err.message || 'Failed to parse Excel workbook.');
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteItem = async (item) => {
    if (!canDeleteItems) return;
    if (!await showConfirmPopup(`Delete "${item.itemName}" from the Stock Sheet & Godown?`)) return;
    setDeleting(true);
    const removeLocally = (id) => {
      setSheet((prev) => {
        if (!prev?.sections) return prev;
        return {
          ...prev,
          sections: prev.sections
            .map((sec) => ({
              ...sec,
              items: (sec.items || []).filter((x) => x.inventoryItemId !== id),
            }))
            .filter((sec) => (sec.items || []).length > 0),
        };
      });
    };
    try {
      await apiRequest(`/api/company/inventory/${item.inventoryItemId}`, { method: 'DELETE' });
      removeLocally(item.inventoryItemId);
      showMsg('success', `Deleted "${item.itemName}" from the Stock Sheet.`);
      if (onInventoryChanged) Promise.resolve(onInventoryChanged()).catch(() => {});
      loadSheet(stockDate);
    } catch (err) {
      const msg = String(err?.message || 'Failed to delete item.');
      if (canForceDelete && /force\s*delete|linked|cannot delete/i.test(msg)) {
        const proceed = await showConfirmPopup(
          `${msg}\n\nFORCE DELETE (Owner): Permanently delete "${item.itemName}" AND all its linked challans/vendor challans/stock logs? This cannot be undone.`
        );
        if (!proceed) {
          setDeleting(false);
          return;
        }
        try {
          await apiRequest(`/api/company/inventory/${item.inventoryItemId}?force=true`, { method: 'DELETE' });
          removeLocally(item.inventoryItemId);
          showMsg('success', `Force-deleted "${item.itemName}" and its linked entries.`);
          if (onInventoryChanged) Promise.resolve(onInventoryChanged()).catch(() => {});
          loadSheet(stockDate);
        } catch (err2) {
          showMsg('error', err2.message || 'Force delete failed.');
        }
      } else {
        showMsg('error', msg);
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleClearToday = async () => {
    if (!canManageStock) return;
    if (!await showConfirmPopup(`Reset all daily entries for ${formatReportDate(stockDate)}? Items will stay in Godown and roll over cleanly from the previous day.`)) return;
    setDeleting(true);
    try {
      const updated = await apiRequest(`/api/company/godown-daily/clear?date=${encodeURIComponent(stockDate)}`, {
        method: 'DELETE',
      });
      setSheet(updated);
      setEdits({});
      showMsg('success', `Cleared daily stock entries for ${formatReportDate(stockDate)}.`);
    } catch (err) {
      showMsg('error', err.message || 'Failed to clear today\'s entries.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAllItems = async () => {
    if (!canDeleteItems) return;
    const totalCount = computed?.itemCount ?? sheet?.itemCount ?? 0;
    if (!await showConfirmPopup(`Delete ALL ${totalCount} item(s) from the Stock Sheet & Godown? Items linked to challans or currently issued will be skipped safely unless you confirm Force Delete.`)) return;
    setDeleting(true);
    try {
      const res = await apiRequest('/api/company/inventory/clear', { method: 'DELETE' });
      const skipped = Number(res?.skipped || 0);
      if (skipped > 0 && canForceDelete) {
        const proceedForce = await showConfirmPopup(
          `${res.message}\n\nFORCE DELETE ALL (Owner): Permanently delete the remaining ${skipped} linked item(s) AND all their challans, vendor challans, stock logs & production records? This cannot be undone.`
        );
        if (proceedForce) {
          const forceRes = await apiRequest('/api/company/inventory/clear?force=true', { method: 'DELETE' });
          showMsg('success', forceRes?.message || 'Deleted all stock items.');
        } else {
          showMsg('success', res?.message || 'Deleted unlinked stock items.');
        }
      } else {
        showMsg('success', res?.message || 'Deleted all stock items.');
      }
      if (onInventoryChanged) await onInventoryChanged();
      await loadSheet(stockDate);
    } catch (err) {
      showMsg('error', err.message || 'Failed to delete all stock items.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAllQtyOnly = async () => {
    if (!canDeleteQty) return;
    const totalCount = computed?.itemCount ?? sheet?.itemCount ?? 0;
    if (!await showConfirmPopup(`Reset ALL quantities to 0 for all ${totalCount} item(s)?\n\nEvery item name, category, weight, and rate will be KEPT safely (Qty Only).`)) return;
    setDeleting(true);
    try {
      const res = await apiRequest('/api/company/inventory/reset-all-qty?includeIssued=false', { method: 'DELETE' });
      showMsg('success', res?.message || 'All quantities reset to 0. Items kept intact.');
      if (onInventoryChanged) await onInventoryChanged();
      await loadSheet(stockDate);
    } catch (err) {
      showMsg('error', err.message || 'Failed to reset quantities.');
    } finally {
      setDeleting(false);
    }
  };

  const exportPayload = computed
    ? { ...computed, sections: computed.exportSections }
    : null;

  return (
    <div className="space-y-4">
      {/* Header Row */}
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
            <h1 className="text-[22px] font-bold text-[#01276B] leading-tight">
              Daily Godown Stock Sheet
            </h1>
            <p className="text-xs text-slate-500">
              {EXPORT_COMPANY_NAME} &bull; Auto-rollover: Closing Stock becomes next day&apos;s Opening Stock
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Selector with Prev / Today / Next */}
          <div className="flex items-center bg-white border border-slate-300 rounded-[4px] overflow-hidden shadow-xs">
            <button
              type="button"
              title="Previous Day"
              onClick={() => setStockDate((d) => addDays(d, -1))}
              className="px-2 py-2 hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex items-center gap-1.5 px-2 border-x border-slate-200">
              <Calendar size={14} className="text-[#01276B]" />
              <input
                type="date"
                value={stockDate}
                onChange={(e) => e.target.value && setStockDate(e.target.value)}
                className="text-xs font-bold text-[#01276B] bg-transparent py-1.5 focus:outline-none"
              />
            </div>
            <button
              type="button"
              title="Next Day"
              onClick={() => setStockDate((d) => addDays(d, 1))}
              className="px-2 py-2 hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => setStockDate(localIsoDate())}
              className="px-2.5 py-2 text-[11px] font-bold bg-slate-50 hover:bg-slate-100 text-[#01276B] border-l border-slate-200 cursor-pointer"
            >
              Today
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportPayload && exportDailyStockExcel(exportPayload, stockDate, inventory, challans)}
            disabled={!exportPayload}
            className="h-[36px] px-3.5 bg-[#15803d] hover:bg-[#166534] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet size={14} /> Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => exportPayload && exportDailyStockPdf(exportPayload, stockDate, logoUrl, inventory, challans)}
            disabled={!exportPayload}
            className="h-[36px] px-3.5 bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search item or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-[4px] w-52 focus:outline-none focus:border-[#01276B]"
            />
          </div>

          {canManageStock && (
            <>
              <button
                type="button"
                disabled={importing}
                onClick={handleImportChandigarhTemplate}
                className="h-[32px] px-3 bg-[#019FF8] hover:bg-[#0284c7] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Layers size={13} /> {importing ? 'Importing...' : 'Load Chandigarh Excel (155 Items)'}
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => fileRef.current?.click()}
                className="h-[32px] px-3 bg-white hover:bg-slate-50 text-[#01276B] border border-slate-300 font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={13} /> Upload .xlsx
              </button>
              <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={handleUploadExcel} />

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 ml-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowOpeningEdit}
                  onChange={(e) => setAllowOpeningEdit(e.target.checked)}
                  className="accent-[#01276B]"
                />
                Edit Opening Manually
              </label>
            </>
          )}

          {onGoToProduction && (
            <button
              type="button"
              onClick={onGoToProduction}
              className="h-[32px] px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Factory size={13} /> Production Entries
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadSheet(stockDate)}
            className="h-[32px] px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
          {canManageStock && (
            <button
              type="button"
              disabled={deleting || !computed || computed.itemCount === 0}
              onClick={handleClearToday}
              className="h-[32px] px-3 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 border border-rose-200 font-bold text-xs rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 size={13} /> Clear Today
            </button>
          )}
          {canDeleteQty && (
            <button
              type="button"
              disabled={deleting || !computed || computed.itemCount === 0}
              onClick={handleDeleteAllQtyOnly}
              className="h-[34px] px-3 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-900 border border-amber-300 font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
              title="Reset ALL quantities to 0 while keeping every item safe"
            >
              <Trash2 size={13} /> Delete All Qty
            </button>
          )}
          {canDeleteItems && (
            <button
              type="button"
              disabled={deleting || !computed || computed.itemCount === 0}
              onClick={handleDeleteAllItems}
              className="h-[34px] px-3.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trash2 size={14} /> {deleting ? 'Deleting...' : 'Delete All'}
            </button>
          )}
          {canManageStock && (
            <button
              type="button"
              disabled={saving || dirtyCount === 0}
              onClick={handleSaveAll}
              className="h-[34px] px-4 bg-[#2ea043] hover:bg-[#27893a] disabled:opacity-50 text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Save size={14} /> {saving ? 'Saving...' : `Save Changes${dirtyCount ? ` (${dirtyCount})` : ''}`}
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-[4px] text-xs font-semibold border ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Formula Legend Banner */}
      <div className="bg-sky-50 border border-sky-200 rounded-[4px] px-3.5 py-2 text-[11px] text-[#01276B] flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
        <span><strong>Formula 1:</strong> Closing Stock = Opening + Received + Production &minus; Issued</span>
        <span><strong>Formula 2:</strong> Total Weight (kg) = Closing &times; Weight/Pc</span>
        <span><strong>Formula 3:</strong> Total Stock (MT) = (Good Stock + Repair Materials) &divide; 1000</span>
        <span className="text-emerald-700 font-bold">Auto Rollover: Next day Opening = Today&apos;s Closing</span>
      </div>

      {/* KPI Cards */}
      {computed && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="bg-white border border-slate-200 rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-slate-500">Good Stock Weight</div>
            <div className="text-lg font-extrabold text-[#01276B] mt-0.5">
              {Number(computed.goodStockWeightKg).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg
            </div>
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-orange-800">Repair Materials</div>
            <div className="text-lg font-extrabold text-orange-900 mt-0.5">
              {Number(computed.repairStockWeightKg).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg
            </div>
          </div>
          <div className="bg-[#01276B] text-white rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-sky-200">Total Stock (MT)</div>
            <div className="text-lg font-extrabold mt-0.5">
              {Number(computed.totalStockMt).toFixed(3)} MT
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-emerald-800">Received Today</div>
            <div className="text-lg font-extrabold text-emerald-900 mt-0.5">
              +{computed.totalReceivedQty.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-amber-800">Production Today</div>
            <div className="text-lg font-extrabold text-amber-900 mt-0.5">
              +{computed.totalProductionQty.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-rose-50 border border-rose-200 rounded-[6px] p-3">
            <div className="text-[10px] font-bold uppercase text-rose-800">Issued Today</div>
            <div className="text-lg font-extrabold text-rose-900 mt-0.5">
              &minus;{computed.totalIssuedQty.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      )}

      {/* Spreadsheet Table */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[68vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#01276B] text-white uppercase text-[10px] font-bold tracking-wide">
                <th className="px-3 py-2.5 border-r border-white/15 min-w-[240px]">Items Name</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24">Opening</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24 bg-emerald-800">Received (+)</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24 bg-amber-700">Production (+)</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24 bg-rose-800">Issued (&minus;)</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24 bg-sky-800">Closing Stock</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15 w-24">Wt/Pc (kg)</th>
                <th className="px-3 py-2.5 text-right border-r border-white/15 w-32">Total Wt (kg)</th>
                <th className="px-2 py-2.5 text-center w-20">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    Loading daily godown stock sheet...
                  </td>
                </tr>
              ) : !computed || computed.sections.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 space-y-3">
                    <div>No godown stock items yet.</div>
                    {canManageStock && (
                      <button
                        type="button"
                        onClick={handleImportChandigarhTemplate}
                        className="px-4 py-2 bg-[#019FF8] hover:bg-[#0284c7] text-white text-xs font-bold rounded-[4px] cursor-pointer"
                      >
                        Load All 155 Items from Chandigarh Excel Sheet
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                <>
                  {computed.sections.map((sec) => {
                    const isCol = Boolean(collapsed[sec.category]);
                    return (
                      <React.Fragment key={sec.category}>
                        <tr
                          onClick={() => setCollapsed((p) => ({ ...p, [sec.category]: !p[sec.category] }))}
                          className={`cursor-pointer font-bold border-y border-slate-300 ${
                            sec.isRepair ? 'bg-orange-100 text-orange-950' : 'bg-sky-100 text-[#01276B]'
                          }`}
                        >
                          <td className="px-3 py-2 flex items-center gap-1.5" colSpan={5}>
                            {isCol ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                            <span>{sec.category.toUpperCase()}</span>
                            <span className="text-[10px] font-semibold opacity-75">({sec.items.length} items)</span>
                          </td>
                          <td className="px-2 py-2 text-right font-extrabold">{sec.totalClosingQty.toLocaleString('en-IN')}</td>
                          <td className="px-2 py-2 text-right text-[10px] opacity-70">Subtotal</td>
                          <td className="px-3 py-2 text-right font-extrabold">
                            {Number(sec.totalWeightKg).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-2 py-2" />
                        </tr>

                        {!isCol &&
                          sec.items.map((item) => (
                            <tr
                              key={item.inventoryItemId}
                              className={`border-b border-slate-200 hover:bg-slate-50 ${
                                item.dirty ? 'bg-amber-50/70' : ''
                              }`}
                            >
                              <td className="px-3 py-1.5 border-r border-slate-200 font-medium text-slate-900">
                                {String(item.itemName || '').toUpperCase()}
                              </td>
                              <td className="px-1.5 py-1 border-r border-slate-200 text-right">
                                {canManageStock && allowOpeningEdit ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.openingQty}
                                    onChange={(e) => updateRowField(item, 'openingQty', e.target.value)}
                                    className="w-20 text-right px-1.5 py-0.5 border border-slate-300 rounded text-xs bg-white"
                                  />
                                ) : (
                                  <span className="font-semibold text-slate-700">{item.openingQty}</span>
                                )}
                              </td>
                              <td className="px-1.5 py-1 border-r border-slate-200 text-right bg-emerald-50/40">
                                {canManageStock ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.receivedQty}
                                    onChange={(e) => updateRowField(item, 'receivedQty', e.target.value)}
                                    className="w-20 text-right px-1.5 py-0.5 border border-emerald-300 rounded text-xs font-semibold text-emerald-900 bg-white focus:outline-none focus:border-emerald-600"
                                  />
                                ) : (
                                  <span className="font-semibold text-emerald-800">{item.receivedQty}</span>
                                )}
                              </td>
                              <td className="px-1.5 py-1 border-r border-slate-200 text-right bg-amber-50/40">
                                {canManageStock ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.productionQty}
                                    onChange={(e) => updateRowField(item, 'productionQty', e.target.value)}
                                    className="w-20 text-right px-1.5 py-0.5 border border-amber-300 rounded text-xs font-semibold text-amber-900 bg-white focus:outline-none focus:border-amber-600"
                                  />
                                ) : (
                                  <span className="font-semibold text-amber-800">{item.productionQty}</span>
                                )}
                              </td>
                              <td className="px-1.5 py-1 border-r border-slate-200 text-right bg-rose-50/40">
                                {canManageStock ? (
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.issuedQty}
                                    onChange={(e) => updateRowField(item, 'issuedQty', e.target.value)}
                                    className="w-20 text-right px-1.5 py-0.5 border border-rose-300 rounded text-xs font-semibold text-rose-900 bg-white focus:outline-none focus:border-rose-600"
                                  />
                                ) : (
                                  <span className="font-semibold text-rose-800">{item.issuedQty}</span>
                                )}
                              </td>
                              <td
                                className={`px-2 py-1.5 border-r border-slate-200 text-right font-extrabold ${
                                  item.closingQty < 0 ? 'text-red-600 bg-red-50' : 'text-[#01276B] bg-sky-50/40'
                                }`}
                              >
                                {item.closingQty}
                              </td>
                              <td className="px-2 py-1.5 border-r border-slate-200 text-right text-slate-600">
                                {Number(item.unitWeightKg || 0).toFixed(2)}
                              </td>
                              <td className="px-3 py-1.5 border-r border-slate-200 text-right font-bold text-slate-900">
                                {Number(item.totalWeightKg || 0).toLocaleString('en-IN', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                              <td className="px-2 py-1 text-center whitespace-nowrap space-x-1">
                                {onEditItem && canEditItems && (
                                  <button
                                    type="button"
                                    disabled={deleting}
                                    title={`Edit ${item.itemName}`}
                                    aria-label={`Edit ${item.itemName}`}
                                    onClick={() => onEditItem(item.inventoryItemId)}
                                    className="inline-flex items-center justify-center w-7 h-7 rounded bg-blue-50 hover:bg-blue-100 text-[#01276B] border border-blue-200 cursor-pointer disabled:opacity-40"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                )}
                                {canDeleteItems && (
                                  <button
                                    type="button"
                                    disabled={deleting}
                                    title={`Delete ${item.itemName}`}
                                    aria-label={`Delete ${item.itemName}`}
                                    onClick={() => handleDeleteItem(item)}
                                    className="inline-flex items-center justify-center w-7 h-7 rounded bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer disabled:opacity-40"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })}

                  {/* Grand Total Rows */}
                  <tr className="bg-blue-100 text-[#01276B] font-extrabold border-t-2 border-[#01276B]">
                    <td colSpan={7} className="px-3 py-2">GOOD STOCK TOTAL (KG)</td>
                    <td className="px-3 py-2 text-right">
                      {Number(computed.goodStockWeightKg).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td />
                  </tr>
                  <tr className="bg-orange-100 text-orange-950 font-extrabold border-t border-orange-300">
                    <td colSpan={7} className="px-3 py-2">REPAIR MATERIALS TOTAL (KG)</td>
                    <td className="px-3 py-2 text-right">
                      {Number(computed.repairStockWeightKg).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td />
                  </tr>
                  <tr className="bg-[#01276B] text-white font-extrabold text-sm">
                    <td colSpan={7} className="px-3 py-2.5">TOTAL STOCK (MT / TONS) = (Good + Repair) &divide; 1000</td>
                    <td className="px-3 py-2.5 text-right">{Number(computed.totalStockMt).toFixed(3)} MT</td>
                    <td />
                  </tr>
                  <tr className="bg-amber-50 text-amber-950 font-bold border-t border-amber-300">
                    <td colSpan={7} className="px-3 py-2">
                      <div>TOTAL RUNNING MATERIAL (MT) = Issued to Party &minus; Received from Party</div>
                      <div className="text-[11px] font-semibold text-amber-800/90 mt-0.5">
                        Issued to Party: {Number(runningStats.issuedToPartyMt || 0).toFixed(3)} MT &minus; Received from Party: {Number(runningStats.receivedFromPartyMt || 0).toFixed(3)} MT (Excludes Vendor Purchase &amp; Issue to Vendor IV)
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="text-sm font-extrabold text-amber-950">
                        {Number(runningStats.totalRunningMt || 0).toFixed(3)} MT
                      </div>
                      {runningStats.totalRunningWtKg !== 0 && (
                        <div className="text-[11px] font-semibold text-amber-800">
                          {runningStats.totalRunningWtKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG
                        </div>
                      )}
                    </td>
                    <td />
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * PRODUCTION LOG VIEW (Workshop Manufacturing -> Auto-Adds to Godown Stock)
 * ==========================================================================*/
export function ProductionLogView({
  user,
  inventory,
  logoUrl,
  onBack,
  onInventoryChanged,
}) {
  const canManageProd = hasTaskPermission(user, 'PRODUCTION_MANAGE');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [filterDate, setFilterDate] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    inventoryItemId: '',
    productionDate: localIsoDate(),
    quantity: '',
    batchNo: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const showMsg = (type, text) => {
    setToast({ type, text });
    showTopToast(type, text);
    setTimeout(() => setToast(null), 4000);
  };

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filterDate ? `?date=${encodeURIComponent(filterDate)}` : '';
      const data = await apiRequest(`/api/company/production${qs}`);
      setRecords(data || []);
    } catch (err) {
      showMsg('error', err.message || 'Failed to load production records.');
    } finally {
      setLoading(false);
    }
  }, [filterDate]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.itemName || ''} ${r.category || ''} ${r.batchNo || ''} ${r.notes || ''} ${r.productionDate || ''} ${r.createdBy || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [records, search]);

  const selectedItem = useMemo(
    () => (inventory || []).find((i) => String(i.id) === String(form.inventoryItemId)),
    [inventory, form.inventoryItemId]
  );

  const previewWeight = selectedItem ? Math.round((Number(form.quantity) || 0) * Number(selectedItem.unitWeightKg || 0) * 100) / 100 : 0;

  const summary = useMemo(() => {
    const today = localIsoDate();
    let todayQty = 0, todayWt = 0, totalQty = 0, totalWt = 0;
    for (const r of filteredRecords) {
      totalQty += Number(r.quantity || 0);
      totalWt += Number(r.totalWeightKg || 0);
      if (r.productionDate === today) {
        todayQty += Number(r.quantity || 0);
        todayWt += Number(r.totalWeightKg || 0);
      }
    }
    return { todayQty, todayWt, totalQty, totalWt };
  }, [filteredRecords]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.inventoryItemId || Number(form.quantity) <= 0) return;
    setSubmitting(true);
    try {
      await apiRequest('/api/company/production', {
        method: 'POST',
        body: JSON.stringify({
          inventoryItemId: Number(form.inventoryItemId),
          productionDate: form.productionDate,
          quantity: Number(form.quantity),
          batchNo: form.batchNo,
          notes: form.notes,
        }),
      });
      setForm((p) => ({ ...p, quantity: '', batchNo: '', notes: '' }));
      showMsg('success', 'Production recorded! Godown stock & Daily Sheet closing balance updated automatically.');
      await loadRecords();
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to record production.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!await showConfirmPopup('Delete this production record? Its quantity will be deducted back from Godown Stock.')) return;
    try {
      await apiRequest(`/api/company/production/${id}`, { method: 'DELETE' });
      showMsg('success', 'Production record deleted and stock rolled back.');
      await loadRecords();
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to delete production record.');
    }
  };

  const handleDeleteAll = async () => {
    if (!await showConfirmPopup(`Delete ALL ${records.length} production record(s)? Their quantities will be deducted back from Godown Stock.`)) return;
    try {
      const res = await apiRequest('/api/company/production/clear', { method: 'DELETE' });
      showMsg('success', res?.message || 'Deleted all production records.');
      await loadRecords();
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to delete all production records.');
    }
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
            <h1 className="text-[22px] font-bold text-[#01276B] leading-tight">Production Entries</h1>
            <p className="text-xs text-slate-500">
              Track daily workshop production &bull; Automatically adds qty &amp; weight to Daily Godown Stock
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, category, batch..."
              className="pl-8 pr-3 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white w-52"
            />
          </div>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-300 rounded-[4px] text-xs bg-white"
          />
          {filterDate && (
            <button
              type="button"
              onClick={() => setFilterDate('')}
              className="px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 rounded-[4px] cursor-pointer"
            >
              All Dates
            </button>
          )}
          {canManageProd && records.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteAll}
              className="h-[34px] px-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} /> Delete All
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportBrandedExcel(
                `SKYWINN-Production-Report-${filterDate || localIsoDate()}.xlsx`,
                ['Date', 'Item Name', 'Category', 'Quantity (Pcs)', 'Wt/Pc (kg)', 'Total Wt (kg)', 'Batch No', 'Notes', 'Entered By'],
                filteredRecords.map((r) => [
                  r.productionDate,
                  String(r.itemName || '').toUpperCase(),
                  r.category,
                  r.quantity,
                  r.unitWeightKg,
                  r.totalWeightKg,
                  r.batchNo,
                  r.notes,
                  r.createdBy,
                ]),
                { title: 'Workshop Production Report', reportDate: filterDate || localIsoDate() }
              )
            }
            className="h-[34px] px-3 bg-[#15803d] hover:bg-[#166534] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={14} /> Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportBrandedPdf(
                'Workshop Production Report',
                ['Date', 'Item Name', 'Category', 'Qty (Pcs)', 'Wt/Pc (kg)', 'Total Wt (kg)', 'Batch', 'Notes'],
                filteredRecords.map((r) => [
                  formatReportDate(r.productionDate),
                  String(r.itemName || '').toUpperCase(),
                  r.category,
                  r.quantity,
                  Number(r.unitWeightKg || 0).toFixed(2),
                  Number(r.totalWeightKg || 0).toFixed(2),
                  r.batchNo || '—',
                  r.notes || '—',
                ]),
                { reportDate: filterDate || localIsoDate(), logoUrl, landscape: true }
              )
            }
            className="h-[34px] px-3 bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-[4px] text-xs font-semibold border ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-800">Today&apos;s Production Qty</div>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{summary.todayQty.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-800">Today&apos;s Production Weight</div>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{summary.todayWt.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3.5">
          <div className="text-[11px] font-bold uppercase text-[#01276B]">Total Produced Qty</div>
          <div className="text-2xl font-extrabold text-[#01276B] mt-1">{summary.totalQty.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="bg-[#01276B] text-white rounded-[6px] p-3.5">
          <div className="text-[11px] font-bold uppercase text-sky-200">Total Produced Weight</div>
          <div className="text-2xl font-extrabold mt-1">{(summary.totalWt / 1000).toFixed(3)} MT</div>
        </div>
      </div>

      {/* Add Production Form */}
      {canManageProd && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-[6px] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Item *</label>
            <select
              required
              value={form.inventoryItemId}
              onChange={(e) => setForm((p) => ({ ...p, inventoryItemId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            >
              <option value="">Select Godown Item...</option>
              {(inventory || []).map((i) => (
                <option key={i.id} value={i.id}>
                  {String(i.itemName || '').toUpperCase()} ({i.category} &bull; {i.unitWeightKg} kg/pc)
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Date *</label>
            <input
              type="date"
              required
              value={form.productionDate}
              onChange={(e) => setForm((p) => ({ ...p, productionDate: e.target.value }))}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-[4px] text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">
              Qty (Pcs) * {previewWeight > 0 && <span className="text-emerald-700 font-semibold">({previewWeight} kg)</span>}
            </label>
            <input
              type="number"
              required
              min="1"
              placeholder="e.g. 50"
              value={form.quantity}
              onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Batch No</label>
            <input
              type="text"
              placeholder="e.g. B-01"
              value={form.batchNo}
              onChange={(e) => setForm((p) => ({ ...p, batchNo: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[36px] bg-[#2ea043] hover:bg-[#27893a] text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus size={15} /> {submitting ? 'Saving...' : 'Add Production'}
            </button>
          </div>
          <div className="md:col-span-12">
            <input
              type="text"
              placeholder="Optional notes (e.g., welder name, raw material source, quality check)..."
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-[4px] text-xs bg-slate-50"
            />
          </div>
        </form>
      )}

      {/* Production History Table */}
      <div className="bg-white border border-slate-200 rounded-[6px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#01276B] text-white uppercase text-[10px] font-bold">
                <th className="px-3 py-2.5 border-r border-white/15">Date</th>
                <th className="px-3 py-2.5 border-r border-white/15">Item Name</th>
                <th className="px-3 py-2.5 border-r border-white/15">Category</th>
                <th className="px-3 py-2.5 text-right border-r border-white/15">Qty (Pcs)</th>
                <th className="px-3 py-2.5 text-right border-r border-white/15">Wt/Pc (kg)</th>
                <th className="px-3 py-2.5 text-right border-r border-white/15">Total Wt (kg)</th>
                <th className="px-3 py-2.5 border-r border-white/15">Batch / Notes</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center text-slate-500">Loading production records...</td></tr>
              ) : filteredRecords.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-slate-500">{records.length === 0 ? 'No production entries recorded yet.' : 'No matching production entries.'}</td></tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold whitespace-nowrap">{formatReportDate(r.productionDate)}</td>
                    <td className="px-3 py-2 font-bold text-[#01276B]">{String(r.itemName || '').toUpperCase()}</td>
                    <td className="px-3 py-2 text-slate-600">{r.category}</td>
                    <td className="px-3 py-2 text-right font-extrabold text-amber-800">+{r.quantity}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{Number(r.unitWeightKg || 0).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-bold">{Number(r.totalWeightKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="px-3 py-2 text-slate-600">
                      {r.batchNo && <span className="px-1.5 py-0.5 mr-1.5 rounded bg-slate-100 font-mono text-[10px]">{r.batchNo}</span>}
                      {r.notes}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {canManageProd && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
