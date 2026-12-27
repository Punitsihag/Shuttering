import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldAlert } from 'lucide-react';

function SecretField({ label, value, onChange, minLength }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="block text-xs font-bold text-[#0f172a] mb-1.5">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          value={value}
          onChange={onChange}
          className="w-full px-3.5 py-2.5 pr-10 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1e3a8a]"
        />
        <button
          type="button"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

export default function AdminSecurityView({
  userEmail,
  pwdForm,
  setPwdForm,
  pwdMessage,
  pwdError,
  pwdSaving,
  onSubmit,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-2.5 text-[#0f172a]">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1e3a8a] flex items-center justify-center">
            <KeyRound size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold">Change Admin Password</h2>
            <p className="text-xs text-slate-500">Account: {userEmail} (Admin)</p>
          </div>
        </div>

        {pwdMessage && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            {pwdMessage}
          </div>
        )}
        {pwdError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {pwdError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <SecretField
            label="Current Password *"
            value={pwdForm.currentPassword}
            onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
          />
          <SecretField
            label="New Password (min 8 chars) *"
            minLength={8}
            value={pwdForm.newPassword}
            onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
          />
          <SecretField
            label="Confirm New Password *"
            minLength={8}
            value={pwdForm.confirmPassword}
            onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
          />
          <button
            type="submit"
            disabled={pwdSaving}
            className="w-full bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold py-2.5 rounded-lg text-xs uppercase tracking-wide cursor-pointer disabled:opacity-60"
          >
            {pwdSaving ? 'Updating Password...' : 'Update Admin Password'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 h-fit">
        <div className="flex items-center gap-2 text-[#0f172a]">
          <ShieldAlert size={18} className="text-amber-600" />
          <h3 className="text-sm font-bold">Security Best Practices</h3>
        </div>
        <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
          <li>Use a unique password of at least 12 characters combining uppercase, lowercase, numbers, and symbols.</li>
          <li>Every company action is enforced server-side via JWT + per-task permissions configured in this console.</li>
          <li>Updating the brand logo automatically cleans up the previous Cloudinary asset so unused media does not accumulate.</li>
        </ul>
      </div>
    </div>
  );
}
