import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, getStoredUser, saveAuthSession } from '../api/client';
import { useBranding } from '../context/BrandingContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { brandName, effectiveLogoUrl } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2.5 max-w-md">
        {effectiveLogoUrl && (
          <div className="w-11 h-11 rounded-lg bg-[#1e3a8a] flex items-center justify-center p-1.5 shrink-0">
            <img src={effectiveLogoUrl} alt={displayBrand} className="w-full h-full object-contain" />
          </div>
        )}
        {brandName && (
          <span className="text-lg sm:text-xl font-bold text-[#1e3a8a] leading-tight">
            {brandName}
          </span>
        )}
      </Link>

      <h1 className="text-2xl sm:text-3xl font-bold text-[#1e3a8a] mb-6 text-center">
        Login to Your Account
      </h1>

      <div className="w-full max-w-[380px] bg-white rounded-lg border border-black/12 shadow-md p-6 sm:p-8">
        <div className="grid grid-cols-2 gap-2 mb-6">
          <div className="text-center py-2 rounded bg-[#314d67] text-white font-bold text-sm">
            Login
          </div>
          <Link
            to="/signup"
            className="text-center py-2 rounded bg-white text-[#223354] border border-black/20 hover:bg-slate-50 font-bold text-sm"
          >
            Company Sign Up
          </Link>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#223354] mb-1">
              Email Address *
            </label>
            <input
              type="text"
              required
              placeholder="Company email or Admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#223354] mb-1">
              Password *
            </label>
            <input
              type="password"
              required
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[50px] bg-[#314d67] hover:bg-[#263d52] disabled:opacity-60 text-white font-bold text-[15px] rounded transition cursor-pointer"
          >
            {loading ? 'SIGNING IN...' : 'LOGIN'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 text-center text-xs text-slate-500 space-y-1">
          <p>
            New shuttering company?{' '}
            <Link to="/signup" className="text-[#1e3a8a] font-bold hover:underline">
              Create your company account
            </Link>
          </p>
          <p>
            <Link to="/" className="text-slate-500 hover:underline">
              ← Back to {displayBrand}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
