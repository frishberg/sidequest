import React, { Suspense, lazy } from 'react';
import type { CrawlRouteMapProps } from './CrawlRouteMap';

const LazyMap = lazy(() => import('./CrawlRouteMap').then((m) => ({ default: m.CrawlRouteMap })));

const RouteMapView: React.FC<CrawlRouteMapProps> = (props) => (
  <Suspense
    fallback={
      <div
        className={`sq-route-map-shell sq-route-map-${props.theme} ${props.compact ? 'is-compact' : ''}`}
        aria-busy="true"
      >
        <div className="sq-route-map-stage" />
      </div>
    }
  >
    <LazyMap {...props} />
  </Suspense>
);

export const CrawlRouteMap = React.memo(RouteMapView, (a, b) =>
  a.city === b.city && a.theme === b.theme && a.actionLabel === b.actionLabel &&
  a.travelMode === b.travelMode &&
  a.selectedStopId === b.selectedStopId && a.compact === b.compact &&
  a.stops.length === b.stops.length && a.stops.every((stop, i) => {
    const next = b.stops[i];
    return stop.id === next.id && stop.number === next.number && stop.name === next.name &&
      stop.address === next.address && stop.neighborhood === next.neighborhood &&
      stop.subtitle === next.subtitle && stop.badgeText === next.badgeText &&
      stop.isCompleted === next.isCompleted && stop.lat === next.lat && stop.lng === next.lng;
  })
);
