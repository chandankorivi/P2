import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ArrowRight,
  BarChart3,
  Handshake,
  ShieldCheck,
  Truck,
  Sparkles,
  Users,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/constants';
import { useAuth, homePathForRole } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CropThumbnail, LanguageSwitcher } from '../components/UI';

interface PublicOverview {
  stats: {
    activeCrops: number;
    activeRequirements: number;
    sampleMarkets: number;
    cropsTracked: number;
  };
  samplePrices: {
    cropName: string;
    highestPricePerKg: number;
    marketName: string;
    city: string;
    lastUpdated: string;
  }[];
}

export function LandingPage() {
  const { user } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [overview, setOverview] = useState<PublicOverview | null>(null);

  useEffect(() => {
    apiRequest<PublicOverview>('/api/public/overview')
      .then(setOverview)
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f8f4] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-emerald-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-green-700 text-white flex items-center justify-center">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-extrabold text-green-900 leading-tight">
                Farm Market Connect
              </p>
              <p className="hidden sm:block text-[11px] font-medium text-green-700">
                Grow Better. Compare Smarter. Sell Better.
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher compact />
            {user ? (
              <Link to={homePathForRole(user.role)} className="btn-primary !py-2">
                {t.goToDashboard}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary !py-2 !px-3.5 text-sm">
                  {t.signIn}
                </Link>
                <Link to="/register" className="btn-primary !py-2 !px-3.5 text-sm hidden sm:inline-flex">
                  {t.createAccount}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-900 via-green-800 to-green-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-emerald-100 border border-white/20">
                <Sparkles className="h-3.5 w-3.5" />
                Two-Sided Agricultural Marketplace
              </span>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                Grow Better. Compare Smarter. Sell Better.
              </h1>
              <p className="text-base sm:text-lg text-emerald-50 max-w-2xl leading-relaxed">
                Connect directly with verified-workflow crop buyers, food processors,
                wholesalers, and farmers. Compare sample market prices, see smart matches,
                estimate transport costs, and negotiate fairly — all in one simple place.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  to="/register?role=farmer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-green-900 font-bold px-6 py-3.5 text-base shadow-lg hover:bg-emerald-50 transition"
                >
                  <Users className="h-5 w-5" />
                  Join as a Farmer
                </Link>
                <Link
                  to="/register?role=buyer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600/80 border border-white/30 text-white font-bold px-6 py-3.5 text-base hover:bg-emerald-600 transition"
                >
                  <Building2 className="h-5 w-5" />
                  Join as a Buyer
                </Link>
              </div>
              <p className="text-xs text-emerald-200">
                Want to explore first?{' '}
                <Link to="/login" className="underline font-semibold text-white">
                  Sign in with one-click demo accounts
                </Link>{' '}
                for Farmer or Buyer views.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-100">
                    Live Marketplace Snapshot
                  </h2>
                  <span className="rounded-full bg-amber-300/20 border border-amber-200/40 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100">
                    Sample Data
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/15 p-3.5">
                    <p className="text-2xl font-extrabold">{overview?.stats.activeCrops ?? 13}</p>
                    <p className="text-xs text-emerald-100">Active Crop Listings</p>
                  </div>
                  <div className="rounded-xl bg-white/15 p-3.5">
                    <p className="text-2xl font-extrabold">
                      {overview?.stats.activeRequirements ?? 12}
                    </p>
                    <p className="text-xs text-emerald-100">Buyer Requirements</p>
                  </div>
                  <div className="rounded-xl bg-white/15 p-3.5">
                    <p className="text-2xl font-extrabold">
                      {overview?.stats.cropsTracked ?? 7}
                    </p>
                    <p className="text-xs text-emerald-100">Major Crops Tracked</p>
                  </div>
                  <div className="rounded-xl bg-white/15 p-3.5">
                    <p className="text-2xl font-extrabold">
                      {overview?.stats.sampleMarkets ?? 20}+
                    </p>
                    <p className="text-xs text-emerald-100">Sample Mandi Entries</p>
                  </div>
                </div>
                <p className="text-[11px] text-emerald-100/80">
                  Demonstration platform using clearly labeled fictional sample records and
                  illustrative estimates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Simple for Farmers. Powerful for Buyers.
          </h2>
          <p className="mt-2 text-slate-600">
            Built like a professional two-sided network so both sides can compare, match,
            and trade directly with clarity.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: <BarChart3 className="h-6 w-6" />,
              title: 'Compare Market Prices',
              desc: 'Check sample mandi prices side-by-side by crop and location before setting your price.',
            },
            {
              icon: <Sparkles className="h-6 w-6" />,
              title: 'Rule-Based Matching',
              desc: 'See Excellent, Good, or Partial matches with clear reasons on crop, quantity, quality, price, and distance.',
            },
            {
              icon: <Truck className="h-6 w-6" />,
              title: 'Transport Estimates',
              desc: 'Compare Farmer delivers, Buyer pickup, and Shared transport with estimated proceeds.',
            },
            {
              icon: <Handshake className="h-6 w-6" />,
              title: 'Negotiate & Complete',
              desc: 'Send selling or purchase requests, submit counteroffers, chat, and auto-update remaining stock.',
            },
          ].map((f) => (
            <div key={f.title} className="card-surface p-5">
              <div className="h-11 w-11 rounded-xl bg-green-50 text-green-700 flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="font-bold text-slate-900">{f.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Two-Sided Summary */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card-surface p-6 border-t-4 border-t-green-700">
            <h3 className="text-xl font-bold text-green-900 mb-3">For Farmers</h3>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                'List multiple crops with kg quantity, ₹/kg price, grade & harvest date',
                'Support partial selling — inventory deducts automatically on completion',
                'Discover buyers looking for your exact crop and send selling requests',
                'Compare sample mandi prices and bookmark good buyer opportunities',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link to="/register?role=farmer" className="btn-primary mt-6">
              Start Selling as a Farmer
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="card-surface p-6 border-t-4 border-t-emerald-600">
            <h3 className="text-xl font-bold text-emerald-900 mb-3">For Crop Buyers</h3>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                'Publish purchasing requirements with quantity, offered price & delivery date',
                'Filter farmer crop listings by crop, location, quantity, price & distance',
                'Send purchase requests, respond to farmer offers, and negotiate clearly',
                'Track incoming interests, active requirements, and saved farmer listings',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link to="/register?role=buyer" className="btn-secondary mt-6">
              Start Buying Crops
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Sample Market Price Preview */}
      {overview && overview.samplePrices.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 w-full">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Top Market Prices by Crop
              </h2>
              <p className="text-sm text-slate-600">
                Compare prices across nearby markets before selling or buying.
              </p>
            </div>
            <Link to="/login" className="text-sm font-semibold text-green-700 hover:underline">
              Sign in to compare all markets →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {overview.samplePrices.map((p) => (
              <div key={p.cropName} className="card-surface p-3 text-center flex flex-col items-center">
                <CropThumbnail cropName={p.cropName} size="md" className="mb-2 !h-16 !w-full" />
                <p className="font-bold text-slate-900 text-xs sm:text-sm leading-tight">{cropLabel(p.cropName)}</p>
                <p className="mt-1 text-base font-extrabold text-green-800">
                  {formatINR(p.highestPricePerKg)}/kg
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5 w-full">{p.city}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-emerald-100 py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-green-900">
            <ShieldCheck className="h-4 w-4 text-green-700" />
            Farm Market Connect — Grow Better. Compare Smarter. Sell Better.
          </div>
          <p>Demonstration marketplace with clearly labeled sample records &amp; prices.</p>
        </div>
      </footer>
    </div>
  );
}
