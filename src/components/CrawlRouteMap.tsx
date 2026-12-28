import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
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
import {
  distanceKm,
  isReasonableRouteDistance,
  medianPoint,
  outlierIds,
} from '../services/routeGeometry';
import { useClosingTransition } from '../hooks/useClosingTransition';
import { useRouteLegs } from '../hooks/useRouteLegs';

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

export interface CrawlRouteMapProps {
  stops: RouteMapStop[];
  city: string;
  theme: 'food' | 'golf';
  travelMode?: 'walk_transit' | 'drive';
  actionLabel?: string;
  onStopAction?: (stopId: string) => void;
  selectedStopId?: string;
  onSelectedStopChange?: (stopId: string) => void;
  compact?: boolean;
}

const GEOCODE_CACHE_KEY = 'sidequest_geocode_v2';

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

const MAX_STOP_SPREAD_KM = 6;

async function lookupPhoton(q: string, near?: LatLng | null): Promise<LatLng | null> {
  try {
    const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : '';
    const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1${bias}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: Array<{ geometry?: { coordinates?: [number, number] } }> };
    const c = data?.features?.[0]?.geometry?.coordinates;
    return c && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { lat: c[1], lng: c[0] } : null;
  } catch {
    return null;
  }
}

async function lookupNominatim(q: string): Promise<LatLng | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    const lat = Number(rows?.[0]?.lat);
    const lng = Number(rows?.[0]?.lon);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}

// Geocode with full neighborhood/city context; when `near` is known, reject matches in the wrong town
async function geocodeStop(stop: RouteMapStop, city: string, near?: LatLng | null): Promise<LatLng | null> {
  const addr = (stop.address || '').trim();
  const queries = [
    addr ? `${addr}, ${stop.neighborhood}, ${city}` : '',
    addr ? `${stop.name}, ${addr}, ${city}` : '',
    `${stop.name}, ${stop.neighborhood}, ${city}`,
    `${stop.name}, ${city}`,
  ].filter(Boolean);
  const accept = (pt: LatLng | null) => Boolean(pt && (!near || distanceKm(pt, near) <= MAX_STOP_SPREAD_KM));

  const cache = readGeoCache();
  for (const q of queries) {
    const hit = cache[q.toLowerCase().trim()];
    if (hit && accept(hit)) return hit;
  }

  for (const q of queries) {
    let pt = await lookupPhoton(q, near);
    if (!accept(pt)) pt = await lookupNominatim(q);
    if (pt && accept(pt)) {
      writeGeoCache(q.toLowerCase().trim(), pt);
      return pt;
    }
  }
  return null;
}

const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const ROUTE_SOURCE = 'sq-route';

const THEME_PALETTE = {
  food: { land: '#fbf5e9', water: '#cfe3ea', park: '#e4ecd2', building: '#efe6d6', line: '#1b1714' },
  golf: { land: '#f4f7f2', water: '#cde3e6', park: '#d6e8d0', building: '#e7ece4', line: '#8ecae6' },
} as const;

function makePinEl(num: number, theme: 'food' | 'golf', isSelected: boolean, isCompleted: boolean): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'sq-map-pin-wrap';
  const pin = document.createElement('div');
  pin.className = ['sq-map-pin', `sq-map-pin-${theme}`, isCompleted ? 'is-done' : '', isSelected ? 'is-selected' : '']
    .filter(Boolean)
    .join(' ');
  const label = document.createElement('span');
  label.textContent = String(num);
  pin.appendChild(label);
  el.appendChild(pin);
  return el;
}

function applyThemePalette(map: maplibregl.Map, theme: 'food' | 'golf'): void {
  const pal = THEME_PALETTE[theme];
  const set = (id: string, prop: string, val: string) => {
    if (map.getLayer(id)) map.setPaintProperty(id, prop, val);
  };
  set('background', 'background-color', pal.land);
  set('water', 'fill-color', pal.water);
  set('park', 'fill-color', pal.park);
  set('landcover_wood', 'fill-color', pal.park);
  set('landuse_residential', 'fill-color', pal.land);
  set('building', 'fill-color', pal.building);
  ['label_city', 'label_city_capital', 'label_town', 'label_state', 'label_country_1', 'label_country_2', 'label_country_3'].forEach(
    (id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
    }
  );
}

function routeFeature(coords: Array<[number, number]>) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: coords },
  };
}

