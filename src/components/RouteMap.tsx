import React, { Suspense, lazy } from 'react';
import type { CrawlRouteMapProps } from './CrawlRouteMap';

const LazyMap = lazy(() => import('./CrawlRouteMap').then((m) => ({ default: m.CrawlRouteMap })));

export const CrawlRouteMap: React.FC<CrawlRouteMapProps> = (props) => (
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
