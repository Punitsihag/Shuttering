import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, Trash2, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { showConfirmPopup } from './TopToast';

/* ============================================================================
 * DELETE ALL QTY TAB (Delete Qty Only — Keeps ALL Items Intact)
 * ==========================================================================*/
export function DeleteAllQtyTab({ user, inventory = [], onInventoryChanged }) {
  const canDeleteQty = hasTaskPermission(user, 'GODOWN_QTY_DELETE');
  const [search, setSearch] = useState('');
  const [includeIssued, setIncludeIssued] = useState(false);
  const [busyId, setBusyId] = useState(null); // item.id or 'ALL'
  const [rowInputs, setRowInputs] = useState({}); // { [id]: { field: 'AVAILABLE', qty: '' } }
  const [toast, setToast] = useState(null);

  const showMsg = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const totals = useMemo(() => {
    let available = 0;
    let issued = 0;
    let hired = 0;
    let lost = 0;
    let scrap = 0;
    let sold = 0;
    for (const i of inventory) {
      available += Number(i.availableQty || 0);
      issued += Number(i.issuedQty || 0);
      hired += Number(i.hiredQty || 0);
      lost += Number(i.lostQty || 0);
      scrap += Number(i.scrappedQty || 0);
      sold += Number(i.soldQty || 0);
    }
    return { count: inventory.length, available, issued, hired, lost, scrap, sold };
  }, [inventory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (i) =>
        (i.itemName || '').toLowerCase().includes(q) ||
        (i.category || '').toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const getRowInput = (id) => rowInputs[id] || { field: 'AVAILABLE', qty: '' };

  const setRowField = (id, patch) => {
    setRowInputs((prev) => ({
      ...prev,
      [id]: { ...getRowInput(id), ...patch },
    }));
  };

  const handleResetAllQty = async () => {
    if (!canDeleteQty) return;
    const msg = includeIssued
      ? `Reset ALL quantities (Available, Hired, Lost, Scrap, Sold, AND Issued) to 0 for all ${inventory.length} items?\n\nAll item names, categories, weights & rates will be KEPT safely.`
      : `Reset ALL Godown quantities (Available, Hired, Lost, Scrap, Sold) to 0 for all ${inventory.length} items?\n\nAll item names, categories, weights & rates will be KEPT safely. (Issued qty stays untouched.)`;
    if (!await showConfirmPopup(msg)) return;
    setBusyId('ALL');
    try {
      const res = await apiRequest(
        `/api/company/inventory/reset-all-qty?includeIssued=${includeIssued ? 'true' : 'false'}`,
        { method: 'DELETE' }
      );
      showMsg('success', res?.message || 'All quantities reset to 0. Items kept intact.');
      setRowInputs({});
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to reset quantities.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSpecificQty = async (item) => {
    if (!canDeleteQty) return;
    const { field, qty } = getRowInput(item.id);
    const numQty = Math.floor(Number(qty) || 0);
    if (numQty <= 0) {
      showMsg('error', `Enter a positive quantity to delete for "${item.itemName}".`);
      return;
    }
    if (!await showConfirmPopup(`Delete ${numQty} from ${field} qty of "${item.itemName}"? The item itself will stay in Godown.`)) {
      return;
    }
    setBusyId(item.id);
    try {
      const res = await apiRequest(`/api/company/inventory/${item.id}/delete-qty`, {
        method: 'POST',
        body: JSON.stringify({ field, quantity: numQty, resetToZero: false }),
      });
      showMsg('success', res?.message || `Updated quantity for "${item.itemName}".`);
      setRowField(item.id, { qty: '' });
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to delete quantity.');
    } finally {
      setBusyId(null);
    }
  };

  const handleZeroSingleItem = async (item) => {
    if (!canDeleteQty) return;
    if (!await showConfirmPopup(`Reset ALL quantities${includeIssued ? ' (including Issued)' : ''} to 0 for "${item.itemName}"?\n\nThe item itself will stay intact.`)) {
      return;
    }
    setBusyId(item.id);
    try {
      const res = await apiRequest(`/api/company/inventory/${item.id}/delete-qty`, {
        method: 'POST',
        body: JSON.stringify({ field: 'ALL', resetToZero: true, includeIssued }),
      });
      showMsg('success', res?.message || `Reset quantities to 0 for "${item.itemName}".`);
      setRowField(item.id, { qty: '' });
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to reset item quantity.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {!canDeleteQty && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-[6px] bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          <ShieldAlert size={16} className="shrink-0" />
          <span>Permission disabled by Owner. Ask the Owner to enable &quot;Delete / Reset Godown Quantities (Qty Only)&quot; in Users Management.</span>
        </div>
      )}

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

      {/* Top Action Card: Delete All Qty Only */}
      <div className="bg-rose-50/70 border border-rose-200 rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-extrabold text-rose-900 uppercase tracking-wide">
            Delete All Quantities Only (Items Stay Safe)
          </h2>
          <p className="text-xs text-rose-800/90">
            Resets stock quantities to <strong>0</strong> across Godown &amp; Daily Stock Sheet without deleting any item name, category, weight, or rate.
          </p>
          <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-rose-900 cursor-pointer">
            <input
              type="checkbox"
              checked={includeIssued}
              onChange={(e) => setIncludeIssued(e.target.checked)}
              disabled={!canDeleteQty}
              className="accent-rose-600"
            />
            Also reset Issued Qty (currently at sites) to 0
          </label>
        </div>

        <button
          type="button"
          disabled={!canDeleteQty || busyId !== null || inventory.length === 0}
          onClick={handleResetAllQty}
          className="h-[42px] px-5 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
        >
          <RotateCcw size={15} />
          {busyId === 'ALL' ? 'Resetting Qty...' : `Delete All Qty Only (${inventory.length} Items)`}
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-white border border-slate-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Items Kept Safe</div>
          <div className="text-lg font-extrabold text-[#01276B]">{totals.count}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Available Qty</div>
          <div className="text-lg font-extrabold text-emerald-900">{totals.available.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-blue-800">Issued Qty</div>
          <div className="text-lg font-extrabold text-blue-900">{totals.issued.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-indigo-800">Hired Qty</div>
          <div className="text-lg font-extrabold text-indigo-900">{totals.hired.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Lost + Scrap</div>
          <div className="text-lg font-extrabold text-amber-900">{(totals.lost + totals.scrap).toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-slate-100 border border-slate-300 rounded-[6px] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-600">Sold Qty</div>
          <div className="text-lg font-extrabold text-slate-900">{totals.sold.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search item or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:border-[#01276B]"
          />
        </div>
        <span className="text-xs text-slate-500 font-medium">
          Showing {filtered.length} of {inventory.length} items
        </span>
      </div>

      {/* Specific Item Qty Delete Table */}
      <div className="bg-white rounded-[6px] border border-slate-300 overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#2c4762] text-white uppercase text-[10px] font-bold tracking-wide">
                <th className="px-3 py-2.5 border-r border-white/15 min-w-[200px]">Item Name</th>
                <th className="px-2 py-2.5 border-r border-white/15">Category</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Avail</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Issued</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Hired</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Lost</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Scrap</th>
                <th className="px-2 py-2.5 text-right border-r border-white/15">Sold</th>
                <th className="px-3 py-2.5 text-left min-w-[300px]">Delete Specific Qty from Item</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No items found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const rowIn = getRowInput(item.id);
                  const isBusy = busyId === item.id || busyId === 'ALL';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 border-r border-slate-200 font-semibold text-[#01276B]">
                        {item.itemName}
                      </td>
                      <td className="px-2 py-2 border-r border-slate-200 text-slate-600">{item.category}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right font-bold text-emerald-700">{item.availableQty}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right font-semibold text-blue-700">{item.issuedQty}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right text-indigo-700">{item.hiredQty}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right text-rose-600">{item.lostQty}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right text-amber-700">{item.scrappedQty || 0}</td>
                      <td className="px-2 py-2 border-r border-slate-200 text-right text-slate-600">{item.soldQty || 0}</td>
                      <td className="px-3 py-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            disabled={!canDeleteQty || isBusy}
                            value={rowIn.field}
                            onChange={(e) => setRowField(item.id, { field: e.target.value })}
                            className="px-2 py-1 border border-slate-300 rounded text-[11px] bg-white font-semibold"
                          >
                            <option value="AVAILABLE">Available</option>
                            <option value="HIRED">Hired</option>
                            <option value="LOST">Lost</option>
                            <option value="SCRAP">Scrap</option>
                            <option value="SOLD">Sold</option>
                            <option value="ISSUED">Issued</option>
                          </select>
                          <input
                            type="number"
                            min="1"
                            placeholder="Qty"
                            disabled={!canDeleteQty || isBusy}
                            value={rowIn.qty}
                            onChange={(e) => setRowField(item.id, { qty: e.target.value })}
                            className="w-16 px-2 py-1 border border-slate-300 rounded text-[11px] text-right bg-white"
                          />
                          <button
                            type="button"
                            disabled={!canDeleteQty || isBusy}
                            onClick={() => handleDeleteSpecificQty(item)}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={11} /> Delete Qty
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteQty || isBusy}
                            onClick={() => handleZeroSingleItem(item)}
                            title="Reset this item's quantities to 0 (keep item)"
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 border border-slate-300 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw size={11} /> Zero
                          </button>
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
    </div>
  );
}

/* ============================================================================
 * ADD ITEMS MANUALLY TAB (Inline form matching Production Entries UX)
 * ==========================================================================*/
export function AddItemsManuallyTab({ user, categories = [], inventory = [], onInventoryChanged }) {
  const canManage = hasTaskPermission(user, 'INVENTORY_ADD');
  const [useNewCategory, setUseNewCategory] = useState(categories.length === 0);
  const [form, setForm] = useState({
    category: categories[0]?.name || '',
    newCategory: '',
    itemName: '',
    itemSize: '',
    availableQty: '',
    unitWeightKg: '',
    dailyRate: '',
    unitValue: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [toast, setToast] = useState(null);

  const showMsg = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const previewWeight = useMemo(() => {
    const q = Number(form.availableQty) || 0;
    const w = Number(form.unitWeightKg) || 0;
    return Math.round(q * w * 100) / 100;
  }, [form.availableQty, form.unitWeightKg]);

  const activeCategory = useNewCategory ? form.newCategory.trim() : form.category.trim();

  const categoryItems = useMemo(() => {
    if (!activeCategory) return inventory.slice(-20).reverse();
    return inventory.filter((i) => (i.category || '').toLowerCase() === activeCategory.toLowerCase());
  }, [inventory, activeCategory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    if (!activeCategory) {
      showMsg('error', 'Please select or enter a Category.');
      return;
    }
    if (!form.itemName.trim() && !form.itemSize.trim()) {
      showMsg('error', 'Please enter an Item Name or Size.');
      return;
    }
    setSaving(true);
    try {
      const created = await apiRequest('/api/company/inventory', {
        method: 'POST',
        body: JSON.stringify({
          category: activeCategory,
          itemName: form.itemName.trim(),
          itemSize: form.itemSize.trim(),
          availableQty: Math.max(0, Math.floor(Number(form.availableQty) || 0)),
          unitWeightKg: Math.max(0, Number(form.unitWeightKg) || 0),
          dailyRate: Number(form.dailyRate) || 0,
          unitValue: Number(form.unitValue) || 0,
          description: form.description.trim(),
        }),
      });
      setRecentItems((prev) => [created, ...prev]);
      showMsg('success', `Added "${created.itemName}" (${created.availableQty} pcs) to "${created.category}". Available immediately in Godown & Daily Stock Sheet!`);
      // Keep category so user can quickly add multiple items back-to-back
      setForm((p) => ({
        ...p,
        category: useNewCategory ? activeCategory : p.category,
        newCategory: '',
        itemName: '',
        itemSize: '',
        availableQty: '',
        unitWeightKg: '',
        dailyRate: '',
        unitValue: '',
        description: '',
      }));
      if (useNewCategory) setUseNewCategory(false);
      if (onInventoryChanged) await onInventoryChanged();
    } catch (err) {
      showMsg('error', err.message || 'Failed to add item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-[6px] bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          <ShieldAlert size={16} className="shrink-0" />
          <span>Permission disabled by Owner. Ask the Owner to enable &quot;Add &amp; Edit Godown Items / Categories&quot; in Users Management.</span>
        </div>
      )}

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

      {/* Inline Manual Item Form (styled like Production Entries) */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-[6px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#01276B]">Add New Godown Item Manually</h2>
            <p className="text-[11px] text-slate-500">
              Add items one-by-one like Production Entries &bull; Auto-appears in Godown Stock &amp; Daily Stock Sheet
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#01276B] cursor-pointer">
            <input
              type="checkbox"
              checked={useNewCategory}
              disabled={!canManage}
              onChange={(e) => setUseNewCategory(e.target.checked)}
              className="accent-[#01276B]"
            />
            Create new category name
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Category *</label>
            {useNewCategory ? (
              <input
                type="text"
                required
                disabled={!canManage}
                placeholder="e.g. MS Channel, Cuplock..."
                value={form.newCategory}
                onChange={(e) => setForm((p) => ({ ...p, newCategory: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
              />
            ) : (
              <select
                required
                disabled={!canManage}
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
              >
                <option value="">Select Category...</option>
                {categories.map((c) => (
                  <option key={c.id || c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Item Name *</label>
            <input
              type="text"
              disabled={!canManage}
              placeholder="e.g. Cuplock Vertical 3.0 MTR"
              value={form.itemName}
              onChange={(e) => setForm((p) => ({ ...p, itemName: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Size (optional)</label>
            <input
              type="text"
              disabled={!canManage}
              placeholder="e.g. 3.0M"
              value={form.itemSize}
              onChange={(e) => setForm((p) => ({ ...p, itemSize: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-[#01276B] mb-1">
              Opening Qty * {previewWeight > 0 && <span className="text-emerald-700 font-semibold">({previewWeight} kg)</span>}
            </label>
            <input
              type="number"
              min="0"
              disabled={!canManage}
              placeholder="e.g. 100"
              value={form.availableQty}
              onChange={(e) => setForm((p) => ({ ...p, availableQty: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Wt/Pc (kg)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              disabled={!canManage}
              placeholder="e.g. 12.5"
              value={form.unitWeightKg}
              onChange={(e) => setForm((p) => ({ ...p, unitWeightKg: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Daily Rate (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              disabled={!canManage}
              placeholder="e.g. 2.50"
              value={form.dailyRate}
              onChange={(e) => setForm((p) => ({ ...p, dailyRate: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Unit Value (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              disabled={!canManage}
              placeholder="e.g. 950"
              value={form.unitValue}
              onChange={(e) => setForm((p) => ({ ...p, unitValue: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-[#01276B] mb-1">Notes / Description</label>
            <input
              type="text"
              disabled={!canManage}
              placeholder="Optional notes (grade, brand, thickness...)"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-[4px] text-xs bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!canManage || saving}
              className="w-full h-[36px] bg-[#2ea043] hover:bg-[#27893a] disabled:opacity-40 text-white font-bold text-xs uppercase rounded-[4px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} /> {saving ? 'Adding...' : 'Add Item'}
            </button>
          </div>
        </div>
      </form>

      {/* Recently Added Session Items */}
      {recentItems.length > 0 && (
        <div className="bg-emerald-50/50 border border-emerald-200 rounded-[6px] overflow-hidden">
          <div className="px-4 py-2 bg-emerald-100/70 text-emerald-900 font-bold text-xs">
            Added Just Now ({recentItems.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-800/10 text-emerald-950 text-[10px] font-bold uppercase">
                  <th className="px-3 py-1.5">Item Name</th>
                  <th className="px-3 py-1.5">Category</th>
                  <th className="px-3 py-1.5 text-right">Opening Qty</th>
                  <th className="px-3 py-1.5 text-right">Wt/Pc (kg)</th>
                  <th className="px-3 py-1.5 text-right">Daily Rate (₹)</th>
                  <th className="px-3 py-1.5 text-right">Unit Value (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {recentItems.map((i) => (
                  <tr key={i.id}>
                    <td className="px-3 py-1.5 font-bold text-[#01276B]">{i.itemName}</td>
                    <td className="px-3 py-1.5">{i.category}</td>
                    <td className="px-3 py-1.5 text-right font-bold text-emerald-800">{i.availableQty}</td>
                    <td className="px-3 py-1.5 text-right">{Number(i.unitWeightKg || 0).toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-right">₹{Number(i.dailyRate || 0).toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-right">₹{Number(i.unitValue || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Existing items in selected category */}
      <div className="bg-white border border-slate-200 rounded-[6px] overflow-hidden">
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#223354]">
          {activeCategory ? `Existing Items in "${activeCategory}" (${categoryItems.length})` : `Recent Godown Items (${categoryItems.length})`}
        </div>
        <div className="overflow-x-auto max-h-[40vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#2c4762] text-white text-[10px] font-bold uppercase">
              <tr>
                <th className="px-3 py-2">Item Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Available</th>
                <th className="px-3 py-2 text-right">Issued</th>
                <th className="px-3 py-2 text-right">Wt/Pc (kg)</th>
                <th className="px-3 py-2 text-right">Rate (₹/day)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {categoryItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No items in this category yet. Use the form above to add items manually.
                  </td>
                </tr>
              ) : (
                categoryItems.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 font-semibold text-[#01276B]">{i.itemName}</td>
                    <td className="px-3 py-1.5 text-slate-600">{i.category}</td>
                    <td className="px-3 py-1.5 text-right font-bold text-emerald-700">{i.availableQty}</td>
                    <td className="px-3 py-1.5 text-right">{i.issuedQty}</td>
                    <td className="px-3 py-1.5 text-right">{Number(i.unitWeightKg || 0).toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-right">₹{Number(i.dailyRate || 0).toFixed(2)}</td>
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