export const CrawlRouteMap: React.FC<CrawlRouteMapProps> = ({
  stops,
  city,
  theme,
  travelMode = 'walk_transit',
  actionLabel,
  onStopAction,
  selectedStopId: selectedStopIdProp,
  onSelectedStopChange,
  compact = false,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [coordsById, setCoordsById] = useState<Record<string, LatLng>>({});
  const [selectedIdState, setSelectedIdState] = useState<string | null>(stops[0]?.id || null);
  const selectedId = selectedStopIdProp ?? selectedIdState;
  const setSelectedId = (id: string | null) => {
    setSelectedIdState(id);
    if (id) onSelectedStopChange?.(id);
  };
  const [expanded, setExpanded] = useState(false);
  const [locating, setLocating] = useState(false);
  const routePoints = useMemo(
    () =>
      stops.map((stop) =>
        typeof stop.lat === 'number' && typeof stop.lng === 'number'
          ? { lat: stop.lat, lng: stop.lng }
          : null
      ),
    [stops]
  );
  const routeLegSummary = useRouteLegs(routePoints, travelMode);
  const availableRouteLegs = routeLegSummary.legs.filter(
    (leg): leg is NonNullable<typeof leg> => leg !== null
  );
  const routeModes = new Set(availableRouteLegs.map((leg) => leg.mode));
  const routeModeLabel =
    routeModes.size > 1
      ? 'travel'
      : availableRouteLegs[0]?.mode === 'drive'
        ? 'drive'
        : availableRouteLegs[0]?.mode === 'transit'
          ? 'travel'
          : 'walk';
  const [resolving, setResolving] = useState(false);
  const { closing: expansionClosing, requestClose: closeExpanded } = useClosingTransition(
    () => setExpanded(false),
    120,
    expanded
  );

  useEffect(() => {
    if (!stops.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !stops.some((s) => s.id === selectedId)) {
      setSelectedId(stops[0].id);
    }
  }, [stops, selectedId]);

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
    const initiallyOutlyingIds = new Set(outlierIds(initial, MAX_STOP_SPREAD_KM));
    const initialSafe = { ...initial };
    for (const id of initiallyOutlyingIds) delete initialSafe[id];
    setCoordsById(initialSafe);
    setResolving(true);
    (async () => {
      const known = Object.values(initialSafe);
      const anchor = known.length >= 2 ? medianPoint(known) : null;
      const outlierStops = stops.filter((stop) => initiallyOutlyingIds.has(stop.id));
      const results = await Promise.all(
        [...missing, ...outlierStops].map(async (s) => ({ stop: s, pt: await geocodeStop(s, city, anchor) }))
      );
      if (cancelled) return;
      const next = { ...initialSafe };
      for (const r of results) {
        if (r.pt) next[r.stop.id] = r.pt;
      }
      const center = medianPoint(Object.values(next));
      const stopsById = new Map(stops.map((stop) => [stop.id, stop]));
      const outliers = outlierIds(next, MAX_STOP_SPREAD_KM);
      const fixed = center
        ? await Promise.all(
            outliers.map(async (id) => {
              const stop = stopsById.get(id);
              return { id, pt: stop ? await geocodeStop(stop, city, center) : null };
            })
          )
        : [];
      if (cancelled) return;
      for (const result of fixed) {
        if (result.pt && distanceKm(result.pt, center!) <= MAX_STOP_SPREAD_KM) {
          next[result.id] = result.pt;
        } else {
          delete next[result.id];
        }
      }
      setCoordsById(next);
      setResolving(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsSig, city]);

  // Initialize crisp vector map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const firstStop = stops.find((stop) => typeof stop.lat === 'number' && typeof stop.lng === 'number');
    const map = new maplibregl.Map({
      container: mapElRef.current,
      style: MAP_STYLE_URL,
      center: firstStop ? [firstStop.lng!, firstStop.lat!] : [-73.997, 40.7306],
      zoom: firstStop ? 14 : 13,
      maxZoom: 18,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      cooperativeGestures: true,
      attributionControl: { compact: true },
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();

    map.on('load', () => {
      applyThemePalette(map, theme);
      map.addSource(ROUTE_SOURCE, { type: 'geojson', data: routeFeature([]) });
      map.addLayer({
        id: 'sq-route-casing',
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
      });
      map.addLayer({
        id: 'sq-route-line',
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': THEME_PALETTE[theme].line, 'line-width': 3.5, 'line-opacity': 0.9 },
      });
      mapElRef.current
        ?.querySelector('.maplibregl-ctrl-attrib')
        ?.classList.remove('maplibregl-compact-show');
      setMapReady(true);
      if (!firstStop) {
        void (async () => {
          const center = (await lookupPhoton(city)) || (await lookupNominatim(city));
          if (center) map.easeTo({ center: [center.lng, center.lat], zoom: 12, duration: 0 });
        })();
      }
    });

    mapRef.current = map;
    const markers = markersRef.current;

    return () => {
      markers.forEach((m) => m.remove());
      markers.clear();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Single-finger page scroll stays free inline; full map gestures when expanded
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (expanded) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
    const timer = setTimeout(() => map.resize(), 180);
    return () => clearTimeout(timer);
  }, [expanded]);

  const orderedPoints = useMemo(
    () =>
      stops
        .map((s) => ({ stop: s, pt: coordsById[s.id] }))
        .filter((x): x is { stop: RouteMapStop; pt: LatLng } => Boolean(x.pt)),
    [stops, coordsById]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    orderedPoints.forEach(({ stop, pt }) => {
      const isSelected = stop.id === selectedId;
      const el = makePinEl(stop.number, theme, isSelected, Boolean(stop.isCompleted));
      el.style.zIndex = String(isSelected ? 500 : stop.number);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedId(stop.id);
        map.easeTo({ center: [pt.lng, pt.lat], duration: 350 });
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([pt.lng, pt.lat])
        .addTo(map);
      markersRef.current.set(stop.id, marker);
    });
  }, [orderedPoints, selectedId, theme, mapReady]);

  const pointsSig = useMemo(
    () => orderedPoints.map((x) => `${x.pt.lat.toFixed(5)},${x.pt.lng.toFixed(5)}`).join(';'),
    [orderedPoints]
  );

  const fitToPoints = (animate: boolean) => {
    const map = mapRef.current;
    if (!map || !orderedPoints.length) return;
    if (orderedPoints.length === 1) {
      const { lat, lng } = orderedPoints[0].pt;
      map.easeTo({ center: [lng, lat], zoom: 15, duration: animate ? 450 : 0 });
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    orderedPoints.forEach((x) => bounds.extend([x.pt.lng, x.pt.lat]));
    map.fitBounds(bounds, { padding: 40, maxZoom: 16, duration: animate ? 450 : 0 });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !orderedPoints.length) return;

    fitToPoints(true);

    const src = map.getSource(ROUTE_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (orderedPoints.length < 2) {
      src.setData(routeFeature([]));
      return;
    }

    const straight = orderedPoints.map((x) => [x.pt.lng, x.pt.lat] as [number, number]);
    src.setData(routeFeature(straight));
    map.setPaintProperty('sq-route-line', 'line-dasharray', [2, 2]);

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const osrmCoords = orderedPoints.map((x) => `${x.pt.lng},${x.pt.lat}`).join(';');
    fetch(
      `https://router.project-osrm.org/route/v1/${travelMode === 'drive' ? 'driving' : 'foot'}/${osrmCoords}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.routes?.[0]?.geometry?.coordinates?.length) return;
        const route = data.routes[0];
        const distanceMeters = Number(route.distance);
        if (!isReasonableRouteDistance(distanceMeters, orderedPoints.map((point) => point.pt))) return;
        src.setData(routeFeature(route.geometry.coordinates as Array<[number, number]>));
        map.setPaintProperty('sq-route-line', 'line-dasharray', undefined);
      })
      .catch(() => {
        // keep dashed straight-line fallback
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsSig, mapReady, travelMode]);

  const handleFitRoute = () => fitToPoints(true);

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        userMarkerRef.current?.remove();
        const dot = document.createElement('div');
        dot.className = 'sq-map-user-dot';
        userMarkerRef.current = new maplibregl.Marker({ element: dot })
          .setLngLat([longitude, latitude])
          .addTo(map);
        map.easeTo({ center: [longitude, latitude], zoom: 15, duration: 500 });
      },
      () => setLocating(false),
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
      mapRef.current.easeTo({ center: [pt.lng, pt.lat], duration: 350 });
    }
  };

  if (!stops.length) return null;

  return (
    <div className={`sq-route-map-shell sq-route-map-${theme} ${compact ? 'is-compact' : ''} ${expanded ? 'is-expanded' : ''} ${expansionClosing ? 'is-closing' : ''}`}>
      <div className="sq-route-map-topbar">
        <div className="sq-route-map-meta">
          <span className="sq-route-map-dot" />
          <span className="sq-route-map-count">
            {orderedPoints.length === stops.length && theme !== 'golf'
              ? `${stops.length} stops`
              : `${orderedPoints.length}/${stops.length}`}
          </span>
          <span
            className={`sq-route-map-summary ${
              routeLegSummary.totalMiles || resolving ? 'has-value' : ''
            }`}
          >
            {routeLegSummary.totalMiles
              ? `${routeLegSummary.totalMiles.toFixed(1)} mi · ${routeLegSummary.totalMins >= 60 ? `${Math.floor(routeLegSummary.totalMins / 60)}h ${routeLegSummary.totalMins % 60}m` : `${routeLegSummary.totalMins}m`} ${
                  routeModeLabel
                }`
              : resolving
                ? 'locating...'
                : ''}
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
            onClick={() => expanded ? closeExpanded() : setExpanded(true)}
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
