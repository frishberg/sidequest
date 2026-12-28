export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface RouteMeasurement {
  miles: number;
  durationSeconds?: number;
}

export interface RouteLeg {
  mode: 'walk' | 'transit' | 'drive';
  miles: number;
  mins: number;
}

export function routeMedianPoint(points: Array<RoutePoint | null>): RoutePoint | null;
export function chooseRouteTravelMode(mode: string | undefined, points: Array<RoutePoint | null>): 'walk_transit' | 'drive';
export function haversineMiles(a: RoutePoint, b: RoutePoint): number;
export function buildRouteLegs(
  points: Array<RoutePoint | null>,
  measurements: Array<RouteMeasurement | null>,
  travelMode: 'walk_transit' | 'drive'
): { legs: Array<RouteLeg | null>; totalMiles: number; totalMins: number };
export function formatRouteLeg(leg: RouteLeg): string;
