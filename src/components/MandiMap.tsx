import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  LocateFixed,
  Loader2,
  MapPin,
  Search,
  Truck,
  Save,
  Navigation,
  Users,
  Store,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CROP_OPTIONS, formatINR, formatKg, formatLocation } from '../lib/constants';
import { VoiceSearchButton } from './VoiceSearchButton';
import type { MandiPin, PartnerPin, UserProfile } from '../types';

interface MandisResponse {
  origin: {
    location: { state: string; district: string; city: string; lat?: number; lng?: number };
    lat: number;
    lng: number;
    hasExactGps: boolean;
  };
  qtyKg: number;
  mandis: MandiPin[];
  partners: PartnerPin[];
}

function makePinIcon(color: string, size = 16, border = '#ffffff') {
  return L.divIcon({
    className: 'fmc-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid ${border};box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function MandiMap() {
  const { user, updateUserLocal, notifySuccess, notifyError } = useAuth();
  const { cropLabel } = useLanguage();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lineLayerRef = useRef<L.Polyline | null>(null);

  const [data, setData] = useState<MandisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [savingGps, setSavingGps] = useState(false);

  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('all');
  const [qtyKg, setQtyKg] = useState('100');
  const [showPartners, setShowPartners] = useState(true);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(
    user?.location?.lat && user?.location?.lng
      ? { lat: user.location.lat, lng: user.location.lng }
      : null
  );

  const [selectedPin, setSelectedPin] = useState<
    | { kind: 'mandi'; item: MandiPin }
    | { kind: 'partner'; item: PartnerPin }
    | null
  >(null);

  const loadMandis = async (overrideSearch?: string, overrideCoords?: { lat: number; lng: number } | null) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('qty', String(Math.max(1, Number(qtyKg) || 100)));
      if (cropFilter !== 'all') qs.set('crop', cropFilter);
      const qVal = overrideSearch !== undefined ? overrideSearch : search;
      if (qVal.trim()) qs.set('q', qVal.trim());
      const c = overrideCoords !== undefined ? overrideCoords : gpsCoords;
      if (c) {
        qs.set('lat', String(c.lat));
        qs.set('lng', String(c.lng));
      }
      const res = await apiRequest<MandisResponse>(`/api/mandis?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      notifyError(err.message || 'Could not load mandi map.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMandis();
  }, [cropFilter]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [16.5, 80.6],
      zoom: 6,
      scrollWheelZoom: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update markers & route line whenever data or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !data) return;

    group.clearLayers();
    if (lineLayerRef.current) {
      lineLayerRef.current.remove();
      lineLayerRef.current = null;
    }

    const bounds: [number, number][] = [];

    // 1. User origin marker (red/crimson pulsing ring)
    const originIcon = makePinIcon('#dc2626', 20, '#fef08a');
    const originMarker = L.marker([data.origin.lat, data.origin.lng], {
      icon: originIcon,
      zIndexOffset: 1000,
    }).addTo(group);
    originMarker.bindPopup(
      `<div style="font-size:12px;">
        <strong>Your Location${data.origin.hasExactGps ? ' (Exact GPS)' : ' (District Est.)'}</strong><br/>
        ${formatLocation(data.origin.location)}
      </div>`
    );
    bounds.push([data.origin.lat, data.origin.lng]);

    // 2. All Mandi markers (deep forest green)
    const mandiIcon = makePinIcon('#15803d', 16, '#ffffff');
    for (const m of data.mandis) {
      const marker = L.marker([m.lat, m.lng], { icon: mandiIcon }).addTo(group);
      const cropLines = m.crops
        .slice(0, 4)
        .map((c) => `${c.cropName}: <b>₹${c.pricePerKg}/kg</b>`)
        .join('<br/>');
      marker.bindPopup(
        `<div style="font-size:12px;min-width:170px;">
          <strong>${m.marketName}</strong><br/>
          <span style="color:#475569;">${m.location.city}, ${m.location.state}</span><br/>
          <div style="margin:6px 0;padding:4px 6px;background:#f0fdf4;border-radius:6px;">
            ${cropLines}
          </div>
          <div><b>~${m.distanceKm} km</b> from you</div>
          <div>Est. transport (${data.qtyKg} kg): <b>${formatINR(m.estimatedTransportCost)}</b></div>
        </div>`
      );
      marker.on('click', () => setSelectedPin({ kind: 'mandi', item: m }));
      bounds.push([m.lat, m.lng]);
    }

    // 3. Buyer/Farmer partner markers (sky blue)
    if (showPartners) {
      const partnerIcon = makePinIcon('#0284c7', 14, '#ffffff');
      for (const p of data.partners) {
        const marker = L.marker([p.lat, p.lng], { icon: partnerIcon }).addTo(group);
        marker.bindPopup(
          `<div style="font-size:12px;min-width:170px;">
            <strong>${p.name}</strong> <span style="text-transform:capitalize;color:#0369a1;">(${p.role})</span><br/>
            <span style="color:#475569;">${p.location.city}, ${p.location.state}</span><br/>
            ${p.hasExactGps ? '<span style="color:#15803d;font-weight:600;">✓ Exact GPS shared</span><br/>' : ''}
            ${p.activeItems.length ? `<div style="margin:4px 0;">${p.activeItems.join('<br/>')}</div>` : ''}
            <div><b>~${p.distanceKm} km</b> • Est. transport: <b>${formatINR(p.estimatedTransportCost)}</b></div>
          </div>`
        );
        marker.on('click', () => setSelectedPin({ kind: 'partner', item: p }));
        bounds.push([p.lat, p.lng]);
      }
    }

    // Draw dashed line to selected marker
    if (selectedPin) {
      const target = selectedPin.item;
      lineLayerRef.current = L.polyline(
        [
          [data.origin.lat, data.origin.lng],
          [target.lat, target.lng],
        ],
        {
          color: '#0f4e2c',
          weight: 3,
          dashArray: '8, 8',
          opacity: 0.85,
        }
      ).addTo(map);
      map.fitBounds(
        [
          [data.origin.lat, data.origin.lng],
          [target.lat, target.lng],
        ],
        { padding: [60, 60], maxZoom: 11 }
      );
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 10 });
    }
  }, [data, showPartners, selectedPin]);

  const detectCurrentLocation = () => {
    if (!navigator.geolocation) {
      notifyError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setGpsCoords(next);
        setSelectedPin(null);
        loadMandis(search, next);
        notifySuccess(
          `Current location detected (${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}). Distances & transport recalculated!`
        );
        setLocating(false);
      },
      (err) => {
        notifyError(
          err.code === err.PERMISSION_DENIED
            ? 'Please allow location permission to use your current GPS position.'
            : 'Could not detect current location. Please try again.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const saveCurrentGpsToProfile = async () => {
    if (!gpsCoords || !user) return;
    setSavingGps(true);
    try {
      let state = user.location?.state || 'Andhra Pradesh';
      let district = user.location?.district || '';
      let city = user.location?.city || '';
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${gpsCoords.lat}&lon=${gpsCoords.lng}&accept-language=en`
        );
        if (r.ok) {
          const d = await r.json();
          const addr = d?.address || {};
          state = addr.state || state;
          district = addr.state_district || addr.county || addr.city || district;
          city = addr.city || addr.town || addr.village || district || city;
        }
      } catch {
        // fallback to existing profile location names
      }

      const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          location: {
            state,
            district: district || city,
            city: city || district,
            lat: gpsCoords.lat,
            lng: gpsCoords.lng,
          },
        }),
      });
      updateUserLocal(res.user);
      notifySuccess('Exact GPS location saved to your profile!');
    } catch (err: any) {
      notifyError(err.message || 'Could not save location to profile.');
    } finally {
      setSavingGps(false);
    }
  };

  const partnerRoleLabel = user?.role === 'farmer' ? 'Buyers' : 'Farmers';

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="card-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="input-field !pl-9 !py-2 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadMandis()}
                placeholder='Search mandi, city (e.g. "vizg"), or crop...'
              />
            </div>
            <VoiceSearchButton
              size="sm"
              onTranscript={(spoken) => {
                setSearch(spoken);
                loadMandis(spoken);
              }}
            />
          </div>

          <select
            className="input-field !w-auto !py-2 text-sm"
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
          >
            <option value="all">All Crops</option>
            {CROP_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {cropLabel(c)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Load (kg):
            </label>
            <input
              type="number"
              min={10}
              className="input-field !w-24 !py-2 text-sm"
              value={qtyKg}
              onChange={(e) => setQtyKg(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={() => loadMandis()}
            className="btn-primary !py-2 text-sm"
          >
            Update Map
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={detectCurrentLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#09371f] text-white px-3.5 py-2 text-xs font-semibold hover:bg-[#041d10] transition"
            >
              {locating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5 text-emerald-300" />
              )}
              {locating ? 'Locating...' : 'Use My Current Location'}
            </button>

            {gpsCoords && (
              <button
                type="button"
                onClick={saveCurrentGpsToProfile}
                disabled={savingGps}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                {savingGps ? 'Saving...' : 'Save GPS to My Profile'}
              </button>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={showPartners}
                onChange={(e) => setShowPartners(e.target.checked)}
                className="accent-green-700 h-4 w-4"
              />
              Show {partnerRoleLabel} on Map
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-red-600 border border-yellow-200 inline-block" />
              You
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-green-700 inline-block" />
              Mandis ({data?.mandis.length ?? 0})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-sky-600 inline-block" />
              {partnerRoleLabel} ({showPartners ? data?.partners.length ?? 0 : 0})
            </span>
          </div>
        </div>
      </div>

      {/* Map + Nearby List Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 card-surface overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-[460px] z-0" />
          {selectedPin && (
            <div className="p-3.5 bg-emerald-50 border-t border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="font-bold text-green-950 flex items-center gap-1.5">
                  <Navigation className="h-4 w-4 text-green-700 shrink-0" />
                  {selectedPin.kind === 'mandi'
                    ? selectedPin.item.marketName
                    : selectedPin.item.name}
                </p>
                <p className="text-xs text-slate-600">
                  {formatLocation(selectedPin.item.location)} • ~{selectedPin.item.distanceKm} km est.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="rounded-lg bg-white border border-emerald-200 px-3 py-1.5">
                  <span className="text-slate-500">Buyer pickup / Farmer delivers</span>
                  <p className="font-extrabold text-green-900 text-sm">
                    {formatINR(selectedPin.item.estimatedTransportCost)}
                  </p>
                </div>
                <div className="rounded-lg bg-white border border-emerald-200 px-3 py-1.5">
                  <span className="text-slate-500">Shared (50/50 each)</span>
                  <p className="font-extrabold text-slate-900 text-sm">
                    {formatINR(Math.round(selectedPin.item.estimatedTransportCost / 2))}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sorted Distance & Transport List */}
        <div className="lg:col-span-4 card-surface overflow-hidden flex flex-col max-h-[540px]">
          <div className="px-4 py-3 bg-[#09371f] text-white flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-emerald-300" />
              Nearest Mandis &amp; {partnerRoleLabel}
            </h3>
            <span className="text-[11px] text-emerald-200">{formatKg(Number(qtyKg) || 100)}</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">Loading map pins...</div>
            ) : (
              <>
                {(data?.mandis || []).slice(0, 10).map((m) => {
                  const active = selectedPin?.kind === 'mandi' && selectedPin.item.marketName === m.marketName;
                  return (
                    <button
                      key={m.marketName}
                      type="button"
                      onClick={() => setSelectedPin({ kind: 'mandi', item: m })}
                      className={`w-full text-left px-4 py-3 transition hover:bg-emerald-50 ${
                        active ? 'bg-emerald-50 border-l-4 border-l-green-800' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <Store className="h-3.5 w-3.5 text-green-700 shrink-0" />
                          {m.marketName}
                        </p>
                        <span className="text-[11px] font-bold text-green-800 shrink-0">
                          ~{m.distanceKm} km
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {m.location.city}, {m.location.state}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">
                          {m.matchedCropPrice
                            ? `${m.matchedCropName}: ₹${m.matchedCropPrice}/kg`
                            : m.crops.map((c) => c.cropName).slice(0, 2).join(', ')}
                        </span>
                        <span className="font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                          Transport: {formatINR(m.estimatedTransportCost)}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {showPartners &&
                  (data?.partners || []).slice(0, 6).map((p) => {
                    const active = selectedPin?.kind === 'partner' && selectedPin.item.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPin({ kind: 'partner', item: p })}
                        className={`w-full text-left px-4 py-3 transition hover:bg-sky-50 ${
                          active ? 'bg-sky-50 border-l-4 border-l-sky-700' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                            {p.name}
                          </p>
                          <span className="text-[11px] font-bold text-sky-800 shrink-0">
                            ~{p.distanceKm} km
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {p.location.city}, {p.location.state}
                          {p.hasExactGps ? ' • Exact GPS' : ''}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 truncate max-w-[140px]">
                            {p.activeItems[0] || p.role}
                          </span>
                          <span className="font-semibold text-sky-900">
                            Est. {formatINR(p.estimatedTransportCost)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
        <strong>Note:</strong> Distances use exact GPS coordinates when shared (1.18× road estimate)
        or district centers otherwise. Transport charges are illustrative estimates until delivery
        arrangements are confirmed.
      </p>
    </div>
  );
}
