import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Search, Award, MapPin, Calendar, Map } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatINR, formatLocation, formatShortDate } from '../lib/constants';
import { useLanguage } from '../context/LanguageContext';
import { CropThumbnail, EmptyState, LoadingState, SampleBanner } from '../components/UI';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { MandiMap } from '../components/MandiMap';
import type { MarketPrice } from '../types';

export function MarketPricesPage() {
  const { t, cropLabel } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'table' | 'map'>(
    params.get('view') === 'map' ? 'map' : 'table'
  );
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [availableCrops, setAvailableCrops] = useState<string[]>([]);
  const [availableStates, setAvailableStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [cropFilter, setCropFilter] = useState('Tomatoes');
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const loadPrices = async (overrideSearch?: string) => {
    setLoading(true);
    try {
      const activeSearch = overrideSearch !== undefined ? overrideSearch : search;
      const qs = new URLSearchParams();
      if (cropFilter !== 'all' && !activeSearch.trim()) qs.set('crop', cropFilter);
      if (activeSearch.trim()) qs.set('crop', activeSearch.trim());
      if (locationFilter.trim()) qs.set('location', locationFilter.trim());
      if (minPrice) qs.set('minPrice', minPrice);
      if (maxPrice) qs.set('maxPrice', maxPrice);

      const data = await apiRequest<{
        prices: MarketPrice[];
        availableCrops: string[];
        availableStates: string[];
      }>(`/api/market-prices?${qs.toString()}`);

      setPrices(data.prices);
      setAvailableCrops(data.availableCrops);
      setAvailableStates(data.availableStates);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrices();
  }, [cropFilter, locationFilter, minPrice, maxPrice]);

  const groupedByCrop = useMemo(() => {
    const map: Record<string, MarketPrice[]> = {};
    for (const p of prices) {
      if (!map[p.cropName]) map[p.cropName] = [];
      map[p.cropName].push(p);
    }
    return Object.entries(map);
  }, [prices]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.marketPricesTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.marketPricesSubtitle}</p>
        </div>
        <div className="inline-flex rounded-xl border border-emerald-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setViewMode('table');
              setParams({});
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              viewMode === 'table'
                ? 'bg-green-800 text-white'
                : 'text-slate-600 hover:bg-green-50'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Price Comparison
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('map');
              setParams({ view: 'map' });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              viewMode === 'map'
                ? 'bg-green-800 text-white'
                : 'text-slate-600 hover:bg-green-50'
            }`}
          >
            <Map className="h-4 w-4" />
            Mandi Map &amp; Transport
          </button>
        </div>
      </div>

      <SampleBanner text="All prices on this page are fictional SAMPLE DATA created for demonstration only. They are NOT live government or mandi market prices." />

      {viewMode === 'map' ? (
        <MandiMap />
      ) : (
        <>

      {/* Filters */}
      <div className="card-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setCropFilter('all');
              setSearch('');
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${
              cropFilter === 'all' && !search
                ? 'bg-green-700 text-white border-green-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-green-50'
            }`}
          >
            All Crops
          </button>
          {availableCrops.map((crop) => (
            <button
              key={crop}
              onClick={() => {
                setCropFilter(crop);
                setSearch('');
              }}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${
                cropFilter === crop && !search
                  ? 'bg-green-700 text-white border-green-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-green-50'
              }`}
            >
              {crop}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Search Crop</label>
            <div className="flex gap-1.5">
              <input
                className="input-field"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadPrices()}
                placeholder="e.g. Onions"
              />
              <VoiceSearchButton
                size="sm"
                onTranscript={(spoken) => {
                  setSearch(spoken);
                  loadPrices(spoken);
                }}
              />
              <button onClick={() => loadPrices()} className="btn-primary !px-3" aria-label="Search">
                <Search className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Location / State
            </label>
            <input
              list="mp-states"
              className="input-field"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="All locations"
            />
            <datalist id="mp-states">
              {availableStates.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Min Price (₹/kg)
            </label>
            <input
              type="number"
              className="input-field"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="e.g. 20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Max Price (₹/kg)
            </label>
            <input
              type="number"
              className="input-field"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="e.g. 180"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading sample market prices..." />
      ) : prices.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-7 w-7" />}
          title="No sample prices match your filters"
          description="Try clearing the price range or location filter to see more markets."
          action={
            <button
              onClick={() => {
                setCropFilter('all');
                setSearch('');
                setLocationFilter('');
                setMinPrice('');
                setMaxPrice('');
              }}
              className="btn-secondary"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Side-by-side comparison cards per crop */}
          {groupedByCrop.map(([crop, entries]) => {
            const maxVal = Math.max(...entries.map((e) => e.pricePerKg));
            const minVal = Math.min(...entries.map((e) => e.pricePerKg));
            return (
              <div key={crop} className="card-surface overflow-hidden">
                <div className="px-5 py-4 bg-green-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CropThumbnail cropName={crop} size="sm" />
                    <div>
                      <h2 className="text-lg font-bold text-green-900 flex flex-wrap items-center gap-2">
                        {cropLabel(crop)}
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Side-by-side comparison across {entries.length} market(s) • Range:{' '}
                        {formatINR(minVal)} – {formatINR(maxVal)}/kg
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-emerald-200 px-3 py-1.5 text-sm font-bold text-green-800">
                    <Award className="h-4 w-4 text-amber-600" />
                    Highest Price: {formatINR(maxVal)}/kg
                  </div>
                </div>

                {/* Visual comparison bars */}
                <div className="px-5 py-4 space-y-3 border-b border-slate-100">
                  {entries.map((entry) => {
                    const widthPct = Math.max(18, Math.round((entry.pricePerKg / maxVal) * 100));
                    const isTop = entry.pricePerKg === maxVal;
                    return (
                      <div key={entry.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-800 flex items-center gap-2">
                            {entry.marketName}
                            {isTop && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                                <Award className="h-3 w-3" />
                                Highest Price
                              </span>
                            )}
                          </span>
                          <span className="font-bold text-slate-900">
                            {formatINR(entry.pricePerKg)}/kg
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isTop ? 'bg-green-700' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Structured Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3">Market Name</th>
                        <th className="px-5 py-3">Location</th>
                        <th className="px-5 py-3">Sample Price</th>
                        <th className="px-5 py-3">Last Updated</th>
                        <th className="px-5 py-3">Indicator</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {entries.map((p) => (
                        <tr key={`row-${p.id}`} className={p.isHighestSamplePrice ? 'bg-emerald-50/40' : ''}>
                          <td className="px-5 py-3 font-medium text-slate-900">{p.marketName}</td>
                          <td className="px-5 py-3 text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              {formatLocation(p.location)}
                            </span>
                          </td>
                          <td className="px-5 py-3 font-bold text-green-800">
                            {formatINR(p.pricePerKg)}/kg
                          </td>
                          <td className="px-5 py-3 text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatShortDate(p.lastUpdated)}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            {p.isHighestSamplePrice ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-green-700 text-white px-2.5 py-0.5 text-xs font-semibold">
                                Highest Price
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500">Market rate</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
