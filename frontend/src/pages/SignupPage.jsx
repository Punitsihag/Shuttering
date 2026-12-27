import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { apiRequest, getStoredUser, saveAuthSession } from '../api/client';
import { useBranding } from '../context/BrandingContext';

export default function SignupPage() {
  const navigate = useNavigate();
  const { brandName, effectiveLogoUrl } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  const [form, setForm] = useState({
    companyName: '',
    ownerName: '',
    email: '',
    phone: '',
    gstin: '',
    city: '',
    state: '',
    address: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `Company Sign Up – ${displayBrand}`;
    const existing = getStoredUser();
    if (existing?.role === 'ADMIN') navigate('/admin', { replace: true });
    else if (existing?.role === 'COMPANY') navigate('/dashboard/current-account', { replace: true });
  }, [navigate, displayBrand]);

  const updateField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          companyName: form.companyName,
          ownerName: form.ownerName,
          email: form.email,
          phone: form.phone,
          gstin: form.gstin,
          city: form.city,
          state: form.state,
          address: form.address,
          password: form.password,
        }),
      });
      saveAuthSession(data);
      navigate('/dashboard/current-account');
    } catch (err) {
      setError(err.message || 'Signup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] grid lg:grid-cols-12">
      {/* Left Industrial Showcase */}
      <aside className="hidden lg:flex lg:col-span-4 xl:col-span-5 industrial-hero text-white p-10 xl:p-12 flex-col justify-between relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 blueprint-grid" />
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#f59e0b]/15 blur-3xl" />
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3">
            {effectiveLogoUrl && (
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center p-1.5 shrink-0 backdrop-blur">
                <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
              </div>
            )}
            {brandName && (
              <span className="text-base font-extrabold tracking-tight text-white leading-tight max-w-[260px]">
                {brandName}
              </span>
            )}
          </Link>

          <div className="mt-12">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f59e0b]/15 border border-[#f59e0b]/35 text-[#fbbf24] text-xs font-bold tracking-wide uppercase">
              <Building2 size={14} /> Company Onboarding
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
              Launch Your Digital Godown &amp; Billing Desk.
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-md">
              Create your company workspace to track shuttering stock, contractor sites, challans, and GST invoices in minutes.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-200">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Multi-site dispatch &amp; return challan registers</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Real-time godown stock &amp; shortage tracking</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Monthly rental invoices, ledgers &amp; GSTR export</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Dedicated manager &amp; staff sub-accounts</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 border-t border-white/10 pt-5">
          {displayBrand}
        </div>
      </aside>

      {/* Right Registration Form */}
      <main className="lg:col-span-8 xl:col-span-7 flex flex-col items-center justify-center px-4 py-8 sm:px-8">
        <Link to="/" className="lg:hidden mb-5 flex items-center gap-2.5 max-w-md">
          {effectiveLogoUrl && (
            <div className="w-11 h-11 rounded-xl bg-[#0f172a] border border-slate-200 flex items-center justify-center p-1.5 shrink-0 shadow-sm">
              <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
            </div>
          )}
          {brandName && (
            <span className="text-lg font-extrabold text-[#0f172a] leading-tight">
              {brandName}
            </span>
          )}
        </Link>

        <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6 sm:p-8 animate-fade-up">
          <div className="mb-5">
            <h1 className="text-2xl font-extrabold text-[#0f172a] tracking-tight">
              Register Your Shuttering Company
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Start managing sites, godown stock, delivery challans, and GST billing in minutes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
            <Link
              to="/login"
              className="text-center py-2 rounded-lg text-slate-600 hover:text-[#0f172a] font-bold text-xs transition"
            >
              Login
            </Link>
            <div className="text-center py-2 rounded-lg bg-[#0f172a] text-white font-bold text-xs shadow-sm">
              Company Sign Up
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">Company Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Apex Shuttering Co."
                value={form.companyName}
                onChange={updateField('companyName')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">Owner Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Rajesh Sharma"
                value={form.ownerName}
                onChange={updateField('ownerName')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">Business Email *</label>
              <input
                type="email"
                required
                placeholder="company@example.com"
                value={form.email}
                onChange={updateField('email')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">Phone Number *</label>
              <input
                type="text"
                required
                placeholder="+91 9876543210"
                value={form.phone}
                onChange={updateField('phone')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                placeholder="29AABCA1234C1Z5"
                value={form.gstin}
                onChange={updateField('gstin')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">City</label>
              <input
                type="text"
                placeholder="Bengaluru"
                value={form.city}
                onChange={updateField('city')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">State</label>
              <input
                type="text"
                placeholder="Karnataka"
                value={form.state}
                onChange={updateField('state')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#223354] mb-1">Office / Godown Address</label>
            <input
              type="text"
              placeholder="Street, Industrial Area, Pin Code"
              value={form.address}
              onChange={updateField('address')}
              className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password *</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={updateField('password')}
                  className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm text-[#0f172a] focus:outline-none focus:border-[#1e3a8a] focus:ring-2 focus:ring-[#1e3a8a]/15 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Confirm Password *</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={updateField('confirmPassword')}
                  className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm text-[#0f172a] focus:outline-none focus:border-[#1e3a8a] focus:ring-2 focus:ring-[#1e3a8a]/15 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-60 text-[#0f172a] font-extrabold text-sm tracking-wide rounded-xl shadow-md transition cursor-pointer"
          >
            {loading ? 'CREATING ACCOUNT...' : 'CREATE COMPANY ACCOUNT'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Already registered?{' '}
            <Link to="/login" className="text-[#1e3a8a] font-bold hover:underline">
              Sign in here
            </Link>
          </span>
          <Link to="/" className="inline-flex items-center gap-1 hover:text-[#0f172a] font-medium">
            <ArrowLeft size={13} /> Back to {displayBrand}
          </Link>
        </div>
      </div>
      </main>
    </div>
  );
}
