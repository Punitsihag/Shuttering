import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { apiRequest, getStoredUser, saveAuthSession } from '../api/client';
import { useBranding } from '../context/BrandingContext';
import { AndroidApkDownloadLink, InstallAppButton } from '../components/InstallAppPrompt';

export default function LoginPage() {
  const navigate = useNavigate();
  const { brandName, effectiveLogoUrl, tagline } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `Login – ${displayBrand}`;
    const existing = getStoredUser();
    if (existing?.role === 'ADMIN') navigate('/admin', { replace: true });
    else if (existing?.role === 'COMPANY') navigate('/dashboard/current-account', { replace: true });
  }, [navigate, displayBrand]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveAuthSession(data);
      if (data.user.role === 'ADMIN') {
        navigate('/admin');
      } else {
        navigate('/dashboard/current-account');
      }
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] grid lg:grid-cols-12">
      {/* Left Industrial Brand Showcase */}
      <aside className="hidden lg:flex lg:col-span-5 industrial-hero text-white p-10 xl:p-12 flex-col justify-between relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 blueprint-grid" />
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#f59e0b]/15 blur-3xl" />
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3 group">
            {effectiveLogoUrl && (
              <div className="w-11 h-11 rounded-xl bg-white border border-white/20 shadow-sm flex items-center justify-center p-1.5 shrink-0">
                <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
              </div>
            )}
            {brandName && (
              <span className="text-base font-extrabold tracking-tight text-white leading-tight max-w-[260px]">
                {brandName}
              </span>
            )}
          </Link>

          <div className="mt-14">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f59e0b]/15 border border-[#f59e0b]/35 text-[#fbbf24] text-xs font-bold tracking-wide uppercase">
              <ShieldCheck size={14} /> Industrial Rental ERP
            </span>
            <h2 className="mt-4 text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight">
              Every Site, Challan &amp; Bill in Real Time.
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-md">
              {tagline || 'Purpose-built operational control for scaffolding and shuttering rental contractors.'}
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-200">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Live site-wise stock balance &amp; dispatch challans</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Automated monthly rent billing &amp; GST registers</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={16} className="text-[#f59e0b] shrink-0" />
                <span>Role-based team access &amp; full activity audit trail</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 border-t border-white/10 pt-5">
          Secure cloud workspace for {displayBrand}
        </div>
      </aside>

      {/* Right Login Form Area */}
      <main className="lg:col-span-7 flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <Link to="/" className="lg:hidden mb-6 flex items-center gap-2.5 max-w-md">
          {effectiveLogoUrl && (
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-1.5 shrink-0 shadow-sm">
              <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
            </div>
          )}
          {brandName && (
            <span className="text-lg font-extrabold text-[#0f172a] leading-tight">
              {brandName}
            </span>
          )}
        </Link>

        <div className="w-full max-w-[420px] bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6 sm:p-8 animate-fade-up">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-[#0f172a] tracking-tight">
              Login to Your Account
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Sign in with your company, staff, or admin credentials.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
            <div className="text-center py-2 rounded-lg bg-[#0f172a] text-white font-bold text-xs shadow-sm">
              Login
            </div>
            <Link
              to="/signup"
              className="text-center py-2 rounded-lg text-slate-600 hover:text-[#0f172a] font-bold text-xs transition"
            >
              Company Sign Up
            </Link>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Address *
              </label>
              <input
                type="text"
                required
                placeholder="Company email or Admin email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-[#0f172a] focus:outline-none focus:border-[#1e3a8a] focus:ring-2 focus:ring-[#1e3a8a]/15 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-[#0f172a] hover:bg-[#1e3a8a] disabled:opacity-60 text-white font-bold text-sm tracking-wide rounded-xl shadow-md transition cursor-pointer"
            >
              {loading ? 'SIGNING IN...' : 'LOGIN'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-500 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <AndroidApkDownloadLink
                label="Android (.apk)"
                iconSize={13}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm"
              />
              <InstallAppButton
                platform="ios"
                label="iPhone (iOS)"
                iconSize={13}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#01276B] hover:bg-[#021e54] text-white font-bold text-xs cursor-pointer shadow-sm"
              />
            </div>
            <p>
              New shuttering company?{' '}
              <Link to="/signup" className="text-[#1e3a8a] font-bold hover:underline">
                Create your company account
              </Link>
            </p>
            <p>
              <Link to="/" className="inline-flex items-center gap-1 text-slate-500 hover:text-[#0f172a] font-medium">
                <ArrowLeft size={13} /> Back to {displayBrand}
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
