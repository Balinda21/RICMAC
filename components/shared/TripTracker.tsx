'use client';

import { useEffect, useRef } from 'react';
import { LocationUpdate, Trip } from '@/lib/types';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/format';
import { MapPin, Clock, Navigation, CheckCircle2, AlertTriangle, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ─── Geo coords for known East African checkpoints ──────────────── */
const GEO: Record<string, [number, number]> = {
  // Tanzania
  'dar es salaam': [-6.7924, 39.2083],
  'dar': [-6.7924, 39.2083],
  'dsmn': [-6.7924, 39.2083],
  'kurasini': [-6.8317, 39.2917],
  // Kenya
  'mombasa': [-4.0435, 39.6682],
  'nairobi': [-1.2921, 36.8219],
  'nakuru': [-0.3031, 36.0800],
  'kisumu': [-0.1022, 34.7617],
  'busia': [0.4618, 34.0900],
  'busia border': [0.4618, 34.0900],
  'eldoret': [0.5143, 35.2698],
  'thika': [-1.0332, 37.0693],
  // Uganda
  'kampala': [0.3476, 32.5825],
  'jinja': [0.4244, 33.2041],
  'masaka': [-0.3399, 31.7338],
  'mbarara': [-0.6100, 30.6545],
  // Rwanda
  'katuna': [-1.0021, 29.6906],
  'katuna border': [-1.0021, 29.6906],
  'kabale': [-1.2503, 29.9892],
  'musanze': [-1.4988, 29.6347],
  'ruhengeri': [-1.4988, 29.6347],
  'muhanga': [-2.0804, 29.7539],
  'kigali': [-1.9441, 30.0619],
  'gasabo': [-1.9200, 30.1100],
  'nyarugenge': [-1.9500, 30.0600],
  'rubavu': [-1.6827, 29.2503],
};

function getCoordsLocal(location: string): [number, number] | null {
  const lower = location.toLowerCase();
  for (const [key, coords] of Object.entries(GEO)) {
    if (lower.includes(key)) return coords;
  }
  return null;
}

const GEOCODE_CACHE_KEY = 'ricmac:geocode:v1';

function loadGeocodeCache(): Record<string, [number, number]> {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(GEOCODE_CACHE_KEY) ?? '{}'); }
  catch { return {}; }
}

function saveGeocodeCache(cache: Record<string, [number, number]>) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache)); }
  catch { /* quota */ }
}

async function geocodeRemote(location: string): Promise<[number, number] | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
    if (!res.ok) return null;
    const data = await res.json() as Array<{ lat: string; lon: string }>;
    if (!data.length) return null;
    const lat = Number(data[0].lat);
    const lon = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return [lat, lon];
  } catch { return null; }
}

async function getCoords(location: string): Promise<[number, number] | null> {
  // 1. Static dict — instant, no network
  const local = getCoordsLocal(location);
  if (local) return local;
  // 2. localStorage cache
  const cache = loadGeocodeCache();
  const key = location.trim().toLowerCase();
  if (cache[key]) return cache[key];
  // 3. Nominatim
  const remote = await geocodeRemote(location);
  if (remote) {
    cache[key] = remote;
    saveGeocodeCache(cache);
  }
  return remote;
}

const STATUS_DOT: Record<string, string> = {
  ON_ROUTE:  'bg-blue-500',
  DELAYED:   'bg-amber-400',
  ARRIVED:   'bg-emerald-500',
  BREAKDOWN: 'bg-brand-500',
};
const STATUS_ICON: Record<string, React.ElementType> = {
  ON_ROUTE:  Navigation,
  DELAYED:   AlertTriangle,
  ARRIVED:   CheckCircle2,
  BREAKDOWN: AlertTriangle,
};

