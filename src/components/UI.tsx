import React, { useState } from 'react';
import {
  Info,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Truck,
  X,
  Loader2,
  Languages,
  LocateFixed,
  MapPin,
} from 'lucide-react';
import type { AreaPriorityInfo, BuyerRequirementItem, DealBreakdown, LocationInfo, MatchInfo, RequestStatus } from '../types';
import { formatINR, formatKg, STATE_OPTIONS, statusMeta, transportLabel } from '../lib/constants';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, type AppLanguage } from '../lib/i18n';
import { getCropImage, getRequirementImage } from '../lib/cropImages';
import { autocorrectCityClient } from '../lib/cityAutocorrect';

export function LanguageSwitcher({
  compact = false,
  dark = false,
}: {
  compact?: boolean;
  dark?: boolean;
}) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
        dark
          ? 'bg-white/15 border-white/25 text-white'
          : 'bg-white border-emerald-200 text-green-900 shadow-xs'
      }`}
    >
      <Languages className={`h-4 w-4 shrink-0 ${dark ? 'text-emerald-200' : 'text-green-700'}`} />
      <select
        aria-label="Select Language"
        value={lang}
        onChange={(e) => setLang(e.target.value as AppLanguage)}
        className={`bg-transparent focus:outline-none cursor-pointer font-semibold ${
          dark ? 'text-white [&>option]:text-slate-900' : 'text-green-900'
        }`}
      >
        {LANGUAGE_OPTIONS.map((o) => (
          <option key={o.code} value={o.code}>
            {compact ? o.nativeLabel : `${o.nativeLabel} (${o.label})`}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CropThumbnail({
  cropName,
  items,
  size = 'md',
  className = '',
}: {
  cropName?: string | null;
  items?: BuyerRequirementItem[] | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'banner';
  className?: string;
}) {
  const src = items ? getRequirementImage(cropName, items) : getCropImage(cropName);
  const alt =
    items && items.length > 1
      ? 'Mixed fresh vegetables'
      : cropName || 'Crop produce';
  const sizing = {
    xs: 'h-9 w-9 rounded-lg',
    sm: 'h-12 w-12 rounded-xl',
    md: 'h-16 w-16 rounded-xl',
    lg: 'h-24 w-24 rounded-2xl',
    banner: 'h-40 w-full rounded-xl',
  };
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${sizing[size]} object-cover border border-emerald-100 bg-emerald-50/40 shrink-0 ${className}`}
    />
  );
}

