import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sprout, Users, Building2, ArrowRight } from 'lucide-react';
import { useAuth, homePathForRole } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import {
  BUSINESS_CATEGORIES,
  CROP_OPTIONS,
  QUALITY_GRADES,
} from '../lib/constants';
import { LanguageSwitcher, LocationFields } from '../components/UI';
import type { UserRole } from '../types';

export function LoginPage() {
  const { login, notifySuccess, notifyError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await login(email, password);
      notifySuccess(`Welcome back, ${u.fullName}!`);
      navigate(homePathForRole(u.role));
    } catch (err: any) {
      notifyError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemo = async (demoEmail: string, roleLabel: string) => {
    setSubmitting(true);
    try {
      const u = await login(demoEmail, 'demo123');
      notifySuccess(`Signed in to sample ${roleLabel} account (${u.fullName}).`);
      navigate(homePathForRole(u.role));
    } catch (err: any) {
      notifyError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f8f4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="h-11 w-11 rounded-2xl bg-green-800 text-white flex items-center justify-center shadow-sm">
              <Sprout className="h-6 w-6" />
            </div>
            <div className="text-left">
              <p className="text-lg font-extrabold text-green-950 leading-tight">
                Farm Market Connect
              </p>
              <p className="text-xs font-medium text-green-700">
                Grow Better. Compare Smarter. Sell Better.
              </p>
            </div>
          </Link>
          <LanguageSwitcher compact />
        </div>

        <div className="card-surface p-6 sm:p-7 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sign In</h1>
            <p className="text-sm text-slate-500 mt-1">
              Access your Farmer or Buyer portal.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* One-click Demo Logins */}
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 text-center">
              Quick Demo Sample Accounts
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemo('ramesh.farmer@demo.local', 'Farmer')}
                className="btn-secondary !py-2.5 text-xs sm:text-sm"
              >
                <Users className="h-4 w-4" />
                Demo Farmer
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemo('buyer@demo.local', 'Buyer')}
                className="btn-secondary !py-2.5 text-xs sm:text-sm"
              >
                <Building2 className="h-4 w-4" />
                Demo Buyer
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Sample accounts contain demonstration crops, requirements, requests, and messages.
            </p>
          </div>

          <p className="text-sm text-center text-slate-600 pt-1">
            New to Farm Market Connect?{' '}
            <Link to="/register" className="font-semibold text-green-700 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register, notifySuccess, notifyError } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const initialRole: UserRole = params.get('role') === 'buyer' ? 'buyer' : 'farmer';
  const [role, setRole] = useState<UserRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState({ state: '', district: '', city: '' });

  // Buyer fields
  const [companyName, setCompanyName] = useState('');
  const [businessCategory, setBusinessCategory] = useState(BUSINESS_CATEGORIES[2]);
  const [buyerCrops, setBuyerCrops] = useState('');

  // Optional farmer first crop
  const [addFirstCrop, setAddFirstCrop] = useState(false);
  const [cropName, setCropName] = useState(CROP_OPTIONS[0]);
  const [cropQty, setCropQty] = useState('');
  const [cropPrice, setCropPrice] = useState('');
  const [cropGrade, setCropGrade] = useState('Grade A');
  const [cropDate, setCropDate] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const r = params.get('role');
    if (r === 'farmer' || r === 'buyer') setRole(r);
  }, [params]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      notifyError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        fullName,
        phone,
        email,
        password,
        role,
        location,
        preferredLanguage: lang,
      };
      if (role === 'buyer') {
        payload.companyName = companyName || fullName;
        payload.businessCategory = businessCategory;
        payload.cropsCommonlyPurchased = buyerCrops;
      } else if (addFirstCrop && cropName && Number(cropQty) > 0 && Number(cropPrice) > 0) {
        payload.optionalCrop = {
          cropName,
          availableQtyKg: Number(cropQty),
          expectedPricePerKg: Number(cropPrice),
          qualityGrade: cropGrade,
          harvestDate: cropDate,
        };
      }

      const u = await register(payload);
      notifySuccess(`Account created! Welcome to Farm Market Connect, ${u.fullName}.`);
      navigate(homePathForRole(u.role));
    } catch (err: any) {
      notifyError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f8f4] py-8 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-green-700 text-white flex items-center justify-center">
              <Sprout className="h-6 w-6" />
            </div>
            <span className="text-lg font-extrabold text-green-900">Farm Market Connect</span>
          </Link>
        </div>

        <div className="card-surface p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.createAccount}</h1>
            <p className="text-sm text-slate-500 mt-1">
              Choose whether you are a Farmer selling crops or a Buyer purchasing crops.
            </p>
          </div>

          {/* Preferred Language Picker during Registration */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-green-900 mb-2">
              {t.preferredLanguage} (भाषा / భాష)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code, false)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                    lang === opt.code
                      ? 'bg-green-800 text-white border-green-800 shadow-xs'
                      : 'bg-white text-slate-800 border-emerald-200 hover:bg-green-50'
                  }`}
                >
                  {opt.nativeLabel}
                  <span className={`block text-[10px] font-normal ${lang === opt.code ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Role Toggle */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('farmer')}
              className={`rounded-xl border p-4 text-left transition ${
                role === 'farmer'
                  ? 'border-green-700 bg-green-50 ring-2 ring-green-700/20'
                  : 'border-slate-200 bg-white hover:border-green-300'
              }`}
            >
              <Users className="h-5 w-5 text-green-700 mb-1.5" />
              <p className="font-bold text-slate-900">Farmer</p>
              <p className="text-xs text-slate-600">Sell crops &amp; compare prices</p>
            </button>
            <button
              type="button"
              onClick={() => setRole('buyer')}
              className={`rounded-xl border p-4 text-left transition ${
                role === 'buyer'
                  ? 'border-green-700 bg-green-50 ring-2 ring-green-700/20'
                  : 'border-slate-200 bg-white hover:border-green-300'
              }`}
            >
              <Building2 className="h-5 w-5 text-green-700 mb-1.5" />
              <p className="font-bold text-slate-900">Crop Buyer</p>
              <p className="text-xs text-slate-600">Post requirements &amp; find farmers</p>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Contact Number <span className="text-rose-500">*</span>
                </label>
                <input
                  className="input-field"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 98480 12345"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  className="input-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  required
                />
              </div>
            </div>

            <div className="pt-1">
              <p className="text-sm font-semibold text-slate-800 mb-2">Your Location</p>
              <LocationFields value={location} onChange={setLocation} />
            </div>

            {/* Buyer extra optional fields */}
            {role === 'buyer' && (
              <div className="rounded-xl bg-green-50/60 border border-emerald-200 p-4 space-y-3">
                <p className="text-sm font-semibold text-green-900">
                  Company Details (Optional — can edit later)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Company Name
                    </label>
                    <input
                      className="input-field"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. ABC Foods"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Business Category
                    </label>
                    <select
                      className="input-field"
                      value={businessCategory}
                      onChange={(e) => setBusinessCategory(e.target.value)}
                    >
                      {BUSINESS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Crops Commonly Purchased (comma separated, optional)
                  </label>
                  <input
                    className="input-field"
                    value={buyerCrops}
                    onChange={(e) => setBuyerCrops(e.target.value)}
                    placeholder="e.g. Tomatoes, Onions, Chillies"
                  />
                </div>
              </div>
            )}

            {/* Farmer optional first crop */}
            {role === 'farmer' && (
              <div className="rounded-xl bg-green-50/60 border border-emerald-200 p-4 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-green-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addFirstCrop}
                    onChange={(e) => setAddFirstCrop(e.target.checked)}
                    className="h-4 w-4 accent-green-700 rounded"
                  />
                  Add a crop listing now (Optional)
                </label>

                {addFirstCrop && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Crop Name
                      </label>
                      <input
                        list="reg-crop-list"
                        className="input-field"
                        value={cropName}
                        onChange={(e) => setCropName(e.target.value)}
                      />
                      <datalist id="reg-crop-list">
                        {CROP_OPTIONS.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Available Quantity (kg)
                      </label>
                      <input
                        type="number"
                        min={1}
                        className="input-field"
                        value={cropQty}
                        onChange={(e) => setCropQty(e.target.value)}
                        placeholder="e.g. 500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Expected Price (₹/kg)
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        className="input-field"
                        value={cropPrice}
                        onChange={(e) => setCropPrice(e.target.value)}
                        placeholder="e.g. 24"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Quality / Grade
                      </label>
                      <select
                        className="input-field"
                        value={cropGrade}
                        onChange={(e) => setCropGrade(e.target.value)}
                      >
                        {QUALITY_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Harvest / Availability Date (Optional)
                      </label>
                      <input
                        type="date"
                        className="input-field"
                        value={cropDate}
                        onChange={(e) => setCropDate(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
              {submitting
                ? 'Creating Account...'
                : `Create ${role === 'farmer' ? 'Farmer' : 'Buyer'} Account`}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-sm text-center text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-green-700 hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
