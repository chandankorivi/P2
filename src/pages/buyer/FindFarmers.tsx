import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Bookmark,
  BookmarkCheck,
  Send,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CROP_OPTIONS, formatINR, formatKg, formatLocation, formatShortDate } from '../../lib/constants';
import { AreaPriorityBadge, CropThumbnail, EmptyState, LoadingState, MatchBadge, SampleBanner } from '../../components/UI';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { RequestModal } from '../../components/RequestModal';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { BuyerRequirement, CropListing } from '../../types';

export function FindFarmers() {
  const { notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [params] = useSearchParams();

  const [listings, setListings] = useState<CropListing[]>([]);
  const [myActiveRequirements, setMyActiveRequirements] = useState<BuyerRequirement[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState(params.get('q') || '');
  const [crop, setCrop] = useState('all');
  const [location, setLocation] = useState('');
  const [minQty, setMinQty] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [sort, setSort] = useState('area');
  const [priorityOrder, setPriorityOrder] = useState<string[]>([]);

  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadListings = async (overrideQ?: string) => {
    setLoading(true);
    try {
      const activeQ = overrideQ !== undefined ? overrideQ : q;
      const qs = new URLSearchParams();
      if (activeQ.trim()) qs.set('q', activeQ.trim());
      if (crop !== 'all') qs.set('crop', crop);
      if (location.trim()) qs.set('location', location.trim());
      if (minQty) qs.set('minQty', minQty);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (maxDistance) qs.set('maxDistance', maxDistance);
      if (sort) qs.set('sort', sort);

      const data = await apiRequest<{
        listings: CropListing[];
        myActiveRequirements: BuyerRequirement[];
        priorityOrder?: string[];
      }>(`/api/buyer/farmers?${qs.toString()}`);

      setListings(data.listings);
      setMyActiveRequirements(data.myActiveRequirements);
      if (data.priorityOrder) setPriorityOrder(data.priorityOrder);
    } catch (err: any) {
      notifyError(err.message || 'Could not load farmer listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, [crop, sort, maxDistance]);

  const toggleSave = async (cropId: string) => {
    try {
      const res = await apiRequest<{ saved: boolean }>('/api/saved/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'crop', itemId: cropId }),
      });
      setListings((prev) =>
        prev.map((c) => (c.id === cropId ? { ...c, isSaved: res.saved } : c))
      );
      notifySuccess(res.saved ? 'Saved to Saved Farmers!' : 'Removed from saved.');
    } catch (err: any) {
      notifyError(err.message || 'Could not update bookmark.');
    }
  };

  const resetFilters = () => {
    setQ('');
    setCrop('all');
    setLocation('');
    setMinQty('');
    setMaxPrice('');
    setMaxDistance('');
    setSort('match');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.findFarmersTitle}</h1>
        <p className="text-sm text-slate-600 mt-1">{t.findFarmersSubtitle}</p>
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
                onKeyDown={(e) => e.key === 'Enter' && loadListings()}
                placeholder="Search farmer name, crop, city (e.g. Vizag, Rice)..."
              />
            </div>
            <VoiceSearchButton
              label="Voice"
              onTranscript={(spoken) => {
                setQ(spoken);
                loadListings(spoken);
              }}
            />
          </div>
          <button onClick={() => loadListings()} className="btn-primary">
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Max ₹/kg</label>
            <input
              type="number"
              className="input-field !py-2 text-sm"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max"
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
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="distance_asc">Nearest (Est.)</option>
              <option value="qty_desc">Quantity: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Searching farmer crop listings..." />
      ) : listings.length === 0 ? (
        <EmptyState
          icon={<Search className="h-7 w-7" />}
          title="No farmer listings match your filters"
          description="Try adjusting crop, max price, quantity, or distance to see more listings."
          action={
            <button onClick={resetFilters} className="btn-secondary">
              Clear All Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {listings.map((c) => (
            <div key={c.id} className="card-surface p-5 flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={c.cropName} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => c.farmer?.id && setViewProfileId(c.farmer.id)}
                        className="text-lg font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                      >
                        {c.farmer?.fullName}
                      </button>
                      <RatingBadge
                        avgRating={c.farmer?.avgRating}
                        reviewCount={c.farmer?.reviewCount}
                        compact
                      />
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {formatLocation(c.location)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleSave(c.id)}
                  className={`rounded-xl border p-2 transition shrink-0 ${
                    c.isSaved
                      ? 'bg-green-50 border-green-300 text-green-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-green-700'
                  }`}
                  title={c.isSaved ? 'Saved' : 'Save farmer listing'}
                >
                  {c.isSaved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-green-50/70 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">Crop</p>
                  <p className="font-bold text-slate-900 leading-tight">{cropLabel(c.cropName)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.availableQty}</p>
                  <p className="font-bold text-slate-900">{formatKg(c.availableQtyKg)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.expectedPrice}</p>
                  <p className="font-bold text-green-800">
                    {formatINR(c.expectedPricePerKg)}/kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.quality}</p>
                  <p className="font-semibold text-slate-800">
                    {c.qualityGrade || 'Standard'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <AreaPriorityBadge priority={c.areaPriority} />
                <MatchBadge match={c.match} showReasons />
              </div>

              {c.preferredCities && c.preferredCities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Preferred Cities:</span>
                  {c.preferredCities.map((city) => (
                    <span
                      key={city}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-green-900"
                    >
                      {city}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-green-700" />
                  Est. transport: ~{formatINR(c.estimatedTransportForSample)} for{' '}
                  {formatKg(c.estimatedTransportSampleQtyKg)} (~{c.distanceKm} km est.)
                </span>
                {c.harvestDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Available: {formatShortDate(c.harvestDate)}
                  </span>
                )}
              </div>

              {c.description && <p className="text-sm text-slate-600">{c.description}</p>}

              <div className="pt-1 mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => c.farmer?.id && setViewProfileId(c.farmer.id)}
                  className="btn-secondary !py-2.5 text-sm"
                >
                  View Profile
                </button>
                <button
                  onClick={() => setSelectedListing(c)}
                  className="btn-primary flex-1"
                >
                  <Send className="h-4 w-4" />
                  Send Purchase Request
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
        open={Boolean(selectedListing)}
        onClose={() => setSelectedListing(null)}
        mode="buyer_to_farmer"
        cropListing={selectedListing}
        myActiveRequirements={myActiveRequirements}
        onSent={() => loadListings()}
      />
    </div>
  );
}
