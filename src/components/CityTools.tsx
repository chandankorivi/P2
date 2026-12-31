import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Plus, X, Sparkles, TrendingUp, ArrowRight, Wand2, Store, ArrowUp, ArrowDown, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { autocorrectCityClient, getCitySuggestions } from '../lib/cityAutocorrect';
import { formatINR, formatKg } from '../lib/constants';
import { MatchBadge } from './UI';
import { RatingBadge, UserProfileModal } from './UserProfileModal';
import type { LocalSamplePrice, QuickMatchItem, SuggestedMandi } from '../types';

export function PreferredCitiesInput({
  value,
  onChange,
  defaultCity = '',
}: {
  value: string[];
  onChange: (next: string[]) => void;
  defaultCity?: string;
}) {
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [focused, setFocused] = useState(false);

  const auto = draft.trim().length >= 2 ? autocorrectCityClient(draft) : null;
  const suggestions = getCitySuggestions(draft).filter(
    (c) => !value.some((v) => v.toLowerCase() === c.toLowerCase())
  );

  const addCity = (rawName: string) => {
    const trimmed = String(rawName || '').trim();
    if (!trimmed) return;
    const res = autocorrectCityClient(trimmed);
    const finalCity = res.corrected || trimmed;
    if (res.wasCorrected) {
      setNotice(`Auto-corrected "${trimmed}" → "${finalCity}"`);
      setTimeout(() => setNotice(''), 3500);
    }
    if (!value.some((v) => v.toLowerCase() === finalCity.toLowerCase())) {
      onChange([...value, finalCity]);
    }
    setDraft('');
  };

  const removeCity = (city: string) => {
    onChange(value.filter((c) => c !== city));
  };

  const quickPresets = defaultCity
    ? [defaultCity, 'Visakhapatnam', 'Vizianagaram', 'Srikakulam', 'Hyderabad', 'Vijayawada']
    : ['Visakhapatnam', 'Vizianagaram', 'Srikakulam', 'Hyderabad', 'Vijayawada', 'Bengaluru'];
  const uniqueQuick = [...new Set(quickPresets.filter(Boolean))].filter(
    (c) => !value.some((v) => v.toLowerCase() === c.toLowerCase())
  ).slice(0, 4);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Preferred Cities (for local prices &amp; best matches)
      </label>

      {/* Selected chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((city) => (
            <span
              key={city}
              className="inline-flex items-center gap-1.5 rounded-full bg-green-800 text-white px-3 py-1 text-xs font-semibold"
            >
              <MapPin className="h-3 w-3 text-emerald-300" />
              {city}
              <button
                type="button"
                onClick={() => removeCity(city)}
                className="hover:text-rose-200"
                aria-label={`Remove ${city}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input with autocorrect */}
      <div className="relative">
        <div className="flex gap-2">
          <input
            className="input-field"
            value={draft}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addCity(draft);
              }
            }}
            placeholder='Type a city (e.g. "vizg" auto-corrects to Visakhapatnam)'
          />
          <button
            type="button"
            onClick={() => addCity(draft)}
            className="btn-secondary !px-3.5 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        {/* Live autocorrect suggestion */}
        {auto && auto.wasCorrected && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addCity(auto.corrected)}
            className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            <Wand2 className="h-3.5 w-3.5 text-amber-700" />
            Did you mean <strong>{auto.corrected}</strong>? Click to add
          </button>
        )}

        {/* Dropdown suggestions */}
        {focused && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 z-20 mt-1 rounded-xl border border-emerald-200 bg-white shadow-lg max-h-44 overflow-y-auto">
            {suggestions.map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addCity(c)}
                className="w-full text-left px-3.5 py-2 text-sm text-slate-800 hover:bg-emerald-50 flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-green-700" />
                  {c}
                </span>
                <span className="text-[11px] text-green-700 font-medium">+ Add</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {notice && (
        <p className="text-xs font-medium text-emerald-800 flex items-center gap-1">
          <Wand2 className="h-3.5 w-3.5" />
          {notice}
        </p>
      )}

      {/* Quick add chips */}
      {uniqueQuick.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] text-slate-500">Quick add:</span>
          {uniqueQuick.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => addCity(c)}
              className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-green-900 hover:bg-emerald-100"
            >
              + {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function LocalMarketPricesPanel({
  cropName,
  cities,
}: {
  cropName: string;
  cities: string[];
}) {
  const [prices, setPrices] = useState<LocalSamplePrice[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cropName || !cropName.trim()) {
      setPrices([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('crop', cropName.trim());
        if (cities.length > 0) qs.set('cities', cities.join(','));
        const data = await apiRequest<{ prices: LocalSamplePrice[] }>(
          `/api/market-prices/local?${qs.toString()}`
        );
        setPrices(data.prices || []);
      } catch {
        setPrices([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [cropName, cities.join(',')]);

  if (!cropName.trim() || (!loading && prices.length === 0)) return null;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-green-950">
          <TrendingUp className="h-4 w-4 text-green-700" />
          Local Market Prices for {cropName}
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Checking local prices...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {prices.slice(0, 3).map((p) => (
            <div
              key={`${p.city}-${p.marketName}`}
              className="rounded-lg bg-white border border-emerald-100 px-3 py-2 text-xs"
            >
              <p className="font-semibold text-slate-900 truncate">{p.city}</p>
              <p className="text-base font-extrabold text-green-800">
                {formatINR(p.pricePerKg)}/kg
              </p>
              <p className="text-[10px] text-slate-500">
                Range: {formatINR(p.lowEstimate)} – {formatINR(p.highEstimate)}/kg
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BestMatchesPreview({
  matches,
  role,
  cropName,
}: {
  matches?: QuickMatchItem[];
  role: 'farmer' | 'buyer';
  cropName: string;
}) {
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);
  if (!matches || matches.length === 0) return null;
  const linkTo =
    role === 'farmer'
      ? `/farmer/find-buyers?q=${encodeURIComponent(cropName)}`
      : `/buyer/find-farmers?q=${encodeURIComponent(cropName)}`;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-green-950">
          <Sparkles className="h-3.5 w-3.5 text-green-700" />
          Top Matching {role === 'farmer' ? 'Buyers' : 'Farmers'} ({matches.length})
        </span>
        <Link
          to={linkTo}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-800 hover:underline"
        >
          See all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="space-y-1.5">
        {matches.slice(0, 2).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => m.userId && setViewProfileId(m.userId)}
            className="w-full text-left flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-100 hover:border-green-400 px-2.5 py-2 text-xs transition"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-semibold text-slate-900 truncate hover:text-green-800">
                  {role === 'farmer' ? m.buyerName : m.farmerName}
                </p>
                <RatingBadge avgRating={m.avgRating} reviewCount={m.reviewCount} compact />
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {m.location.city} •{' '}
                {role === 'farmer'
                  ? `${formatKg(m.requiredQtyKg)} @ ${formatINR(m.offeredPricePerKg)}/kg`
                  : `${formatKg(m.availableQtyKg)} @ ${formatINR(m.expectedPricePerKg)}/kg`}
              </p>
            </div>
            <MatchBadge match={m.match} />
          </button>
        ))}
      </div>
      <UserProfileModal userId={viewProfileId} onClose={() => setViewProfileId(null)} />
    </div>
  );
}

export function MandiPriceSuggestions({
  cropName,
  targetPrice,
  role,
  preferredCities,
  onChangePreferredCities,
  prioritizedMandis,
  onChangePrioritizedMandis,
}: {
  cropName: string;
  targetPrice: number | string;
  role: 'farmer' | 'buyer';
  preferredCities: string[];
  onChangePreferredCities: (next: string[]) => void;
  prioritizedMandis: string[];
  onChangePrioritizedMandis: (next: string[]) => void;
}) {
  const [mandis, setMandis] = useState<SuggestedMandi[]>([]);
  const [loading, setLoading] = useState(false);

  const numPrice = Number(targetPrice);

  useEffect(() => {
    if (!cropName || !cropName.trim()) {
      setMandis([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('crop', cropName.trim());
        qs.set('role', role);
        if (Number.isFinite(numPrice) && numPrice > 0) qs.set('price', String(numPrice));
        if (preferredCities.length > 0) qs.set('cities', preferredCities.join(','));
        const data = await apiRequest<{ mandis: SuggestedMandi[] }>(
          `/api/mandis/suggest?${qs.toString()}`
        );
        setMandis(data.mandis || []);
      } catch {
        setMandis([]);
      } finally {
        setLoading(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [cropName, numPrice, role, preferredCities.join(',')]);

  const prioritize = (m: SuggestedMandi) => {
    if (!prioritizedMandis.includes(m.marketName)) {
      onChangePrioritizedMandis([...prioritizedMandis, m.marketName]);
    }
    // Also auto-add that mandi's city to preferredCities for better buyer/farmer matching!
    if (
      m.city &&
      !preferredCities.some((c) => c.toLowerCase() === m.city.toLowerCase())
    ) {
      onChangePreferredCities([...preferredCities, m.city]);
    }
  };

  const removeMandi = (name: string) => {
    onChangePrioritizedMandis(prioritizedMandis.filter((m) => m !== name));
  };

  const moveMandi = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= prioritizedMandis.length) return;
    const copy = [...prioritizedMandis];
    const [picked] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, picked);
    onChangePrioritizedMandis(copy);
  };

  if (!cropName.trim()) return null;

  return (
    <div className="rounded-xl border border-emerald-300 bg-white p-3.5 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-green-950">
          <Store className="h-4 w-4 text-green-700" />
          Suggested Mandis for {cropName}
          {numPrice > 0 && (
            <span className="text-green-700"> (Target: {formatINR(numPrice)}/kg)</span>
          )}
        </span>
        <span className="text-[11px] font-medium text-slate-500">
          {role === 'farmer'
            ? 'Best paying mandis first'
            : 'Most competitive mandis first'}
        </span>
      </div>

      {/* User's Prioritized Mandis Order */}
      {prioritizedMandis.length > 0 && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-green-900">
            Your Mandi Priority Order
          </p>
          {prioritizedMandis.map((name, idx) => (
            <div
              key={name}
              className="flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-200 px-2.5 py-1.5 text-xs"
            >
              <span className="font-semibold text-slate-900 flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center rounded-full bg-green-800 text-white text-[10px] font-bold h-5 w-5 shrink-0">
                  {idx + 1}
                </span>
                <span className="truncate">{name}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveMandi(idx, -1)}
                  className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                  title="Move up priority"
                >
                  <ArrowUp className="h-3.5 w-3.5 text-slate-700" />
                </button>
                <button
                  type="button"
                  disabled={idx === prioritizedMandis.length - 1}
                  onClick={() => moveMandi(idx, 1)}
                  className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                  title="Move down priority"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-slate-700" />
                </button>
                <button
                  type="button"
                  onClick={() => removeMandi(name)}
                  className="rounded p-1 hover:bg-rose-50 text-rose-600"
                  title="Remove mandi"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Suggested Mandis List */}
      {loading ? (
        <p className="text-xs text-slate-500">Finding mandis matching {formatINR(numPrice || 0)}/kg...</p>
      ) : mandis.length === 0 ? (
        <p className="text-xs text-slate-500">Enter a crop and price per kg to see matching mandis.</p>
      ) : (
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
          {mandis.map((m) => {
            const added = prioritizedMandis.includes(m.marketName);
            const fitStyle =
              m.priceFit === 'great'
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : m.priceFit === 'close'
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-slate-100 text-slate-600 border-slate-200';
            return (
              <div
                key={m.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                  added ? 'border-green-400 bg-green-50/60' : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">{m.marketName}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${fitStyle}`}>
                      {m.priceFitLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {m.city}, {m.location.state} • ~{m.distanceKm} km est.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold text-green-800">
                    {formatINR(m.pricePerKg)}/kg
                  </span>
                  {added ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-green-800 text-white px-2.5 py-1 text-[11px] font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      #{prioritizedMandis.indexOf(m.marketName) + 1}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => prioritize(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-green-700 bg-white text-green-800 hover:bg-green-50 px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <Plus className="h-3 w-3" />
                      Prioritize
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