/* ─── Map component (dynamically loaded) ─────────────────────────── */
function TrackMap({ updates, loadingLocation }: {
  updates: LocationUpdate[];
  loadingLocation: string;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<unknown>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    let cancelled = false;

    (async () => {
      const originLabel = loadingLocation.replace(/_/g, ' ');
      const ordered = [...updates].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

      // Resolve coords (static dict → cache → Nominatim) in parallel
      const [originCoords, ...updateCoords] = await Promise.all([
        getCoords(originLabel),
        ...ordered.map((u) => getCoords(u.location)),
      ]);
      if (cancelled) return;

      const points: { coords: [number, number]; label: string; status?: string; isOrigin?: boolean }[] = [];
      if (originCoords) points.push({ coords: originCoords, label: originLabel, isOrigin: true });
      ordered.forEach((u, i) => {
        const c = updateCoords[i];
        if (c) points.push({ coords: c, label: u.location, status: u.status });
      });

      if (points.length === 0) return;

      // Dynamic import to avoid SSR issues
      const L = await import('leaflet');
      if (cancelled || !mapRef.current || mapInstance.current) return;

      // Fix default icon path (Next.js asset handling)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const center = points[points.length - 1].coords;
      const map = L.map(mapRef.current!, { zoomControl: true, scrollWheelZoom: false });
      mapInstance.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 18,
      }).addTo(map);

      // Draw route polyline
      if (points.length > 1) {
        L.polyline(points.map(p => p.coords), {
          color: '#DC2626',
          weight: 3,
          opacity: 0.8,
          dashArray: '6 4',
        }).addTo(map);
      }

      // Markers
      points.forEach((p, i) => {
        const isLast = i === points.length - 1;
        const isFirst = i === 0;
        const color = p.isOrigin ? '#64748b' : p.status === 'ARRIVED' ? '#10b981' : p.status === 'DELAYED' ? '#f59e0b' : p.status === 'BREAKDOWN' ? '#ef4444' : '#DC2626';
        const size = isLast ? 18 : 12;

        const icon = L.divIcon({
          html: `<div style="
            width:${size}px;height:${size}px;border-radius:50%;
            background:${color};border:2.5px solid white;
            box-shadow:0 2px 8px rgba(0,0,0,0.25);
            ${isLast ? 'box-shadow:0 0 0 4px rgba(220,38,38,0.2),0 2px 8px rgba(0,0,0,0.25);' : ''}
          "></div>`,
          className: '',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        L.marker(p.coords, { icon })
          .addTo(map)
          .bindPopup(`<strong>${p.label}</strong>${p.status ? `<br/><span style="color:${color}">${p.status.replace(/_/g, ' ')}</span>` : ''}`, { closeButton: false });
      });

      // Fit bounds
      const bounds = L.latLngBounds(points.map(p => p.coords));
      map.fitBounds(bounds, { padding: [40, 40] });
    })();

    return () => {
      cancelled = true;
      if (mapInstance.current) {
        (mapInstance.current as { remove: () => void }).remove();
        mapInstance.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={mapRef}
      className="w-full h-full rounded-2xl overflow-hidden"
      style={{ minHeight: 320 }}
    />
  );
}

/* ─── Main TripTracker component ─────────────────────────────────── */
export function TripTracker({ trip }: { trip: Trip }) {
  const updates = trip.locationUpdates ?? [];
  const ordered = [...updates].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Always render map container when there are location updates — Nominatim geocodes free-text on demand
  const hasMap = updates.length > 0 || !!trip.loadingLocation;

  // Progress steps
  const steps: { label: string; status: Trip['status'] }[] = [
    { label: 'Assigned', status: 'ASSIGNED' },
    { label: 'In Transit', status: 'IN_TRANSIT' },
    { label: 'Delivered', status: 'DELIVERED' },
    { label: 'Closed', status: 'CLOSED' },
  ];
  const stepIndex = steps.findIndex(s => s.status === trip.status);

  return (
    <div className="space-y-4">
      {/* ── Progress bar ── */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-6 py-5">
        <div className="flex items-center justify-between relative">
          {/* connector line */}
          <div className="absolute left-0 right-0 top-[14px] h-0.5 bg-slate-100 dark:bg-white/[0.06] mx-8" />
          <div
            className="absolute left-0 top-[14px] h-0.5 bg-brand-500 mx-8 transition-all duration-500"
            style={{ width: `${(stepIndex / (steps.length - 1)) * 100}%` }}
          />
          {steps.map((step, i) => {
            const done = i <= stepIndex;
            const active = i === stepIndex;
            return (
              <div key={step.status} className="flex flex-col items-center gap-2 relative z-10">
                <div className={cn(
                  'w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all',
                  done ? 'bg-brand-500 border-red-600' : 'bg-white dark:bg-gray-800 border-slate-200 dark:border-white/[0.08]',
                  active && 'ring-4 ring-red-100',
                )}>
                  {done ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <div className="w-2 h-2 rounded-full bg-slate-300" />}
                </div>
                <p className={cn('text-[11px] font-bold', done ? 'text-brand-600 dark:text-brand-300' : 'text-slate-400 dark:text-gray-500')}>{step.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Map + Timeline ── */}
      <div className={cn('grid gap-4', hasMap ? 'grid-cols-1 lg:grid-cols-5' : 'grid-cols-1')}>

        {/* Map */}
        {hasMap && (
          <div className="lg:col-span-3 isolate relative z-0 bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden" style={{ minHeight: 380 }}>
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-50 dark:border-white/[0.04]">
              <div className="w-7 h-7 rounded-xl bg-blue-50 dark:bg-blue-500/[0.12] flex items-center justify-center">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-gray-100">Live Route</p>
              {ordered[0] && (
                <span className="ml-auto text-[11px] text-slate-400 dark:text-gray-500 font-medium">
                  Last: {ordered[0].location}
                </span>
              )}
            </div>
            <div className="p-3 h-[calc(100%-56px)]">
              <TrackMap updates={updates} loadingLocation={trip.loadingLocation?.replace(/_/g, ' ') ?? ''} />
            </div>
          </div>
        )}

        {/* Timeline */}
        <div className={cn('bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden', hasMap ? 'lg:col-span-2' : '')}>
          <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-50 dark:border-white/[0.04]">
            <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center">
              <Navigation className="w-3.5 h-3.5 text-slate-500 dark:text-gray-400" />
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-gray-100">Location Timeline</p>
            <span className="ml-auto text-[11px] text-slate-400 dark:text-gray-500 font-semibold">{updates.length} update{updates.length !== 1 ? 's' : ''}</span>
          </div>

          {!ordered.length ? (
            <div className="py-14 text-center px-6">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-3">
                <Truck className="w-5 h-5 text-slate-400 dark:text-gray-500" />
              </div>
              <p className="text-sm font-semibold text-slate-500 dark:text-gray-400">No updates yet</p>
              <p className="text-xs text-slate-400 dark:text-gray-500 mt-1">Updates appear here as cargo moves</p>
            </div>
          ) : (
            <div className="overflow-y-auto" style={{ maxHeight: 400 }}>
              <div className="px-4 py-3 relative">
                <div className="absolute left-[27px] top-3 bottom-3 w-px bg-slate-100 dark:bg-white/[0.06]" />
                <div className="space-y-1">
                  {ordered.map((loc, i) => {
                    const Icon = STATUS_ICON[loc.status] ?? MapPin;
                    const dot = STATUS_DOT[loc.status] ?? 'bg-slate-400';
                    const isLatest = i === 0;
                    return (
                      <div key={loc.id} className="relative flex gap-3 pl-7 py-2.5">
                        {/* dot */}
                        <div className={cn(
                          'absolute left-[18px] top-[14px] w-[10px] h-[10px] rounded-full border-2 border-white shadow-sm z-10',
                          dot,
                          isLatest && 'ring-2 ring-offset-1 ring-red-200 w-[12px] h-[12px] left-[17px]',
                        )} />
                        <div className={cn(
                          'flex-1 rounded-xl border px-3.5 py-2.5 transition-colors',
                          isLatest ? 'bg-brand-50/40 border-brand-100 dark:border-brand-500/[0.2]' : 'bg-slate-50/50 border-slate-100 dark:border-white/[0.06]',
                        )}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Icon className={cn('w-3.5 h-3.5 shrink-0', isLatest ? 'text-brand-500' : 'text-slate-400 dark:text-gray-500')} />
                              <span className={cn('text-sm font-bold', isLatest ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-gray-200')}>
                                {loc.location}
                              </span>
                              {isLatest && (
                                <span className="text-[10px] font-bold bg-brand-500 text-white px-1.5 py-0.5 rounded-full">LATEST</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <StatusBadge status={loc.status} />
                            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 dark:text-gray-500 bg-white dark:bg-gray-800 border border-slate-200 dark:border-white/[0.08] px-2 py-0.5 rounded-full">
                              {loc.updateType}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-gray-500 font-medium flex items-center gap-0.5 ml-auto">
                              <Clock className="w-3 h-3" /> {formatDateTime(loc.createdAt)}
                            </span>
                          </div>
                          {loc.notes && (
                            <p className="text-xs text-slate-500 dark:text-gray-400 mt-1.5 leading-relaxed italic">"{loc.notes}"</p>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Origin pin */}
                  <div className="relative flex gap-3 pl-7 py-2.5">
                    <div className="absolute left-[18px] top-[14px] w-[10px] h-[10px] rounded-full border-2 border-white bg-slate-300 shadow-sm z-10" />
                    <div className="flex-1 rounded-xl border border-slate-100 dark:border-white/[0.06] bg-slate-50/30 px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-gray-500 shrink-0" />
                        <span className="text-sm font-semibold text-slate-500 dark:text-gray-400">
                          {trip.loadingLocation?.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 dark:text-gray-500 ml-1">ORIGIN</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
