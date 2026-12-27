import React, { useMemo, useState } from 'react';
import { Search, ShieldAlert } from 'lucide-react';

function formatTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AdminAuditTable({
  logs,
  showCompanyColumn = false,
  emptyText = 'No activity logged yet.',
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const categories = useMemo(() => {
    const set = new Set((logs || []).map((l) => l.category).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (logs || []).filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && l.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (l.actorEmail || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.summary || '').toLowerCase().includes(q) ||
        (l.companyName || '').toLowerCase().includes(q) ||
        (l.ipAddress || '').toLowerCase().includes(q)
      );
    });
  }, [logs, query, statusFilter, categoryFilter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search actor, action, IP, summary..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1e3a8a]"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter log status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0f172a]"
          >
            <option value="ALL">All Outcomes</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="DENIED">DENIED (403)</option>
            <option value="FAILED">FAILED</option>
          </select>

          <select
            aria-label="Filter log category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0f172a]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 border border-slate-200 rounded-lg bg-slate-50/50">
          {emptyText}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-lg overflow-x-auto bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-3.5 py-2.5 border-b border-slate-200">Timestamp</th>
                {showCompanyColumn && (
                  <th className="px-3.5 py-2.5 border-b border-slate-200">Company</th>
                )}
                <th className="px-3.5 py-2.5 border-b border-slate-200">Actor</th>
                <th className="px-3.5 py-2.5 border-b border-slate-200">Action &amp; Summary</th>
                <th className="px-3.5 py-2.5 border-b border-slate-200">IP / Request</th>
                <th className="px-3.5 py-2.5 border-b border-slate-200 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr
                  key={log.id}
                  className={
                    log.status === 'DENIED' || log.status === 'FAILED'
                      ? 'bg-red-50/30 hover:bg-red-50/60'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-[11px] text-slate-500">
                    {formatTime(log.createdAt)}
                  </td>
                  {showCompanyColumn && (
                    <td className="px-3.5 py-2.5 font-semibold text-[#0f172a]">
                      {log.companyName || 'Platform'}
                    </td>
                  )}
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#0f172a]">{log.actorEmail}</div>
                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px]">
                      {log.actorRole}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 max-w-md">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-[#1e3a8a] font-mono font-bold text-[10px]">
                        {log.action}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {log.category}
                      </span>
                    </div>
                    <div className="text-slate-700 mt-0.5">{log.summary}</div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[10px] text-slate-500">
                    <div>{log.ipAddress || '—'}</div>
                    <div className="truncate max-w-[180px]">
                      {[log.httpMethod, log.requestPath].filter(Boolean).join(' ')}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.status === 'DENIED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {(log.status === 'DENIED' || log.status === 'FAILED') && (
                        <ShieldAlert size={11} />
                      )}
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
