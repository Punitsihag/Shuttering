import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Box,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Package,
  PlusCircle,
  Truck,
} from 'lucide-react';
import { hasTaskPermission } from '../../constants/taskPermissions';
import { compareChallanNumberDesc } from '../../utils/challanExport';
import {
  getFinancialYearOptions,
  getFyLabelForDate,
  matchesFyAndDateRange,
} from '../../utils/financialYear';

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDayLabel(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function getLast7Days() {
  const out = [];
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  }
  return out;
}

function typeMeta(type) {
  const t = String(type || '').toUpperCase();
  if (t === 'ISSUE') {
    return {
      label: 'Issue',
      textClass: 'text-amber-600',
      badge: 'Issued',
      badgeClass: 'bg-amber-100 text-amber-800',
    };
  }
  if (t === 'RECEIVE' || t === 'RECEIVE_EXCESS') {
    return {
      label: t === 'RECEIVE_EXCESS' ? 'Excess' : 'Receiving',
      textClass: 'text-emerald-600',
      badge: 'Received',
      badgeClass: 'bg-sky-100 text-sky-800',
    };
  }
  if (t === 'TRANSFER_OUT' || t === 'TRANSFER_IN') {
    return {
      label: 'Dispatch',
      textClass: 'text-blue-600',
      badge: 'Dispatched',
      badgeClass: 'bg-emerald-100 text-emerald-800',
    };
  }
  if (t === 'LOST') {
    return {
      label: 'Lost/Dmg',
      textClass: 'text-rose-600',
      badge: 'Lost',
      badgeClass: 'bg-rose-100 text-rose-800',
    };
  }
  return {
    label: t || 'Rental',
    textClass: 'text-indigo-600',
    badge: 'Active',
    badgeClass: 'bg-indigo-100 text-indigo-800',
  };
}

