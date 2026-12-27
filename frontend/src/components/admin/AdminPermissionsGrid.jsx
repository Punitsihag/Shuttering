import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Search, Shield, XCircle } from 'lucide-react';
import { buildAllTasksMap } from '../../constants/taskPermissions';

const VIEW_ONLY_KEYS = new Set([
  'SITES_VIEW',
  'PARTIES_VIEW',
  'QUOTATIONS_VIEW',
  'CHALLANS_VIEW',
  'INVENTORY_VIEW',
  'INVOICES_VIEW',
  'PAYMENTS_VIEW',
  'REPORTS_VIEW',
  'GST_REPORTS',
]);

const OPERATIONS_DENY_KEYS = new Set(['IMPORT_DATA', 'USERS_MANAGE', 'SETTINGS_MANAGE']);

function groupTasks(tasks) {
  const groups = [];
  const map = new Map();
  for (const t of tasks) {
    if (!map.has(t.group)) {
      const items = [];
      map.set(t.group, items);
      groups.push({ group: t.group, items });
    }
    map.get(t.group).push(t);
  }
  return groups;
}

export default function AdminPermissionsGrid({
  tasks,
  permissions,
  onChangePermissions,
}) {
  const [query, setQuery] = useState('');

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.group.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [tasks, query]);

  const grouped = useMemo(() => groupTasks(filteredTasks), [filteredTasks]);
  const allowedCount = tasks.filter((t) => Boolean(permissions?.[t.key])).length;

  const applyPreset = (mode) => {
    if (mode === 'ALL') {
      onChangePermissions(buildAllTasksMap(true));
    } else if (mode === 'NONE') {
      onChangePermissions(buildAllTasksMap(false));
    } else if (mode === 'READ_ONLY') {
      const next = {};
      for (const t of tasks) next[t.key] = VIEW_ONLY_KEYS.has(t.key);
      onChangePermissions(next);
    } else if (mode === 'OPERATIONS') {
      const next = {};
      for (const t of tasks) next[t.key] = !OPERATIONS_DENY_KEYS.has(t.key);
      onChangePermissions(next);
    }
  };

  const toggleSingle = (key) => {
    onChangePermissions({
      ...permissions,
      [key]: !permissions?.[key],
    });
  };

  const setGroup = (groupItems, allow) => {
    const next = { ...permissions };
    for (const item of groupItems) {
      next[item.key] = allow;
    }
    onChangePermissions(next);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
        <div className="flex items-center gap-3">
          <div className="text-xs font-bold text-[#1e3a8a]">
            {allowedCount} of {tasks.length} tasks allowed
          </div>
          <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden hidden sm:block">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${tasks.length ? Math.round((allowedCount / tasks.length) * 100) : 0}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('ALL')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
          >
            <CheckCircle2 size={12} /> Allow All
          </button>
          <button
            type="button"
            onClick={() => applyPreset('OPERATIONS')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
          >
            <Shield size={12} /> Operations Only
          </button>
          <button
            type="button"
            onClick={() => applyPreset('READ_ONLY')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-bold cursor-pointer"
          >
            <Eye size={12} /> Read-Only
          </button>
          <button
            type="button"
            onClick={() => applyPreset('NONE')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 text-red-700 hover:bg-red-100 text-[11px] font-bold cursor-pointer"
          >
            <XCircle size={12} /> Deny All
          </button>
        </div>
      </div>

      {/* Search Tasks */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Filter tasks by name, module, or description..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1e3a8a]"
        />
      </div>

      {/* Grouped Matrix */}
      {grouped.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          No tasks match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {grouped.map((g) => {
            const groupAllowed = g.items.filter((i) => Boolean(permissions?.[i.key])).length;
            return (
              <div key={g.group} className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0f172a] uppercase tracking-wide">
                      {g.group}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      ({groupAllowed}/{g.items.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setGroup(g.items, true)}
                      className="text-emerald-700 hover:underline cursor-pointer"
                    >
                      Allow group
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setGroup(g.items, false)}
                      className="text-red-600 hover:underline cursor-pointer"
                    >
                      Deny group
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {g.items.map((t) => {
                    const allowed = Boolean(permissions?.[t.key]);
                    return (
                      <div
                        key={t.key}
                        className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#0f172a]">{t.label}</div>
                          <div className="text-[11px] text-slate-500">{t.description}</div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={allowed}
                          aria-label={`${t.label} permission`}
                          onClick={() => toggleSingle(t.key)}
                          className={`shrink-0 inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                            allowed
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              allowed ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                          {allowed ? 'ALLOWED' : 'DENIED'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
