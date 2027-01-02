import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogOut, Menu, RefreshCw, X, XCircle } from 'lucide-react';
import { apiRequest, clearAuthSession, getStoredUser } from '../api/client';
import { useBranding } from '../context/BrandingContext';
import { buildAllTasksMap, TASK_DEFINITIONS } from '../constants/taskPermissions';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminOverviewView from '../components/admin/AdminOverviewView';
import AdminCompaniesView from '../components/admin/AdminCompaniesView';
import AdminCompanyDetailView from '../components/admin/AdminCompanyDetailView';
import AdminAuditLogsView from '../components/admin/AdminAuditLogsView';
import AdminPermissionsModal from '../components/admin/AdminPermissionsModal';
import AdminBrandingView from '../components/admin/AdminBrandingView';
import AdminSecurityView from '../components/admin/AdminSecurityView';
import { InstallAppButton } from '../components/InstallAppPrompt';

const TAB_META = {
  overview: {
    title: 'Admin Overview',
    subtitle: 'Platform metrics, active brand summary, and infrastructure health',
  },
  companies: {
    title: 'Companies & Task Access',
    subtitle: 'Manage registered shuttering companies, inspect details, and control permissions',
  },
  audit: {
    title: 'Security & Audit Monitor',
    subtitle: 'Track tenant activity, logins, failed attempts, and 403 permission blocks',
  },
  branding: {
    title: 'Brand, Logo & Default Policy',
    subtitle: 'Customize company name, Cloudinary logo, and default permissions for new signups',
  },
  security: {
    title: 'Security & Password',
    subtitle: 'Manage your Admin account credentials',
  },
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const { brandName, effectiveLogoUrl, refreshBranding, setBrandingState } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';

  const [tab, setTab] = useState('overview'); // 'overview' | 'companies' | 'audit' | 'branding' | 'security'
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [taskCatalog, setTaskCatalog] = useState(TASK_DEFINITIONS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  // Company Permission Modal State
  const [permModalCompany, setPermModalCompany] = useState(null);
  const [permDraft, setPermDraft] = useState({});
  const [permSaving, setPermSaving] = useState(false);

  // Branding & Cloudinary Logo State
  const [brandForm, setBrandForm] = useState({
    brandName: '',
    whatsappNumber: '',
    phoneDisplay: '',
    supportEmail: '',
    grievanceEmail: '',
    companyAddress: '',
    tagline: '',
    playStoreUrl: '',
    appStoreUrl: '',
  });
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandLogoPublicId, setBrandLogoPublicId] = useState('');
  const [defaultPermsDraft, setDefaultPermsDraft] = useState(() => buildAllTasksMap(true));
  const [logoFile, setLogoFile] = useState(null);
  const [brandSaving, setBrandSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);

  // Password Change State
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdMessage, setPwdMessage] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ id: Date.now(), type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const applyBrandingResponse = useCallback(
    (b) => {
      if (!b) return;
      setBrandForm({
        brandName: b.brandName ?? '',
        whatsappNumber: b.whatsappNumber ?? '',
        phoneDisplay: b.phoneDisplay ?? '',
        supportEmail: b.supportEmail ?? '',
        grievanceEmail: b.grievanceEmail ?? '',
        companyAddress: b.companyAddress ?? '',
        tagline: b.tagline ?? '',
        playStoreUrl: b.playStoreUrl ?? '',
        appStoreUrl: b.appStoreUrl ?? '',
      });
      setBrandLogoUrl(b.logoUrl || '');
      setBrandLogoPublicId(b.logoPublicId || '');
      if (b.defaultCompanyPermissions) {
        setDefaultPermsDraft(b.defaultCompanyPermissions);
      }
      setBrandingState({
        brandName: b.brandName ?? '',
        logoUrl: b.logoUrl || '',
        whatsappNumber: b.whatsappNumber ?? '',
        phoneDisplay: b.phoneDisplay ?? '',
        supportEmail: b.supportEmail ?? '',
        grievanceEmail: b.grievanceEmail ?? '',
        companyAddress: b.companyAddress ?? '',
        tagline: b.tagline ?? '',
        playStoreUrl: b.playStoreUrl ?? '',
        appStoreUrl: b.appStoreUrl ?? '',
      });
    },
    [setBrandingState]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, companiesRes, brandingRes, tasksRes, auditRes] = await Promise.all([
        apiRequest('/api/admin/stats'),
        apiRequest('/api/admin/companies'),
        apiRequest('/api/admin/branding'),
        apiRequest('/api/admin/tasks'),
        apiRequest('/api/admin/audit-logs'),
      ]);
      setStats(statsRes);
      setCompanies(companiesRes);
      applyBrandingResponse(brandingRes);
      if (Array.isArray(tasksRes) && tasksRes.length > 0) {
        setTaskCatalog(tasksRes);
      }
      setAuditLogs(Array.isArray(auditRes) ? auditRes : []);
    } catch (err) {
      setError(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [applyBrandingResponse]);

  useEffect(() => {
    document.title = `Admin Console | ${displayBrand}`;
    if (user?.role === 'ADMIN') {
      loadData();
    }
  }, [loadData, user?.role, displayBrand]);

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
      showToast('success', `${company.companyName} is now ${nextStatus}.`);
    } catch (err) {
      showToast('error', err.message || 'Failed to update status.');
    }
  };

  const handleChangePlan = async (companyId, planType) => {
    try {
      await apiRequest(`/api/admin/companies/${companyId}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({ planType }),
      });
      await loadData();
      showToast('success', `Plan updated to ${planType}.`);
    } catch (err) {
      showToast('error', err.message || 'Failed to update plan.');
    }
  };

  const handleDeleteCompany = async (company) => {
    try {
      await apiRequest(`/api/admin/companies/${company.id}`, { method: 'DELETE' });
      await loadData();
      showToast('success', `Deleted "${company.companyName}".`);
    } catch (err) {
      showToast('error', err.message || 'Failed to delete company.');
    }
  };

  const openPermissionsModal = (company) => {
    setPermModalCompany(company);
    setPermDraft(company.permissions || buildAllTasksMap(true));
  };

  const handleSaveCompanyPermissions = async () => {
    if (!permModalCompany) return;
    setPermSaving(true);
    try {
      await apiRequest(`/api/admin/companies/${permModalCompany.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: permDraft }),
      });
      const targetName = permModalCompany.companyName;
      setPermModalCompany(null);
      await loadData();
      showToast('success', `Task permissions updated for ${targetName}.`);
    } catch (err) {
      showToast('error', err.message || 'Failed to update permissions.');
    } finally {
      setPermSaving(false);
    }
  };

  const handleSaveBranding = async (overrides = {}) => {
    setBrandSaving(true);
    try {
      const payload = {
        brandName: overrides.brandName !== undefined ? overrides.brandName : brandForm.brandName,
        resetBrandName: Boolean(overrides.resetBrandName),
        whatsappNumber: brandForm.whatsappNumber,
        phoneDisplay: brandForm.phoneDisplay,
        supportEmail: brandForm.supportEmail,
        grievanceEmail: brandForm.grievanceEmail,
        companyAddress: brandForm.companyAddress,
        tagline: brandForm.tagline,
        playStoreUrl: brandForm.playStoreUrl,
        appStoreUrl: brandForm.appStoreUrl,
        defaultCompanyPermissions: defaultPermsDraft,
      };
      const updated = await apiRequest('/api/admin/branding', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBrandingResponse(updated);
      await refreshBranding();
      showToast(
        'success',
        overrides.resetBrandName
          ? 'Brand name reset to default.'
          : overrides.brandName === ''
            ? 'Brand name removed.'
            : 'Brand settings & default policy saved.'
      );
    } catch (err) {
      showToast('error', err.message || 'Failed to save branding settings.');
    } finally {
      setBrandSaving(false);
    }
  };

  const handleUploadLogo = async (e) => {
    e.preventDefault();
    if (!logoFile) {
      showToast('error', 'Please choose an image file first.');
      return;
    }
    setLogoUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', logoFile);
      const updated = await apiRequest('/api/admin/branding/logo', {
        method: 'POST',
        body: formData,
      });
      applyBrandingResponse(updated);
      await refreshBranding();
      setLogoFile(null);
      showToast('success', 'Logo uploaded to Cloudinary and updated across the site.');
    } catch (err) {
      showToast('error', err.message || 'Failed to upload logo to Cloudinary.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    setLogoUploading(true);
    try {
      const updated = await apiRequest('/api/admin/branding/logo', { method: 'DELETE' });
      applyBrandingResponse(updated);
      await refreshBranding();
      setLogoFile(null);
      showToast('success', 'Logo removed from Cloudinary and reset to default.');
    } catch (err) {
      showToast('error', err.message || 'Failed to remove logo.');
    } finally {
      setLogoUploading(false);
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
      showToast('success', 'Admin password updated.');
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

  const meta = TAB_META[tab] || TAB_META.overview;

  return (
    <div className="min-h-screen bg-[#f1f5f9] flex">
      <AdminSidebar
        activeTab={tab}
        onSelectTab={(nextTab) => {
          setTab(nextTab);
          setSelectedCompanyId(null);
        }}
        brandName={brandName}
        effectiveLogoUrl={effectiveLogoUrl}
        userEmail={user.email}
        companiesCount={companies.length}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#0f172a] leading-tight truncate">
                {meta.title}
              </h1>
              <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <InstallAppButton
              label="Install App"
              iconSize={13}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer transition whitespace-nowrap"
            />
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f172a] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer transition"
            >
              <LogOut size={13} />
              Logout
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto flex-1 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
              {error}
            </div>
          )}

          {tab === 'overview' && (
            <AdminOverviewView
              stats={stats}
              companies={companies}
              taskCatalog={taskCatalog}
              brandName={brandName}
              effectiveLogoUrl={effectiveLogoUrl}
              onNavigateTab={(t) => {
                setSelectedCompanyId(null);
                setTab(t);
              }}
              onInspectCompany={(cid) => {
                setSelectedCompanyId(cid);
                setTab('companies');
              }}
              onOpenPermissions={openPermissionsModal}
            />
          )}

          {tab === 'companies' && (
            selectedCompanyId ? (
              <AdminCompanyDetailView
                companyId={selectedCompanyId}
                taskCatalog={taskCatalog}
                onBack={() => setSelectedCompanyId(null)}
                onOpenPermissions={openPermissionsModal}
                onToggleStatus={handleToggleStatus}
                onChangePlan={handleChangePlan}
              />
            ) : (
              <AdminCompaniesView
                companies={companies}
                loading={loading}
                taskCatalog={taskCatalog}
                onInspectCompany={(cid) => setSelectedCompanyId(cid)}
                onToggleStatus={handleToggleStatus}
                onChangePlan={handleChangePlan}
                onOpenPermissions={openPermissionsModal}
                onDeleteCompany={handleDeleteCompany}
              />
            )
          )}

          {tab === 'audit' && (
            <AdminAuditLogsView logs={auditLogs} loading={loading} />
          )}

          {tab === 'branding' && (
            <AdminBrandingView
              brandForm={brandForm}
              setBrandForm={setBrandForm}
              brandLogoUrl={brandLogoUrl}
              brandLogoPublicId={brandLogoPublicId}
              defaultPermsDraft={defaultPermsDraft}
              setDefaultPermsDraft={setDefaultPermsDraft}
              taskCatalog={taskCatalog}
              logoFile={logoFile}
              setLogoFile={setLogoFile}
              brandSaving={brandSaving}
              logoUploading={logoUploading}
              onSaveBranding={handleSaveBranding}
              onUploadLogo={handleUploadLogo}
              onRemoveLogo={handleRemoveLogo}
            />
          )}

          {tab === 'security' && (
            <AdminSecurityView
              userEmail={user.email}
              pwdForm={pwdForm}
              setPwdForm={setPwdForm}
              pwdMessage={pwdMessage}
              pwdError={pwdError}
              pwdSaving={pwdSaving}
              onSubmit={handlePasswordChange}
            />
          )}
        </main>
      </div>

      {/* Company Per-Task Permissions Modal */}
      <AdminPermissionsModal
        company={permModalCompany}
        tasks={taskCatalog}
        permissions={permDraft}
        onChangePermissions={setPermDraft}
        saving={permSaving}
        onSave={handleSaveCompanyPermissions}
        onClose={() => setPermModalCompany(null)}
      />

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {toast.type === 'error' ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="ml-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
