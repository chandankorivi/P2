import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ClipboardList,
  Inbox,
  Send,
  Clock,
  MapPin,
  ArrowRight,
  Bookmark,
  BarChart3,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR, formatKg, formatLocation } from '../../lib/constants';
import { useLanguage } from '../../context/LanguageContext';
import {
  AreaPriorityBadge,
  CropThumbnail,
  LanguageSwitcher,
  LoadingState,
  MatchBadge,
  SampleBanner,
  StatCard,
} from '../../components/UI';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { CropListing, MarketPrice, UserProfile } from '../../types';

interface BuyerDashboardData {
  profile: UserProfile;
  priorityOrder?: string[];
  stats: {
    activeRequirements: number;
    incomingFarmerInterests: number;
    outgoingPurchaseRequests: number;
    pendingRequests: number;
  };
  recommendedFarmers: CropListing[];
  recentCropListings: CropListing[];
  latestSamplePrices: MarketPrice[];
  savedFarmers: CropListing[];
  searchResults: CropListing[] | null;
}

export function BuyerDashboard() {
  const navigate = useNavigate();
  const { t, cropLabel } = useLanguage();
  const [data, setData] = useState<BuyerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadDashboard = async (q = '') => {
    if (q) setSearching(true);
    else setLoading(true);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await apiRequest<BuyerDashboardData>(`/api/buyer/dashboard${qs}`);
      setData(res);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading || !data) return <LoadingState label="Loading your buyer dashboard..." />;

  const { profile, stats } = data;

  return (
    <div className="space-y-6">
      {/* Rich Dark Forest-Green Company Profile Summary Banner */}
      <div
        className="rounded-2xl p-5 sm:p-6 text-white shadow-lg border border-emerald-950/60"
        style={{ background: 'linear-gradient(135deg, #051812 0%, #092f21 52%, #0f4830 100%)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" />
              {profile.businessCategory || 'Buyer Portal'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 text-white">
              {profile.companyName || profile.fullName}
            </h1>
            <p className="text-sm text-emerald-100 mt-1 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-emerald-300" />
              {formatLocation(profile.location)}
            </p>
            {data.priorityOrder && data.priorityOrder.length > 0 && (
              <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
                <span className="text-emerald-300 font-semibold">Search Priority:</span>
                {[profile.location.district || profile.location.city, ...data.priorityOrder.slice(0, 3)]
                  .filter(Boolean)
                  .map((p) => p.replace(/\b\w/g, (c) => c.toUpperCase()))
                  .join(' → ')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitcher dark compact />
            <div className="rounded-xl bg-black/25 border border-white/20 px-4 py-2.5 text-center">
              <p className="text-xs text-emerald-200">{t.activeRequirements}</p>
              <p className="text-2xl font-extrabold text-white">{stats.activeRequirements}</p>
            </div>
            <Link
              to="/buyer/market-prices?view=map"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600/90 border border-emerald-400/40 text-white font-bold px-3.5 py-2.5 text-sm hover:bg-emerald-500 shadow-sm"
            >
              <MapPin className="h-4 w-4" />
              Mandi Map
            </Link>
            <Link
              to="/buyer/requirements"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-green-950 font-bold px-4 py-2.5 text-sm hover:bg-emerald-50"
            >
              <ClipboardList className="h-4 w-4" />
              {t.postRequirement}
            </Link>
          </div>
        </div>
      </div>

      {/* Universal Search Bar with Voice Search */}
      <div className="card-surface p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadDashboard(query);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className="input-field !pl-11"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchBuyerPlaceholder}
              />
            </div>
            <VoiceSearchButton
              label="Voice"
              onTranscript={(spoken) => {
                setQuery(spoken);
                loadDashboard(spoken);
              }}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={searching} className="btn-primary flex-1 sm:flex-none">
              {searching ? t.searching : t.search}
            </button>
            {data.searchResults && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  loadDashboard('');
                }}
                className="btn-secondary"
              >
                {t.clear}
              </button>
            )}
          </div>
        </form>

        {data.searchResults && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-sm font-semibold text-slate-800 mb-3">
              Search Results ({data.searchResults.length}) for &ldquo;{query}&rdquo;
            </p>
            {data.searchResults.length === 0 ? (
              <p className="text-sm text-slate-500">
                No matching farmer crop listings found. Try another keyword.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.searchResults.slice(0, 4).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{c.cropName}</p>
                      <p className="text-xs text-slate-600">{c.farmer?.fullName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatKg(c.availableQtyKg)} • {formatINR(c.expectedPricePerKg)}/kg •{' '}
                        {c.location.city}
                      </p>
                    </div>
                    <button
                      onClick={() => navigate(`/buyer/find-farmers?q=${encodeURIComponent(c.cropName)}`)}
                      className="btn-secondary !py-1.5 !px-3 text-xs shrink-0"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Active Requirements"
          value={stats.activeRequirements}
          subtext="Open to farmers"
          icon={<ClipboardList className="h-5 w-5" />}
          tone="green"
          onClick={() => navigate('/buyer/requirements')}
        />
        <StatCard
          label="Incoming Farmer Interests"
          value={stats.incomingFarmerInterests}
          subtext="Selling requests"
          icon={<Inbox className="h-5 w-5" />}
          tone="emerald"
          onClick={() => navigate('/buyer/requests')}
        />
        <StatCard
          label="Outgoing Purchase Requests"
          value={stats.outgoingPurchaseRequests}
          subtext="Sent to farmers"
          icon={<Send className="h-5 w-5" />}
          tone="sky"
          onClick={() => navigate('/buyer/requests')}
        />
        <StatCard
          label="Pending Requests"
          value={stats.pendingRequests}
          subtext="Awaiting action"
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
          onClick={() => navigate('/buyer/requests')}
        />
      </div>

      <SampleBanner />

      {/* Recommended Farmers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">Recommended Farmers</h2>
          <Link
            to="/buyer/find-farmers"
            className="text-sm font-semibold text-green-700 hover:underline inline-flex items-center gap-1"
          >
            Browse all listings <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {data.recommendedFarmers.length === 0 ? (
          <div className="card-surface p-6 text-sm text-slate-600 flex flex-wrap items-center justify-between gap-3">
            <span>
              Publish an active purchasing requirement to receive automatic farmer recommendations.
            </span>
            <Link to="/buyer/requirements" className="btn-primary !py-2">
              Create Requirement
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.recommendedFarmers.map((c) => (
              <div key={c.id} className="card-surface p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <CropThumbnail cropName={c.cropName} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => c.farmer?.id && setViewProfileId(c.farmer.id)}
                            className="font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                          >
                            {c.farmer?.fullName}
                          </button>
                          <RatingBadge
                            avgRating={c.farmer?.avgRating}
                            reviewCount={c.farmer?.reviewCount}
                            compact
                          />
                        </div>
                        <p className="text-xs text-slate-500 truncate">{formatLocation(c.location)}</p>
                      </div>
                      <MatchBadge match={c.match} />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-green-50/60 p-2.5 text-xs">
                      <div>
                        <p className="text-slate-500">Crop</p>
                        <p className="font-bold text-slate-900">{cropLabel(c.cropName)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t.availableQty}</p>
                        <p className="font-bold text-slate-900">{formatKg(c.availableQtyKg)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t.expectedPrice}</p>
                        <p className="font-bold text-green-800">
                          {formatINR(c.expectedPricePerKg)}/kg
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                {c.match?.reasons?.[0] && (
                  <p className="text-xs text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {c.match.reasons[0]}
                  </p>
                )}
                <Link to="/buyer/find-farmers" className="btn-secondary !py-2 text-sm mt-auto">
                  View &amp; Send Purchase Request
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Table + Prices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 card-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Recent Farmer Crop Listings
            </h2>
            <Link to="/buyer/find-farmers" className="text-xs font-semibold text-green-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Crop</th>
                  <th className="px-4 py-2.5">Farmer</th>
                  <th className="px-4 py-2.5">Qty</th>
                  <th className="px-4 py-2.5">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentCropListings.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <CropThumbnail cropName={c.cropName} size="xs" />
                        <span>{cropLabel(c.cropName)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.farmer?.fullName}
                      <span className="block text-[11px] text-slate-400">{c.location.city}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatKg(c.availableQtyKg)}</td>
                    <td className="px-4 py-3 font-bold text-green-800">
                      {formatINR(c.expectedPricePerKg)}/kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="h-5 w-5 text-green-700" />
              Latest Sample Prices
            </h2>
            <Link to="/buyer/market-prices" className="text-xs font-semibold text-green-700 hover:underline">
              Compare
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.latestSamplePrices.map((p) => (
              <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CropThumbnail cropName={p.cropName} size="xs" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{cropLabel(p.cropName)}</p>
                    <p className="text-xs text-slate-500">{p.location.city}</p>
                  </div>
                </div>
                <span className="font-bold text-green-800 shrink-0">{formatINR(p.pricePerKg)}/kg</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Saved Farmers */}
      <section className="card-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5">
            <Bookmark className="h-5 w-5 text-green-700" />
            Saved Farmers
          </h2>
          <Link to="/buyer/saved" className="text-xs font-semibold text-green-700 hover:underline">
            View all saved
          </Link>
        </div>
        {data.savedFarmers.length === 0 ? (
          <p className="text-sm text-slate-500">
            No saved farmer listings yet. Bookmark listings in Find Farmers to track them here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.savedFarmers.map((c) => (
              <Link
                key={c.id}
                to="/buyer/saved"
                className="rounded-xl border border-slate-200 p-3.5 hover:border-green-300 transition"
              >
                <p className="font-bold text-sm text-slate-900">{c.farmer?.fullName}</p>
                <p className="text-xs text-slate-600">{c.cropName}</p>
                <p className="text-xs font-semibold text-green-800 mt-1">
                  {formatINR(c.expectedPricePerKg)}/kg • {formatKg(c.availableQtyKg)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <UserProfileModal userId={viewProfileId} onClose={() => setViewProfileId(null)} />
    </div>
  );
}
