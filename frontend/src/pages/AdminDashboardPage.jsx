import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Building2,
  KeyRound,
  LogOut,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { apiRequest, clearAuthSession, getStoredUser } from '../api/client';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [tab, setTab] = useState('companies'); // 'companies' | 'security'
  const [stats, setStats] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdMessage, setPwdMessage] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, companiesRes] = await Promise.all([
        apiRequest('/api/admin/stats'),
        apiRequest('/api/admin/companies'),
      ]);
      setStats(statsRes);
      setCompanies(companiesRes);
    } catch (err) {
      setError(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Platform Admin Console | Scaffoldingapp.Com';
    if (user?.role === 'ADMIN') {
      loadData();
    }
  }, [loadData, user?.role]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/dashboard/current-account" replace />;

  const handleToggleStatus = async (company) => {
    const nextStatus = company.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiRequest(`/api/admin/companies/${company.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleChangePlan = async (companyId, planType) => {
    try {
      await apiRequest(`/api/admin/companies/${companyId}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({ planType }),
      });
      await loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteCompany = async (company) => {
    if (!window.confirm(`Delete "${company.companyName}" and all its sites, stock, and invoices?`)) {
      return;
    }
    try {
      await apiRequest(`/api/admin/companies/${company.id}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMessage('');
    setPwdError('');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('New password and confirm password do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      const res = await apiRequest('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify(pwdForm),
      });
      setPwdMessage(res.message || 'Admin password updated successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdError(err.message || 'Failed to update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  const filteredCompanies = companies.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.companyName.toLowerCase().includes(q) ||
      c.ownerName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      {/* Admin Header */}
      <header className="bg-[#1e3a8a] text-white border-b border-white/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/images/brand-logo.svg" alt="Scaffoldingapp.Com" className="w-9 h-7" />
            <div>
              <div className="font-bold text-base leading-tight">Platform Admin Console</div>
              <div className="text-xs text-white/75">{user.email} (Single Super Admin)</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-xs sm:text-sm font-semibold text-white/90 hover:text-white px-3 py-1.5 rounded hover:bg-white/10"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded cursor-pointer"
            >
              <LogOut size={15} />
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('companies')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold cursor-pointer ${
              tab === 'companies'
                ? 'bg-[#1e3a8a] text-white'
                : 'bg-white text-[#223354] border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Building2 size={16} />
            Shuttering Companies ({companies.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold cursor-pointer ${
              tab === 'security'
                ? 'bg-[#1e3a8a] text-white'
                : 'bg-white text-[#223354] border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <KeyRound size={16} />
            Change Admin Password
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {tab === 'companies' && (
          <>
            {/* Stats */}
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
                {[
                  { label: 'Companies', value: stats.totalCompanies },
                  { label: 'Active', value: stats.activeCompanies },
                  { label: 'Suspended', value: stats.suspendedCompanies },
                  { label: 'Total Sites', value: stats.totalSites },
                  { label: 'Stock Items', value: stats.totalInventoryItems },
                  { label: 'Challans', value: stats.totalChallans },
                  { label: 'Invoices', value: stats.totalInvoices },
                ].map((s) => (
                  <div key={s.label} className="bg-white p-4 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500 font-semibold">{s.label}</div>
                    <div className="text-2xl font-bold text-[#1e3a8a] mt-1">{s.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Search */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#1e3a8a]">
                  Registered Shuttering Companies
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search company, owner, email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1e3a8a]"
                  />
                </div>
              </div>

              {loading ? (
                <div className="p-8 text-center text-slate-500 text-sm">Loading companies...</div>
              ) : filteredCompanies.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-sm">
                  No shuttering companies registered yet. New companies can sign up at /signup.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                      <tr>
                        <th className="p-3.5 border-b">Company &amp; Owner</th>
                        <th className="p-3.5 border-b">Contact</th>
                        <th className="p-3.5 border-b">GSTIN / City</th>
                        <th className="p-3.5 border-b">Usage</th>
                        <th className="p-3.5 border-b">Plan</th>
                        <th className="p-3.5 border-b">Status</th>
                        <th className="p-3.5 border-b text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCompanies.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                          <td className="p-3.5">
                            <div className="font-bold text-[#1e3a8a]">{c.companyName}</div>
                            <div className="text-xs text-slate-500">{c.ownerName}</div>
                          </td>
                          <td className="p-3.5">
                            <div>{c.email}</div>
                            <div className="text-xs text-slate-500">{c.phone}</div>
                          </td>
                          <td className="p-3.5">
                            <div className="font-mono text-xs">{c.gstin || '—'}</div>
                            <div className="text-xs text-slate-500">
                              {[c.city, c.state].filter(Boolean).join(', ') || '—'}
                            </div>
                          </td>
                          <td className="p-3.5 text-xs text-slate-600">
                            <div>Sites: {c.siteCount}</div>
                            <div>Stock: {c.inventoryCount} | Bills: {c.invoiceCount}</div>
                          </td>
                          <td className="p-3.5">
                            <select
                              value={c.planType}
                              onChange={(e) => handleChangePlan(c.id, e.target.value)}
                              className="px-2 py-1 border border-slate-300 rounded text-xs font-semibold bg-white"
                            >
                              <option value="FREE_TRIAL">FREE_TRIAL</option>
                              <option value="USAGE_BASED">USAGE_BASED</option>
                              <option value="ONE_TIME_RENEWAL">ONE_TIME_RENEWAL</option>
                            </select>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                c.status === 'ACTIVE'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(c)}
                              className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                                c.status === 'ACTIVE'
                                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                  : 'bg-green-100 text-green-800 hover:bg-green-200'
                              }`}
                            >
                              {c.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCompany(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold cursor-pointer"
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'security' && (
          <div className="max-w-md bg-white rounded-lg border border-slate-200 p-6">
            <div className="flex items-center gap-2 text-[#1e3a8a] mb-2">
              <ShieldAlert size={20} />
              <h2 className="text-lg font-bold">Change Admin Password</h2>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Account: <strong>{user.email}</strong> (Single Admin)
            </p>

            {pwdMessage && (
              <div className="mb-4 p-3 rounded bg-green-50 border border-green-200 text-green-800 text-sm">
                {pwdMessage}
              </div>
            )}
            {pwdError && (
              <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">
                {pwdError}
              </div>
            )}

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#223354] mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#1e3a8a]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#223354] mb-1">
                  New Password (min 8 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#1e3a8a]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#223354] mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#1e3a8a]"
                />
              </div>
              <button
                type="submit"
                disabled={pwdSaving}
                className="w-full bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold py-2.5 rounded text-sm cursor-pointer disabled:opacity-60"
              >
                {pwdSaving ? 'UPDATING...' : 'UPDATE ADMIN PASSWORD'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