export function RequirementItemsPills({ items }: { items?: BuyerRequirementItem[] }) {
  const { cropLabel } = useLanguage();
  if (!items || items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it, idx) => (
        <div
          key={`${it.cropName}-${idx}`}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs shadow-xs"
        >
          <CropThumbnail cropName={it.cropName} size="xs" className="!h-7 !w-7 !rounded-md" />
          <div>
            <span className="font-bold text-slate-900">{cropLabel(it.cropName)}</span>
            <span className="text-slate-600">
              {' '}
              • {formatKg(it.requiredQtyKg)}
              {it.offeredPricePerKg > 0 ? ` @ ${formatINR(it.offeredPricePerKg)}/kg` : ''}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AreaPriorityBadge({ priority }: { priority?: AreaPriorityInfo }) {
  if (!priority) return null;
  const styles =
    priority.rank === 1
      ? 'bg-green-800 text-white border-green-900'
      : priority.rank === 2
      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
      : priority.rank === 3
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${styles}`}
    >
      {priority.rank <= 2 ? `P${priority.rank} • ` : ''}
      {priority.shortLabel}
    </span>
  );
}

export function SampleBanner(_props: { text?: string }) {
  return null;
}

export function MatchBadge({ match, showReasons = false }: { match?: MatchInfo; showReasons?: boolean }) {
  if (!match || match.label === 'No Match') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
        No Direct Match
      </span>
    );
  }

  const styles =
    match.label === 'Excellent Match'
      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
      : match.label === 'Good Match'
      ? 'bg-green-50 text-green-800 border-green-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  const Icon =
    match.label === 'Excellent Match'
      ? Sparkles
      : match.label === 'Good Match'
      ? CheckCircle2
      : AlertTriangle;

  return (
    <div className="space-y-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles}`}
      >
        <Icon className="h-3.5 w-3.5" />
        {match.label} ({match.score}%)
      </span>
      {showReasons && (match.reasons.length > 0 || match.gaps.length > 0) && (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1">
          {match.reasons.map((r, i) => (
            <div key={`r-${i}`} className="flex items-start gap-1.5 text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>{r}</span>
            </div>
          ))}
          {match.gaps.map((g, i) => (
            <div key={`g-${i}`} className="flex items-start gap-1.5 text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{g}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  const meta = statusMeta(status);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'green',
  onClick,
}: {
  label: string;
  value: number | string;
  subtext?: string;
  icon: React.ReactNode;
  tone?: 'green' | 'amber' | 'sky' | 'emerald';
  onClick?: () => void;
}) {
  const tones = {
    green: 'bg-green-50 text-green-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    sky: 'bg-sky-50 text-sky-700',
  };

  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={`card-surface p-4 sm:p-5 text-left w-full transition ${
        onClick ? 'hover:border-green-300 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm font-medium text-slate-600">{label}</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${tones[tone]}`}>{icon}</div>
      </div>
    </Comp>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-surface flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-green-50 p-3.5 text-green-700">{icon}</div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin text-green-700 mb-2" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div
        className={`relative w-full ${maxWidth} max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

export function LocationFields({
  value,
  onChange,
  required = true,
}: {
  value: LocationInfo;
  onChange: (next: LocationInfo) => void;
  required?: boolean;
}) {
  const [locating, setLocating] = useState(false);
  const [locMsg, setLocMsg] = useState('');
  const distAuto = value.district.trim().length >= 3 ? autocorrectCityClient(value.district) : null;
  const cityAuto = value.city.trim().length >= 3 ? autocorrectCityClient(value.city) : null;

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocMsg('Location is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocMsg('Detecting your current location...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let state = value.state;
        let district = value.district;
        let city = value.city;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=en`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            state = addr.state || state;
            district = addr.state_district || addr.county || addr.city || district;
            city = addr.city || addr.town || addr.village || addr.suburb || district || city;
          }
        } catch {
          // fallback below
        }

        if (!city || !district) {
          try {
            const nearRes = await fetch(`/api/utils/nearest-city?lat=${lat}&lng=${lng}`);
            if (nearRes.ok) {
              const near = await nearRes.json();
              if (near?.nearest?.name) {
                if (!city) city = near.nearest.name;
                if (!district) district = near.nearest.name;
              }
            }
          } catch {
            // ignore fallback errors
          }
        }

        onChange({
          state: state || 'Andhra Pradesh',
          district: district || city || '',
          city: city || district || '',
          lat,
          lng,
        });
        setLocMsg(`Exact GPS captured (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        setLocating(false);
      },
      (err) => {
        setLocMsg(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Please allow location access in your browser.'
            : 'Could not detect location. Please enter city manually.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-emerald-100 transition disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5 text-green-700" />
          )}
          {locating ? 'Detecting GPS...' : 'Use My Current Location'}
        </button>

        {value.lat && value.lng ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 border border-green-300 px-2.5 py-0.5 text-[11px] font-semibold text-green-900">
            <MapPin className="h-3 w-3" />
            GPS Saved: {Number(value.lat).toFixed(4)}, {Number(value.lng).toFixed(4)}
          </span>
        ) : (
          locMsg && <span className="text-[11px] text-amber-800">{locMsg}</span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            State {required && <span className="text-rose-500">*</span>}
          </label>
          <input
            list="fmc-state-list"
            className="input-field"
            value={value.state}
            onChange={(e) => onChange({ ...value, state: e.target.value })}
            placeholder="e.g. Andhra Pradesh"
            required={required}
          />
          <datalist id="fmc-state-list">
            {STATE_OPTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            District {required && <span className="text-rose-500">*</span>}
          </label>
          <input
            className="input-field"
            value={value.district}
            onChange={(e) => onChange({ ...value, district: e.target.value })}
            onBlur={() => {
              if (distAuto && distAuto.wasCorrected) {
                onChange({ ...value, district: distAuto.corrected });
              }
            }}
            placeholder="e.g. Visakhapatnam"
            required={required}
          />
          {distAuto && distAuto.wasCorrected && (
            <button
              type="button"
              onClick={() => onChange({ ...value, district: distAuto.corrected })}
              className="mt-1 text-[11px] font-medium text-amber-800 hover:underline"
            >
              Did you mean <strong>{distAuto.corrected}</strong>?
            </button>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            City / Village {required && <span className="text-rose-500">*</span>}
          </label>
          <input
            className="input-field"
            value={value.city}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            onBlur={() => {
              if (cityAuto && cityAuto.wasCorrected) {
                onChange({ ...value, city: cityAuto.corrected });
              }
            }}
            placeholder="e.g. Vizag / Madanapalle"
            required={required}
          />
          {cityAuto && cityAuto.wasCorrected && (
            <button
              type="button"
              onClick={() => onChange({ ...value, city: cityAuto.corrected })}
              className="mt-1 text-[11px] font-medium text-amber-800 hover:underline"
            >
              Did you mean <strong>{cityAuto.corrected}</strong>?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TransportBreakdownCard({
  breakdown,
  distanceKm,
}: {
  breakdown: DealBreakdown;
  distanceKm?: number;
}) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
          <Truck className="h-4 w-4 text-emerald-700" />
          Estimated Cost &amp; Proceeds
        </span>
        {distanceKm !== undefined && (
          <span className="text-xs font-medium text-emerald-800 bg-white border border-emerald-200 rounded-full px-2 py-0.5">
            ~{distanceKm} km est.
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-y-1.5 text-slate-700">
        <span>Crop quantity</span>
        <span className="text-right font-semibold">{formatKg(breakdown.quantityKg)}</span>

        <span>Price per kg</span>
        <span className="text-right font-semibold">{formatINR(breakdown.pricePerKg)}/kg</span>

        <span>Total crop value</span>
        <span className="text-right font-semibold">{formatINR(breakdown.cropValue)}</span>

        <span>Estimated transport ({transportLabel(breakdown.transportArrangement)})</span>
        <span className="text-right font-semibold">{formatINR(breakdown.transportCost)}</span>
      </div>

      <div className="border-t border-emerald-200 pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="rounded-lg bg-white p-2.5 border border-emerald-100">
          <p className="text-xs text-slate-500">Farmer&apos;s estimated proceeds</p>
          <p className="text-base font-bold text-green-800">
            {formatINR(breakdown.farmerEstimatedProceeds)}
          </p>
          <p className="text-[11px] text-slate-500">
            Transport share: {formatINR(breakdown.farmerTransportShare)}
          </p>
        </div>
        <div className="rounded-lg bg-white p-2.5 border border-emerald-100">
          <p className="text-xs text-slate-500">Buyer&apos;s estimated total cost</p>
          <p className="text-base font-bold text-slate-900">
            {formatINR(breakdown.buyerEstimatedTotal)}
          </p>
          <p className="text-[11px] text-slate-500">
            Transport share: {formatINR(breakdown.buyerTransportShare)}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
        Illustrative estimate only until actual delivery arrangements and final weight are confirmed.
      </p>
    </div>
  );
}