export default function DashboardHomeView({
  user,
  brandName,
  inventory = [],
  challans = [],
  sites = [],
  parties = [],
  invoices = [],
  onNavigate,
  onOpenModal,
}) {
  const today = useMemo(() => new Date(), []);
  const dateHeader = today.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const dayHeader = today.toLocaleDateString('en-IN', { weekday: 'long' });
  const [expandedTx, setExpandedTx] = useState(() => new Set());
  const [recentFy, setRecentFy] = useState('ALL');
  const fyOptions = useMemo(
    () => getFinancialYearOptions(challans, (c) => c?.challanDate),
    [challans]
  );

  const toggleTx = (key) => {
    setExpandedTx((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const stats = useMemo(() => {
    const inStock = inventory.reduce((s, i) => s + Number(i.availableQty || 0), 0);
    const onRent = inventory.reduce((s, i) => s + Number(i.issuedQty || 0), 0);
    const lost = inventory.reduce((s, i) => s + Number(i.lostQty || 0), 0);
    const totalQty = inStock + onRent + lost;
    const outOfStockSkus = inventory.filter((i) => Number(i.availableQty || 0) <= 0).length;
    const openSites = sites.filter((s) => s.status === 'CURRENT').length;
    const issueChallans = new Set(
      challans.filter((c) => c.type === 'ISSUE').map((c) => c.challanNumber)
    ).size;
    const pendingDue = sites.reduce((s, x) => s + Number(x.balanceDue || 0), 0);
    const pctInStock = totalQty > 0 ? Math.round((inStock / totalQty) * 100) : 0;

    return {
      inStock,
      onRent,
      lost,
      totalQty,
      outOfStockSkus,
      openSites,
      totalSites: sites.length,
      partyCount: parties.length,
      issueChallans,
      invoiceCount: invoices.length,
      pendingDue,
      pctInStock,
    };
  }, [inventory, sites, parties, challans, invoices]);

  // Real 7-day movement grouped bar chart data
  const movementSeries = useMemo(() => {
    const days = getLast7Days();
    const map = new Map(days.map((day) => [day, { day, label: formatDayLabel(day), issue: 0, receive: 0, dispatch: 0 }]));
    for (const c of challans) {
      const key = String(c.challanDate || '').slice(0, 10);
      if (!map.has(key)) continue;
      const bucket = map.get(key);
      const q = Number(c.quantity || 0);
      if (c.type === 'ISSUE') bucket.issue += q;
      else if (c.type === 'RECEIVE' || c.type === 'RECEIVE_EXCESS') bucket.receive += q;
      else if (c.type === 'TRANSFER_OUT' || c.type === 'TRANSFER_IN') bucket.dispatch += q;
    }
    const rows = Array.from(map.values());
    const maxVal = Math.max(
      10,
      ...rows.flatMap((r) => [r.issue, r.receive, r.dispatch])
    );
    return { rows, maxVal };
  }, [challans]);

  // Top 5 items by total quantity (available + issued)
  const topItems = useMemo(() => {
    return [...inventory]
      .map((item) => ({
        ...item,
        totalQty: Number(item.availableQty || 0) + Number(item.issuedQty || 0),
      }))
      .sort((a, b) => b.totalQty - a.totalQty)
      .slice(0, 5);
  }, [inventory]);

  const invMap = useMemo(() => {
    const m = new Map();
    for (const i of inventory) m.set(i.id, i);
    return m;
  }, [inventory]);

  // Latest 6 grouped challans (one entry per challan no., party name shown once with all items listed)
  const recentTx = useMemo(() => {
    const sorted = [...challans]
      .filter((c) => matchesFyAndDateRange(c?.challanDate, { fy: recentFy }))
      .sort((a, b) => {
        const da = String(b.challanDate || '');
        const db = String(a.challanDate || '');
        if (da !== db) return da.localeCompare(db);
        return compareChallanNumberDesc(a.challanNumber, b.challanNumber);
      });
    const map = new Map();
    for (const c of sorted) {
      const key = `${c.challanNumber || c.id}::${c.siteId || ''}::${c.type || ''}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          challanDate: c.challanDate,
          challanNumber: c.challanNumber,
          type: c.type,
          partyName: c.partyName || c.siteName || '—',
          siteName: c.siteName || '',
          totalQty: 0,
          totalWt: 0,
          items: [],
        });
      }
      const g = map.get(key);
      const qty = Number(c.quantity || 0);
      const wtPerPc = Number(invMap.get(c.inventoryItemId)?.unitWeightKg || 0);
      const lineWt = Math.round(qty * wtPerPc * 100) / 100;
      g.totalQty += qty;
      g.totalWt = Math.round((g.totalWt + lineWt) * 100) / 100;
      g.items.push({ id: c.id, itemName: c.itemName, qty, wtPerPc, lineWt });
    }
    return Array.from(map.values()).slice(0, 6);
  }, [challans, invMap, recentFy]);

  // Donut chart stroke math
  const donutTotal = Math.max(1, stats.inStock + stats.onRent + stats.lost + stats.outOfStockSkus);
  const radius = 50;
  const circ = 2 * Math.PI * radius;
  const segments = [
    { key: 'inStock', label: 'In Stock', value: stats.inStock, color: '#22a559' },
    { key: 'onRent', label: 'On Rent', value: stats.onRent, color: '#f5a623' },
    { key: 'lost', label: 'Lost / Repair', value: stats.lost, color: '#3b82f6' },
    { key: 'outOfStock', label: 'Out of Stock', value: stats.outOfStockSkus, color: '#94a3b8' },
  ];
  let cumulative = 0;
  const donutArcs = segments.map((seg) => {
    const frac = stats.totalQty > 0 || seg.key === 'outOfStock' ? seg.value / donutTotal : 0;
    const len = frac * circ;
    const dashOffset = -cumulative;
    cumulative += len;
    return { ...seg, len, dashOffset };
  });

  const can = (taskKey) => hasTaskPermission(user, taskKey);
  const hasAnyMovement = movementSeries.rows.some((r) => r.issue > 0 || r.receive > 0 || r.dispatch > 0);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(movementSeries.maxVal * f));

  const quickActions = [
    {
      label: 'Add Item',
      icon: PlusCircle,
      iconBg: 'bg-blue-100 text-[#1261d4]',
      show: can('INVENTORY_MANAGE'),
      onClick: () => onOpenModal('add-stock'),
    },
    {
      label: 'New Rental / Site',
      icon: Building2,
      iconBg: 'bg-sky-100 text-[#0284c7]',
      show: can('SITES_MANAGE'),
      onClick: () => onOpenModal('open-site'),
    },
    {
      label: 'Issue Material',
      icon: ArrowUpRight,
      iconBg: 'bg-amber-100 text-amber-700',
      show: can('CHALLANS_ISSUE'),
      onClick: () => onOpenModal('challan-issue'),
    },
    {
      label: 'Receive Material',
      icon: ArrowDownLeft,
      iconBg: 'bg-emerald-100 text-emerald-700',
      show: can('CHALLANS_RECEIVE'),
      onClick: () => onOpenModal('challan-receive'),
    },
    {
      label: 'Master Data',
      icon: Layers,
      iconBg: 'bg-indigo-100 text-indigo-700',
      show: true,
      onClick: () => onNavigate('master-data'),
    },
    {
      label: 'View Reports',
      icon: BarChart3,
      iconBg: 'bg-blue-100 text-[#0d2c54]',
      show: can('REPORTS_VIEW') || can('CHALLANS_VIEW'),
      onClick: () => onNavigate('delivery-challans'),
    },
  ].filter((a) => a.show);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold text-[#0d2c54] tracking-tight leading-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Welcome to {brandName || 'SKYWINN'} Rental Management System
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#0d2c54] flex items-center justify-center">
            <CalendarDays size={19} />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-[#0d2c54]">{dateHeader}</div>
            <div className="text-xs text-slate-500">{dayHeader}</div>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => can('INVENTORY_VIEW') && onNavigate('godown-stock')}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm hover:shadow-md hover:border-blue-300 transition text-left cursor-pointer flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#1261d4] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Boxes size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Total Items</div>
            <div className="text-2xl font-extrabold text-[#0d2c54] leading-tight mt-0.5">
              {can('INVENTORY_VIEW') ? stats.totalQty.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-[11px] font-semibold text-emerald-600 mt-1">
              {can('INVENTORY_VIEW') ? `${inventory.length} item categories / SKUs` : 'Restricted'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => can('INVENTORY_VIEW') && onNavigate('daily-godown-stock')}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm hover:shadow-md hover:border-emerald-300 transition text-left cursor-pointer flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#22a559] text-white flex items-center justify-center shrink-0 shadow-sm">
            <CheckCircle2 size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">In Stock</div>
            <div className="text-2xl font-extrabold text-[#0d2c54] leading-tight mt-0.5">
              {can('INVENTORY_VIEW') ? stats.inStock.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-[11px] font-semibold text-emerald-600 mt-1">
              {can('INVENTORY_VIEW') ? `${stats.pctInStock}% ready in godown` : 'Restricted'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => can('SITES_VIEW') && onNavigate('sites')}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm hover:shadow-md hover:border-amber-300 transition text-left cursor-pointer flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#f5a623] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Package size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">On Rent</div>
            <div className="text-2xl font-extrabold text-[#0d2c54] leading-tight mt-0.5">
              {can('INVENTORY_VIEW') ? stats.onRent.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-[11px] font-semibold text-amber-600 mt-1">
              {can('SITES_VIEW') ? `${stats.openSites} active rental sites` : 'Restricted'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => can('CHALLANS_VIEW') && onNavigate('delivery-challans')}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm hover:shadow-md hover:border-indigo-300 transition text-left cursor-pointer flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#6d4aff] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Truck size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Issue Challans</div>
            <div className="text-2xl font-extrabold text-[#0d2c54] leading-tight mt-0.5">
              {can('CHALLANS_VIEW') ? stats.issueChallans.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-[11px] font-semibold text-indigo-600 mt-1">
              {can('SITES_VIEW') ? `₹${stats.pendingDue.toLocaleString('en-IN')} pending due` : 'Restricted'}
            </div>
          </div>
        </button>
      </div>

      {/* Middle Row: Material Movement | Top Items | Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Material Movement (Last 7 Days) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-[15px] font-bold text-[#0d2c54]">
              Material Movement <span className="font-normal text-slate-400 text-xs">(Last 7 Days)</span>
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1261d4]" /> Issue
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#22a559]" /> Receive
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f5a623]" /> Dispatch
              </span>
            </div>
          </div>

          <div className="relative flex-1 min-h-[210px] flex items-end">
            <svg viewBox="0 0 420 200" className="w-full h-[210px] overflow-visible">
              {/* Grid lines + Y-axis labels */}
              {yTicks.map((val, idx) => {
                const y = 165 - idx * 35;
                return (
                  <g key={val + '-' + idx}>
                    <line x1="36" x2="412" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={idx === 0 ? '' : '3 3'} />
                    <text x="30" y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {movementSeries.rows.map((r, i) => {
                const groupX = 48 + i * 52;
                const h = (v) => (v > 0 ? Math.max(4, (v / movementSeries.maxVal) * 140) : 0);
                const hIssue = h(r.issue);
                const hRecv = h(r.receive);
                const hDisp = h(r.dispatch);
                return (
                  <g key={r.day}>
                    <rect x={groupX} y={165 - hIssue} width="10" height={hIssue} rx="2" fill="#1261d4">
                      <title>{`${r.label} Issue: ${r.issue}`}</title>
                    </rect>
                    <rect x={groupX + 12} y={165 - hRecv} width="10" height={hRecv} rx="2" fill="#22a559">
                      <title>{`${r.label} Receive: ${r.receive}`}</title>
                    </rect>
                    <rect x={groupX + 24} y={165 - hDisp} width="10" height={hDisp} rx="2" fill="#f5a623">
                      <title>{`${r.label} Dispatch: ${r.dispatch}`}</title>
                    </rect>
                    <text x={groupX + 17} y="185" textAnchor="middle" fontSize="9.5" fill="#475569">
                      {r.label}
                    </text>
                  </g>
                );
              })}
            </svg>
            {!hasAnyMovement && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-xs font-medium text-slate-400 bg-white/90 px-3 py-1 rounded-full border border-slate-200">
                  Issue or receive challans to populate 7-day movement
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Top Items (By Quantity) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-[#0d2c54]">
              Top Items <span className="font-normal text-slate-400 text-xs">(By Quantity)</span>
            </h2>
            {can('INVENTORY_VIEW') && (
              <button
                type="button"
                onClick={() => onNavigate('godown-stock')}
                className="text-xs font-semibold text-[#1261d4] hover:underline cursor-pointer"
              >
                View All
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase pb-2 border-b border-slate-100">
            <span>Item Name</span>
            <span>Qty</span>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {topItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No inventory items added yet.
              </div>
            ) : (
              topItems.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#0d2c54] flex items-center justify-center shrink-0">
                      {String(item.category || '').toLowerCase().includes('plate') ? (
                        <Layers size={15} />
                      ) : (
                        <Box size={15} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#0d2c54] truncate">
                        {item.itemName}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        Avail: {item.availableQty} · On Rent: {item.issuedQty}
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-extrabold text-[#0d2c54] tabular-nums shrink-0">
                    {item.totalQty.toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
          <h2 className="text-[15px] font-bold text-[#0d2c54] mb-3">Quick Actions</h2>
          <div className="space-y-2 flex-1">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={act.onClick}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200/80 hover:border-blue-200 text-[#0d2c54] text-[13px] font-semibold transition cursor-pointer"
                >
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${act.iconBg}`}>
                    <Icon size={15} />
                  </span>
                  <span className="truncate">{act.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions | Material Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Transactions */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-bold text-[#0d2c54]">Recent Transactions</h2>
              <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => setRecentFy('ALL')}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    recentFy === 'ALL' ? 'bg-[#0d2c54] text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  All
                </button>
                {fyOptions.slice(0, 3).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setRecentFy(opt)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                      recentFy === opt ? 'bg-[#1261d4] text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    FY {opt}
                  </button>
                ))}
              </div>
            </div>
            {can('CHALLANS_VIEW') && (
              <button
                type="button"
                onClick={() => onNavigate('delivery-challans')}
                className="text-xs font-bold text-[#1261d4] hover:underline cursor-pointer"
              >
                View All
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase">
                  <th className="py-2 pr-2 w-7"></th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Challan</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Party</th>
                  <th className="py-2 pr-3 text-right">Total Qty / Wt</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTx.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      No challans recorded for the selected year. Click <strong>Issue Material</strong> or <strong>Receive Material</strong> to start.
                    </td>
                  </tr>
                ) : (
                  recentTx.map((tx) => {
                    const m = typeMeta(tx.type);
                    const isOpen = expandedTx.has(tx.key);
                    return (
                      <React.Fragment key={tx.key}>
                        <tr
                          onClick={() => toggleTx(tx.key)}
                          className="hover:bg-blue-50/50 cursor-pointer transition-colors align-middle"
                        >
                          <td className="py-2.5 pr-2 text-[#0d2c54]">
                            <button
                              type="button"
                              aria-label={isOpen ? 'Collapse items' : 'Expand items'}
                              className="p-0.5 rounded hover:bg-slate-200/70 cursor-pointer"
                            >
                              {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </button>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                            <div>{formatShortDate(tx.challanDate)}</div>
                            {getFyLabelForDate(tx.challanDate) && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-[#0d2c54] text-[9px] font-bold">
                                {getFyLabelForDate(tx.challanDate)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#0d2c54] whitespace-nowrap">
                            {tx.challanNumber}
                            <div className="text-[10px] font-sans font-semibold text-slate-500">
                              {tx.items.length} {tx.items.length === 1 ? 'item' : 'items'}
                            </div>
                          </td>
                          <td className={`py-2.5 pr-3 font-bold whitespace-nowrap ${m.textClass}`}>
                            {m.label}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-[#0d2c54] max-w-[180px] truncate">
                            {tx.partyName}
                          </td>
                          <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                            <div className="font-bold tabular-nums text-[#0d2c54]">{tx.totalQty} pcs</div>
                            {tx.totalWt > 0 && (
                              <div className="text-[11px] text-slate-500 tabular-nums">{tx.totalWt.toLocaleString('en-IN')} kg</div>
                            )}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${m.badgeClass}`}>
                              {m.badge}
                            </span>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={7} className="px-4 py-2">
                              <div className="ml-5 pl-3 border-l-2 border-[#1261d4]/40 overflow-x-auto">
                                <table className="w-full text-[11px] border-collapse">
                                  <thead>
                                    <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                      <th className="py-1 pr-2 text-left w-7">#</th>
                                      <th className="py-1 pr-2 text-left">Item Name</th>
                                      <th className="py-1 px-2 text-right">Qty (PCS)</th>
                                      <th className="py-1 px-2 text-right">Wt/Pc (KG)</th>
                                      <th className="py-1 pl-2 text-right">Total Wt (KG)</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {tx.items.map((it, idx) => (
                                      <tr key={it.id}>
                                        <td className="py-1 pr-2 text-slate-400">{idx + 1}</td>
                                        <td className="py-1 pr-2 font-semibold text-[#0d2c54]">{it.itemName}</td>
                                        <td className="py-1 px-2 text-right font-bold tabular-nums">{it.qty}</td>
                                        <td className="py-1 px-2 text-right text-slate-600 tabular-nums">{it.wtPerPc > 0 ? it.wtPerPc.toFixed(2) : '—'}</td>
                                        <td className="py-1 pl-2 text-right text-slate-700 tabular-nums">{it.lineWt > 0 ? it.lineWt.toLocaleString('en-IN') : '—'}</td>
                                      </tr>
                                    ))}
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

        {/* Material Availability Donut Chart */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
          <h2 className="text-[15px] font-bold text-[#0d2c54] mb-4">Material Availability</h2>
          <div className="flex items-center justify-between gap-4 flex-1">
            <div className="relative w-[132px] h-[132px] shrink-0">
              <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
                <circle cx="64" cy="64" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="14" />
                {donutArcs.map(
                  (arc) =>
                    arc.len > 0 && (
                      <circle
                        key={arc.key}
                        cx="64"
                        cy="64"
                        r={radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth="14"
                        strokeDasharray={`${arc.len} ${circ}`}
                        strokeDashoffset={arc.dashOffset}
                        strokeLinecap="butt"
                      />
                    )
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-[#0d2c54] leading-none">
                  {stats.pctInStock}%
                </span>
                <span className="text-[11px] font-medium text-slate-500 mt-1">In Stock</span>
              </div>
            </div>

            <div className="space-y-2.5 flex-1 text-xs">
              {segments.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-600 font-medium">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="font-extrabold text-[#0d2c54] tabular-nums">
                    {seg.value.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
