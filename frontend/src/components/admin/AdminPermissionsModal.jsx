import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import AdminPermissionsGrid from './AdminPermissionsGrid';

export default function AdminPermissionsModal({
  company,
  tasks,
  permissions,
  onChangePermissions,
  saving,
  onSave,
  onClose,
}) {
  if (!company) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-[#0f172a] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1e3a8a] flex items-center justify-center shrink-0">
              <ShieldCheck size={17} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">
                Task Permissions — {company.companyName}
              </h3>
              <div className="text-xs text-slate-300 truncate">{company.email}</div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close permissions modal"
            onClick={onClose}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <AdminPermissionsGrid
            tasks={tasks}
            permissions={permissions}
            onChangePermissions={onChangePermissions}
          />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0f172a] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="px-5 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
}
