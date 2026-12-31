import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Wheat,
  Inbox,
  Send,
  Clock,
  MapPin,
  ArrowRight,
  Bookmark,
  BarChart3,
  CheckCircle2,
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
  RequirementItemsPills,
  SampleBanner,
  StatCard,
} from '../../components/UI';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { BuyerRequirement, MarketPrice, UserProfile } from '../../types';

interface FarmerDashboardData {
  profile: UserProfile;
  priorityOrder?: string[];
  stats: {
    activeCropListings: number;
    incomingPurchaseRequests: number;
    outgoingSellingRequests: number;
    pendingRequests: number;
  };
  recommendedBuyers: BuyerRequirement[];
  recentRequirements: BuyerRequirement[];
  latestSamplePrices: MarketPrice[];
  savedOpportunities: BuyerRequirement[];
  searchResults: BuyerRequirement[] | null;
}

export function FarmerDashboard() {
  const navigate = useNavigate();
  const { t, cropLabel } = useLanguage();
  const [data, setData] = useState<FarmerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadDashboard = async (q = '') => {
    if (q) setSearching(true);
    else setLoading(true);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await apiRequest<FarmerDashboardData>(`/api/farmer/dashboard${qs}`);
      setData(res);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading || !data) return <LoadingState label="Loading..." />;

  const { profile, stats } = data;

  return (
    <div className="space-y-6">
      {/* Rich Dark Forest-Green Profile Summary Banner */}
      <div
        className="rounded-2xl p-5 sm:p-6 text-white shadow-lg border border-emerald-950/60"
        style={{ background: 'linear-gradient(135deg, #041d10 0%, #09371f 52%, #0f4e2c 100%)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              {t.farmerDashboardTitle}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 text-white">
              {t.welcome}, {profile.fullName}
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
            <div className="rounded-xl bg-black/25 border border-white/20 px-4 py-2.5 min-w-[155px]">
              <div className="flex items-center justify-between text-xs text-emerald-100">
                <span>{t.profileCompletion}</span>
                <span className="font-bold text-white">{profile.profileCompletion ?? 80}%</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full"
                  style={{ width: `${profile.profileCompletion ?? 80}%` }}
                />
              </div>
            </div>
            <Link
              to="/farmer/market-prices?view=map"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600/90 border border-emerald-400/40 text-white font-bold px-3.5 py-2.5 text-sm hover:bg-emerald-500 shadow-sm"
            >
              <MapPin className="h-4 w-4" />
              Mandi Map
            </Link>
            <Link
              to="/farmer/crops"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-green-950 font-bold px-4 py-2.5 text-sm hover:bg-emerald-50 shadow-sm"
            >
              <Wheat className="h-4 w-4 text-green-800" />
              {t.manageMyCrops}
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
                placeholder={t.searchFarmerPlaceholder}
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
              Results ({data.searchResults.length}) for &ldquo;{query}&rdquo;
            </p>
            {data.searchResults.length === 0 ? (
              <p className="text-sm text-slate-500">
                No matching buyer requirements found. Try another crop name or city.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.searchResults.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CropThumbnail cropName={r.cropName} items={r.items} size="sm" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{cropLabel(r.cropName)}</p>
                        <p className="text-xs text-slate-600 truncate">{r.buyer?.companyName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatKg(r.requiredQtyKg)} • {formatINR(r.offeredPricePerKg)}/kg •{' '}
                          {r.location.city}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate(`/farmer/find-buyers?q=${encodeURIComponent(r.cropName)}`)}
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
          label={t.activeCropListings}
          value={stats.activeCropListings}
          subtext={t.readyForBuyers}
          icon={<Wheat className="h-5 w-5" />}
          tone="green"
          onClick={() => navigate('/farmer/crops')}
        />
        <StatCard
          label={t.incomingPurchaseRequests}
          value={stats.incomingPurchaseRequests}
          subtext={t.fromBuyers}
          icon={<Inbox className="h-5 w-5" />}
          tone="emerald"
          onClick={() => navigate('/farmer/requests')}
        />
        <StatCard
          label={t.outgoingSellingRequests}
          value={stats.outgoingSellingRequests}
          subtext={t.sentByYou}
          icon={<Send className="h-5 w-5" />}
          tone="sky"
          onClick={() => navigate('/farmer/requests')}
        />
        <StatCard
          label={t.pendingRequests}
          value={stats.pendingRequests}
          subtext={t.needFollowUp}
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
          onClick={() => navigate('/farmer/requests')}
        />
      </div>

      <SampleBanner />

      {/* Recommended Buyers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t.recommendedBuyers}</h2>
          <Link
            to="/farmer/find-buyers"
            className="text-sm font-semibold text-green-800 hover:underline inline-flex items-center gap-1"
          >
            {t.seeAllBuyers} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {data.recommendedBuyers.length === 0 ? (
          <div className="card-surface p-6 text-sm text-slate-600 flex flex-wrap items-center justify-between gap-3">
            <span>
              Add an active crop listing so we can recommend matching buyers automatically.
            </span>
            <Link to="/farmer/crops" className="btn-primary !py-2">
              {t.addNewCrop}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.recommendedBuyers.map((r) => (
              <div key={r.id} className="card-surface p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <CropThumbnail cropName={r.cropName} items={r.items} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => r.buyer?.id && setViewProfileId(r.buyer.id)}
                            className="font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                          >
                            {r.buyer?.companyName}
                          </button>
                          <RatingBadge
                            avgRating={r.buyer?.avgRating}
                            reviewCount={r.buyer?.reviewCount}
                            compact
                          />
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {r.buyer?.businessCategory} • {formatLocation(r.location)}
                        </p>
                      </div>
                      <MatchBadge match={r.match} />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-green-50/70 p-2.5 text-xs">
                      <div>
                        <p className="text-slate-500">{t.cropRequired}</p>
                        <p className="font-bold text-slate-900 leading-tight">{cropLabel(r.cropName)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t.requiredQty}</p>
                        <p className="font-bold text-slate-900">{formatKg(r.requiredQtyKg)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t.offeredPrice}</p>
                        <p className="font-bold text-green-800">{formatINR(r.offeredPricePerKg)}/kg</p>
                      </div>
                    </div>
                  </div>
                </div>

                {r.items && r.items.length > 1 && <RequirementItemsPills items={r.items} />}

                {r.match?.reasons?.[0] && (
                  <p className="text-xs text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {r.match.reasons[0]}
                  </p>
                )}
                <Link to="/farmer/find-buyers" className="btn-secondary !py-2 text-sm mt-auto">
                  {t.viewAndSendSelling}
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Lower Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Buyer Requirements */}
        <section className="lg:col-span-7 card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {t.recentBuyerRequirements}
            </h2>
            <Link to="/farmer/find-buyers" className="text-xs font-semibold text-green-800 hover:underline">
              {t.exploreAll}
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentRequirements.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={r.cropName} items={r.items} size="sm" />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {cropLabel(r.cropName)} — {r.buyer?.companyName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatKg(r.requiredQtyKg)} • {r.location.city}, {r.location.state}
                    </p>
                    {r.items && r.items.length > 1 && (
                      <p className="text-[11px] font-medium text-green-800 truncate">
                        {r.items.map((it) => `${it.requiredQtyKg} kg ${it.cropName}`).join(' + ')}
                      </p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 font-bold text-sm text-green-800">
                  {formatINR(r.offeredPricePerKg)}/kg
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Latest Sample Market Prices */}
        <section className="lg:col-span-5 card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="h-5 w-5 text-green-800" />
              {t.latestSamplePrices}
            </h2>
            <Link to="/farmer/market-prices" className="text-xs font-semibold text-green-800 hover:underline">
              {t.compare}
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
                <span className="font-bold text-green-800 shrink-0">
                  {formatINR(p.pricePerKg)}/kg
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Saved Opportunities */}
      <section className="card-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5">
            <Bookmark className="h-5 w-5 text-green-800" />
            {t.savedOpportunities}
          </h2>
          <Link to="/farmer/saved" className="text-xs font-semibold text-green-800 hover:underline">
            {t.viewAllSaved}
          </Link>
        </div>
        {data.savedOpportunities.length === 0 ? (
          <p className="text-sm text-slate-500">
            No saved buyer opportunities yet. Bookmark requirements in Find Buyers to revisit them quickly.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.savedOpportunities.map((r) => (
              <Link
                key={r.id}
                to="/farmer/saved"
                className="rounded-xl border border-slate-200 p-3 hover:border-green-300 transition flex items-center gap-3"
              >
                <CropThumbnail cropName={r.cropName} items={r.items} size="sm" />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">{cropLabel(r.cropName)}</p>
                  <p className="text-xs text-slate-600 truncate">{r.buyer?.companyName}</p>
                  <p className="text-xs font-semibold text-green-800 mt-0.5">
                    {formatINR(r.offeredPricePerKg)}/kg • {formatKg(r.requiredQtyKg)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <UserProfileModal userId={viewProfileId} onClose={() => setViewProfileId(null)} />
    </div>
  );
}
