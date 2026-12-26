import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Crosshair,
  Maximize2,
  Minimize2,
  Navigation,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
  Star,
  Flag,
} from 'lucide-react';
import { buildGoogleMapsUrl } from '../services/geminiPlanner';

export interface RouteMapStop {
  id: string;
  number: number;
  name: string;
  address?: string;
  neighborhood: string;
  subtitle: string;
  badgeText?: string;
  isCompleted?: boolean;
  lat?: number;
  lng?: number;
}

interface CrawlRouteMapProps {
  stops: RouteMapStop[];
  city: string;
  theme: 'food' | 'golf';
  actionLabel?: string;
  onStopAction?: (stopId: string) => void;
}

const GEOCODE_CACHE_KEY = 'sidequest_geocode_v1';

interface LatLng {
  lat: number;
  lng: number;
}

function readGeoCache(): Record<string, LatLng> {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LatLng>) : {};
  } catch {
    return {};
  }
}

function writeGeoCache(key: string, val: LatLng): void {
  try {
    const store = readGeoCache();
    store[key] = val;
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

async function geocodeStop(stop: RouteMapStop, city: string): Promise<LatLng | null> {
  const queries = [
    stop.address ? `${stop.address}` : '',
    `${stop.name}, ${stop.neighborhood}, ${city}`,
    `${stop.name}, ${city}`,
  ].filter(Boolean);

  const cache = readGeoCache();
  for (const q of queries) {
    const ck = q.toLowerCase().trim();
    if (cache[ck]) return cache[ck];
  }

  for (const q of queries) {
    // Fast OSM-based Photon geocoder first (no strict 1 req/s throttle)
    try {
      const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1`;
      const pRes = await fetch(pUrl, { headers: { Accept: 'application/json' } });
      if (pRes.ok) {
        const pData = (await pRes.json()) as {
          features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
        };
        const coords = pData?.features?.[0]?.geometry?.coordinates;
        if (coords && Number.isFinite(coords[1]) && Number.isFinite(coords[0])) {
          const pt = { lat: coords[1], lng: coords[0] };
          writeGeoCache(q.toLowerCase().trim(), pt);
          return pt;
        }
      }
    } catch {
      // fall through to Nominatim
    }

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) continue;
      const rows = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      const first = rows?.[0];
      const lat = Number(first?.lat);
      const lng = Number(first?.lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const pt = { lat, lng };
        writeGeoCache(q.toLowerCase().trim(), pt);
        return pt;
      }
    } catch {
      // try next query
    }
  }
  return null;
}

function makePinIcon(
  num: number,
  theme: 'food' | 'golf',
  isSelected: boolean,
  isCompleted: boolean
): L.DivIcon {
  const cls = [
    'sq-map-pin',
    `sq-map-pin-${theme}`,
    isCompleted ? 'is-done' : '',
    isSelected ? 'is-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return L.divIcon({
    className: 'sq-map-pin-wrap',
    html: `<div class="${cls}"><span>${num}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

export const CrawlRouteMap: React.FC<CrawlRouteMapProps> = ({
  stops,
  city,
  theme,
  actionLabel,
  onStopAction,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  const [coordsById, setCoordsById] = useState<Record<string, LatLng>>({});
  const [selectedId, setSelectedId] = useState<string | null>(stops[0]?.id || null);
  const [expanded, setExpanded] = useState(false);
  const [locating, setLocating] = useState(false);
  const [routeMeta, setRouteMeta] = useState<{ miles: number; mins: number } | null>(null);
  const [resolving, setResolving] = useState(false);

  // Sync selectedId when stops change
  useEffect(() => {
    if (!stops.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !stops.some((s) => s.id === selectedId)) {
      setSelectedId(stops[0].id);
    }
  }, [stops, selectedId]);

  // Resolve coordinates (use Gemini lat/lng first, geocode fallback for any missing)
  const stopsSig = useMemo(
    () => stops.map((s) => `${s.id}:${s.name}:${s.address || ''}:${s.lat ?? ''}:${s.lng ?? ''}`).join('|'),
    [stops]
  );

  useEffect(() => {
    let cancelled = false;
    const initial: Record<string, LatLng> = {};
    const missing: RouteMapStop[] = [];
    for (const s of stops) {
      if (
        typeof s.lat === 'number' &&
        typeof s.lng === 'number' &&
        Number.isFinite(s.lat) &&
        Number.isFinite(s.lng) &&
        (s.lat !== 0 || s.lng !== 0)
      ) {
        initial[s.id] = { lat: s.lat, lng: s.lng };
      } else {
        missing.push(s);
      }
    }
    setCoordsById(initial);

    if (!missing.length) {
      setResolving(false);
      return;
    }

    setResolving(true);
    (async () => {
      const results = await Promise.all(
        missing.map(async (s) => ({ id: s.id, pt: await geocodeStop(s, city) }))
      );
      if (cancelled) return;
      const next = { ...initial };
      for (const r of results) {
        if (r.pt) next[r.id] = r.pt;
      }
      setCoordsById(next);
      setResolving(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [stopsSig, city]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [40.7306, -73.997],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
      routeLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Recalculate size on expand/collapse
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);
    return () => clearTimeout(timer);
  }, [expanded]);

  const orderedPoints = useMemo(
    () =>
      stops
        .map((s) => ({ stop: s, pt: coordsById[s.id] }))
        .filter((x): x is { stop: RouteMapStop; pt: LatLng } => Boolean(x.pt)),
    [stops, coordsById]
  );

  // Sync markers + walking polyline whenever coordinates or selection change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    orderedPoints.forEach(({ stop, pt }) => {
      const isSelected = stop.id === selectedId;
      const marker = L.marker([pt.lat, pt.lng], {
        icon: makePinIcon(stop.number, theme, isSelected, Boolean(stop.isCompleted)),
        zIndexOffset: isSelected ? 500 : stop.number * 10,
      }).addTo(map);

      marker.on('click', () => {
        setSelectedId(stop.id);
        map.panTo([pt.lat, pt.lng], { animate: true, duration: 0.35 });
      });

      markersRef.current.set(stop.id, marker);
    });
  }, [orderedPoints, selectedId, theme]);

  // Fit bounds + fetch real street-level walking route via OSRM
  const pointsSig = useMemo(
    () => orderedPoints.map((x) => `${x.pt.lat.toFixed(5)},${x.pt.lng.toFixed(5)}`).join(';'),
    [orderedPoints]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !orderedPoints.length) return;

    if (orderedPoints.length === 1) {
      map.setView([orderedPoints[0].pt.lat, orderedPoints[0].pt.lng], 15, { animate: false });
    } else {
      const bounds = L.latLngBounds(orderedPoints.map((x) => [x.pt.lat, x.pt.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: false });
    }

    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }

    if (orderedPoints.length < 2) {
      setRouteMeta(null);
      return;
    }

    const lineColor = theme === 'golf' ? '#0b4a2b' : '#1b1714';
    // Immediate dashed fallback line while OSRM street route loads
    const fallbackCoords = orderedPoints.map((x) => [x.pt.lat, x.pt.lng] as [number, number]);
    const fallbackLine = L.polyline(fallbackCoords, {
      color: lineColor,
      weight: 3.5,
      opacity: 0.72,
      dashArray: '7 7',
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);
    routeLayerRef.current = fallbackLine;

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const osrmCoords = orderedPoints.map((x) => `${x.pt.lng},${x.pt.lat}`).join(';');
    fetch(
      `https://router.project-osrm.org/route/v1/foot/${osrmCoords}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.routes?.[0]?.geometry?.coordinates?.length) return;
        const route = data.routes[0];
        const latLngs = route.geometry.coordinates.map(
          (c: [number, number]) => [c[1], c[0]] as [number, number]
        );
        if (routeLayerRef.current) routeLayerRef.current.remove();
        const streetLine = L.polyline(latLngs, {
          color: lineColor,
          weight: 4,
          opacity: 0.88,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(map);
        routeLayerRef.current = streetLine;
        const miles = Math.round((Number(route.distance || 0) / 1609.34) * 10) / 10;
        // Real human walking pace (~3.0 mph = 20 min/mi), since public OSRM demo uses driving speeds
        const mins = Math.max(1, Math.round((Number(route.distance || 0) / 1609.34) * 20));
        setRouteMeta({ miles, mins });
      })
      .catch(() => {
        // keep clean dashed fallback polyline
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [pointsSig, theme]);

  const handleFitRoute = () => {
    const map = mapRef.current;
    if (!map || !orderedPoints.length) return;
    if (orderedPoints.length === 1) {
      map.flyTo([orderedPoints[0].pt.lat, orderedPoints[0].pt.lng], 15, { duration: 0.4 });
      return;
    }
    const bounds = L.latLngBounds(orderedPoints.map((x) => [x.pt.lat, x.pt.lng] as [number, number]));
    map.flyToBounds(bounds, { padding: [36, 36], maxZoom: 16, duration: 0.45 });
  };

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        if (userMarkerRef.current) userMarkerRef.current.remove();
        userMarkerRef.current = L.circleMarker([latitude, longitude], {
          radius: 8,
          color: '#ffffff',
          weight: 3,
          fillColor: '#2563eb',
          fillOpacity: 1,
        }).addTo(map);
        map.flyTo([latitude, longitude], 15, { duration: 0.5 });
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const selectedIdx = stops.findIndex((s) => s.id === selectedId);
  const selectedStop = selectedIdx >= 0 ? stops[selectedIdx] : stops[0] || null;

  const stepSelection = (delta: number) => {
    if (!stops.length) return;
    const nextIdx = (selectedIdx + delta + stops.length) % stops.length;
    const nextStop = stops[nextIdx];
    setSelectedId(nextStop.id);
    const pt = coordsById[nextStop.id];
    if (pt && mapRef.current) {
      mapRef.current.panTo([pt.lat, pt.lng], { animate: true, duration: 0.35 });
    }
  };

  if (!stops.length) return null;

  return (
    <div className={`sq-route-map-shell sq-route-map-${theme} ${expanded ? 'is-expanded' : ''}`}>
      <div className="sq-route-map-topbar">
        <div className="sq-route-map-meta">
          <span className="sq-route-map-dot" />
          <span>
            {orderedPoints.length}/{stops.length} pinned
            {routeMeta ? ` · ${routeMeta.miles} mi (~${routeMeta.mins} min walk)` : resolving ? ' · locating...' : ''}
          </span>
        </div>
        <div className="sq-route-map-controls">
          <button
            type="button"
            className="sq-map-ctrl-btn"
            aria-label="Locate me"
            title="My location"
            onClick={handleLocateMe}
            disabled={locating}
          >
            <LocateFixed size={14} />
          </button>
          <button
            type="button"
            className="sq-map-ctrl-btn"
            aria-label="Fit entire route"
            title="Fit route"
            onClick={handleFitRoute}
          >
            <Crosshair size={14} />
          </button>
          <button
            type="button"
            className="sq-map-ctrl-btn"
            aria-label={expanded ? 'Collapse map' : 'Expand map'}
            title={expanded ? 'Collapse' : 'Expand'}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      <div className="sq-route-map-stage">
        <div ref={mapElRef} className="sq-route-map-canvas" />
      </div>

      {selectedStop && (
        <div className="sq-route-map-card">
          <div className="sq-route-map-card-top">
            <div className="sq-route-map-card-num mono">#{selectedStop.number}</div>
            <div className="sq-route-map-card-info">
              <div className="sq-route-map-card-title">{selectedStop.name}</div>
              <div className="sq-route-map-card-sub">
                {selectedStop.address
                  ? `${selectedStop.address} · ${selectedStop.neighborhood}`
                  : selectedStop.neighborhood}
              </div>
              <div className="sq-route-map-card-order">{selectedStop.subtitle}</div>
            </div>
            {selectedStop.badgeText && (
              <div className="sq-route-map-card-badge mono">{selectedStop.badgeText}</div>
            )}
          </div>

          <div className="sq-route-map-card-actions">
            <div className="sq-route-map-steppers">
              <button
                type="button"
                className="sq-map-step-btn"
                aria-label="Previous stop"
                onClick={() => stepSelection(-1)}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="sq-map-step-btn"
                aria-label="Next stop"
                onClick={() => stepSelection(1)}
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <a
              className="sq-map-action-btn sq-map-dir-btn"
              href={buildGoogleMapsUrl(selectedStop.name, selectedStop.address, selectedStop.neighborhood, city)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={13} />
              <span>Directions</span>
            </a>

            {onStopAction && (
              <button
                type="button"
                className="sq-map-action-btn sq-map-primary-btn"
                onClick={() => onStopAction(selectedStop.id)}
              >
                {theme === 'golf' ? <Flag size={13} /> : <Star size={13} />}
                <span>{actionLabel || 'Rate'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
