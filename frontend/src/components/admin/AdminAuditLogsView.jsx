import React from 'react';
import { Activity, ShieldAlert, ShieldCheck } from 'lucide-react';
import AdminAuditTable from './AdminAuditTable';

export default function AdminAuditLogsView({ logs, loading }) {
  const list = logs || [];
  const deniedCount = list.filter((l) => l.status === 'DENIED').length;
  const failedCount = list.filter((l) => l.status === 'FAILED').length;
  const successCount = list.filter((l) => l.status === 'SUCCESS').length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Events (Latest 200)</span>
            <Activity size={14} className="text-[#1e3a8a]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0f172a] mt-1.5">{list.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Allowed / Success</span>
            <ShieldCheck size={14} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1.5">{successCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Denied (403 Alerts)</span>
            <ShieldAlert size={14} className="text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1.5">{deniedCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Failed Auth / Errors</span>
            <ShieldAlert size={14} className="text-red-600" />
          </div>
          <div className="text-2xl font-extrabold text-red-700 mt-1.5">{failedCount}</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#0f172a]">
            Platform Security &amp; Activity Monitor
          </h2>
          <p className="text-xs text-slate-500">
            Real-time audit trail of logins, failed attempts, 403 permission blocks, Admin actions, and tenant operations
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading audit logs...</div>
        ) : (
          <AdminAuditTable
            logs={list}
            showCompanyColumn={true}
            emptyText="No platform activity logged yet."
          />
        )}
      </div>
    </div>
  );
}
