import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Truck,
  Bookmark,
  BookmarkCheck,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CROP_OPTIONS, formatINR, formatKg, formatLocation, formatShortDate } from '../../lib/constants';
import {
  AreaPriorityBadge,
  CropThumbnail,
  EmptyState,
  LoadingState,
  MatchBadge,
  RequirementItemsPills,
  SampleBanner,
} from '../../components/UI';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { RequestModal } from '../../components/RequestModal';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { BuyerRequirement, CropListing } from '../../types';

export function FindBuyers() {
  const { notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [params] = useSearchParams();

  const [requirements, setRequirements] = useState<BuyerRequirement[]>([]);
  const [myActiveCrops, setMyActiveCrops] = useState<CropListing[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState(params.get('q') || '');
  const [crop, setCrop] = useState('all');
  const [location, setLocation] = useState('');
  const [minQty, setMinQty] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [sort, setSort] = useState('area');
  const [priorityOrder, setPriorityOrder] = useState<string[]>([]);

  const [selectedReq, setSelectedReq] = useState<BuyerRequirement | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadBuyers = async (overrideQ?: string) => {
    setLoading(true);
    try {
      const activeQ = overrideQ !== undefined ? overrideQ : q;
      const qs = new URLSearchParams();
      if (activeQ.trim()) qs.set('q', activeQ.trim());
      if (crop !== 'all') qs.set('crop', crop);
      if (location.trim()) qs.set('location', location.trim());
      if (minQty) qs.set('minQty', minQty);
      if (minPrice) qs.set('minPrice', minPrice);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (maxDistance) qs.set('maxDistance', maxDistance);
      if (sort) qs.set('sort', sort);

      const data = await apiRequest<{
        requirements: BuyerRequirement[];
        myActiveCrops: CropListing[];
        priorityOrder?: string[];
      }>(`/api/farmer/buyers?${qs.toString()}`);

      setRequirements(data.requirements);
      setMyActiveCrops(data.myActiveCrops);
      if (data.priorityOrder) setPriorityOrder(data.priorityOrder);
    } catch (err: any) {
      notifyError(err.message || 'Could not load buyers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBuyers();
  }, [crop, sort, maxDistance]);

  const toggleSave = async (reqId: string) => {
    try {
      const res = await apiRequest<{ saved: boolean }>('/api/saved/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'requirement', itemId: reqId }),
      });
      setRequirements((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, isSaved: res.saved } : r))
      );
      notifySuccess(res.saved ? 'Saved to your opportunities!' : 'Removed from saved.');
    } catch (err: any) {
      notifyError(err.message || 'Could not update bookmark.');
    }
  };

  const resetFilters = () => {
    setQ('');
    setCrop('all');
    setLocation('');
    setMinQty('');
    setMinPrice('');
    setMaxPrice('');
    setMaxDistance('');
    setSort('match');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.findBuyersTitle}</h1>
        <p className="text-sm text-slate-600 mt-1">{t.findBuyersSubtitle}</p>
      </div>

      <SampleBanner />

      {/* Filter Panel */}
      <div className="card-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className="input-field !pl-11"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadBuyers()}
                placeholder="Search buyer name, crop, city (e.g. Vizag, Onions)..."
              />
            </div>
            <VoiceSearchButton
              label="Voice"
              onTranscript={(spoken) => {
                setQ(spoken);
                loadBuyers(spoken);
              }}
            />
          </div>
          <button onClick={() => loadBuyers()} className="btn-primary">
            <SlidersHorizontal className="h-4 w-4" />
            {t.applyFilters}
          </button>
        </div>
        {priorityOrder.length > 0 && (
          <p className="text-xs text-green-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
            <strong>Area Priority Active:</strong> Your district first, then{' '}
            {priorityOrder
              .slice(0, 4)
              .map((p) => p.replace(/\b\w/g, (c) => c.toUpperCase()))
              .join(' → ')}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Crop</label>
            <select className="input-field !py-2 text-sm" value={crop} onChange={(e) => setCrop(e.target.value)}>
              <option value="all">All crops</option>
              {CROP_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Location</label>
            <input
              className="input-field !py-2 text-sm"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or state"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Min Qty (kg)</label>
            <input
              type="number"
              className="input-field !py-2 text-sm"
              value={minQty}
              onChange={(e) => setMinQty(e.target.value)}
              placeholder="e.g. 500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Min ₹/kg</label>
            <input
              type="number"
              className="input-field !py-2 text-sm"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Max Distance</label>
            <select
              className="input-field !py-2 text-sm"
              value={maxDistance}
              onChange={(e) => setMaxDistance(e.target.value)}
            >
              <option value="">Any distance</option>
              <option value="100">Within ~100 km</option>
              <option value="250">Within ~250 km</option>
              <option value="500">Within ~500 km</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sort By</label>
            <select className="input-field !py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="area">Nearby Area + Best Match</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="distance_asc">Nearest (Est.)</option>
              <option value="qty_desc">Quantity: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Finding suitable buyers..." />
      ) : requirements.length === 0 ? (
        <EmptyState
          icon={<Search className="h-7 w-7" />}
          title="No buyers match your filters"
          description="Try widening the distance, quantity, or crop filter to discover more requirements."
          action={
            <button onClick={resetFilters} className="btn-secondary">
              Clear All Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {requirements.map((r) => (
            <div key={r.id} className="card-surface p-5 flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={r.cropName} items={r.items} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => r.buyer?.id && setViewProfileId(r.buyer.id)}
                        className="text-lg font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                      >
                        {r.buyer?.companyName}
                      </button>
                      <RatingBadge
                        avgRating={r.buyer?.avgRating}
                        reviewCount={r.buyer?.reviewCount}
                        compact
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      {r.buyer?.businessCategory} •{' '}
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="h-3 w-3" /> {formatLocation(r.location)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleSave(r.id)}
                  className={`rounded-xl border p-2 transition shrink-0 ${
                    r.isSaved
                      ? 'bg-green-50 border-green-300 text-green-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-green-700'
                  }`}
                  title={r.isSaved ? 'Saved' : 'Save opportunity'}
                >
                  {r.isSaved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-green-50/70 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">{t.cropRequired}</p>
                  <p className="font-bold text-slate-900 leading-tight">{cropLabel(r.cropName)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.requiredQty}</p>
                  <p className="font-bold text-slate-900">{formatKg(r.requiredQtyKg)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.offeredPrice}</p>
                  <p className="font-bold text-green-800">
                    {formatINR(r.offeredPricePerKg)}/kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.quality}</p>
                  <p className="font-semibold text-slate-800">
                    {r.qualityRequirements || 'Any'}
                  </p>
                </div>
              </div>

              {r.items && r.items.length > 1 && <RequirementItemsPills items={r.items} />}

              {r.preferredCities && r.preferredCities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Preferred Cities:</span>
                  {r.preferredCities.map((city) => (
                    <span
                      key={city}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-green-900"
                    >
                      {city}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <AreaPriorityBadge priority={r.areaPriority} />
                <MatchBadge match={r.match} showReasons />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-green-700" />
                  Est. transport: ~{formatINR(r.estimatedTransportForSample)} for{' '}
                  {formatKg(r.estimatedTransportSampleQtyKg)} (~{r.distanceKm} km est.)
                </span>
                {r.deliveryDate && <span>Needed by: {formatShortDate(r.deliveryDate)}</span>}
              </div>

              {r.description && <p className="text-sm text-slate-600">{r.description}</p>}

              <div className="pt-1 mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => r.buyer?.id && setViewProfileId(r.buyer.id)}
                  className="btn-secondary !py-2.5 text-sm"
                >
                  View Profile
                </button>
                <button
                  onClick={() => setSelectedReq(r)}
                  className="btn-primary flex-1"
                >
                  <Send className="h-4 w-4" />
                  Send Selling Request
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <UserProfileModal
        userId={viewProfileId}
        onClose={() => setViewProfileId(null)}
      />

      <RequestModal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        mode="farmer_to_buyer"
        requirement={selectedReq}
        myActiveCrops={myActiveCrops}
        onSent={() => loadBuyers()}
      />
    </div>
  );
}
