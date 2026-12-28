import { useEffect, useState } from 'react';
import {
  buildRouteLegs,
  type RouteLeg,
  type RouteMeasurement,
  type RoutePoint,
} from './routeLegMath.mjs';

type TravelMode = 'walk_transit' | 'drive';

const routeCache = new Map<string, Promise<Array<RouteMeasurement | null>>>();

async function getMeasurements(points: Array<RoutePoint | null>, travelMode: TravelMode) {
  const profile = travelMode === 'drive' ? 'driving' : 'foot';
  return Promise.all(
    points.slice(0, -1).map(async (from, index) => {
      const to = points[index + 1];
      if (!from || !to) return null;
      try {
        const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`;
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/${profile}/${coordinates}?overview=false`
        );
        if (!response.ok) return null;
        const data = await response.json();
        const leg = data?.routes?.[0]?.legs?.[0];
        const distance = Number(leg?.distance);
        const duration = Number(leg?.duration);
        return Number.isFinite(distance)
          ? { miles: distance / 1609.34, ...(Number.isFinite(duration) ? { durationSeconds: duration } : {}) }
          : null;
      } catch {
        return null;
      }
    })
  );
}

export function useRouteLegs(points: Array<RoutePoint | null>, travelMode: TravelMode = 'walk_transit') {
  const signature = JSON.stringify([travelMode, points]);
  const [state, setState] = useState<{
    signature: string;
    result: { legs: Array<RouteLeg | null>; totalMiles: number; totalMins: number };
  }>(() => ({ signature, result: buildRouteLegs(points, [], travelMode) }));

  useEffect(() => {
    let active = true;
    let request = routeCache.get(signature);
    if (!request) {
      request = getMeasurements(points, travelMode);
      routeCache.set(signature, request);
    }
    void request.then((measurements) => {
      if (active) setState({ signature, result: buildRouteLegs(points, measurements, travelMode) });
    });
    return () => {
      active = false;
    };
  }, [signature, travelMode]);

  return state.signature === signature ? state.result : buildRouteLegs(points, [], travelMode);
}
