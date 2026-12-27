import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
    <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-5 flex items-center gap-2.5 max-w-md">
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

      <h1 className="text-2xl sm:text-3xl font-bold text-[#1e3a8a] mb-2 text-center">
        Register Your Shuttering Company
      </h1>
      <p className="text-sm text-slate-600 mb-6 text-center max-w-md">
        Start managing sites, godown stock, delivery challans, and GST billing in minutes.
      </p>

      <div className="w-full max-w-xl bg-white rounded-lg border border-black/12 shadow-md p-6 sm:p-8">
        <div className="grid grid-cols-2 gap-2 mb-6">
          <Link
            to="/login"
            className="text-center py-2 rounded bg-white text-[#223354] border border-black/20 hover:bg-slate-50 font-bold text-sm"
          >
            Login
          </Link>
          <div className="text-center py-2 rounded bg-[#314d67] text-white font-bold text-sm">
            Company Sign Up
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">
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
              <label className="block text-xs font-bold text-[#223354] mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={form.password}
                onChange={updateField('password')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#223354] mb-1">Confirm Password *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={updateField('confirmPassword')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded text-sm focus:outline-none focus:border-[#314d67]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[50px] bg-[#4CAF50] hover:bg-[#45a049] disabled:opacity-60 text-white font-bold text-[15px] rounded transition cursor-pointer"
          >
            {loading ? 'CREATING ACCOUNT...' : 'CREATE COMPANY ACCOUNT'}
          </button>
        </form>
      </div>
    </div>
  );
}
