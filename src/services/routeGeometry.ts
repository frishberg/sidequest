export interface RoutePoint {
  lat: number;
  lng: number;
}

export function distanceKm(a: RoutePoint, b: RoutePoint): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRad(b.lat - a.lat);
  const deltaLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function medianPoint(points: RoutePoint[]): RoutePoint | null {
  if (!points.length) return null;
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  return {
    lat: median(points.map((point) => point.lat)),
    lng: median(points.map((point) => point.lng)),
  };
}

export function outlierIds(
  pointsById: Record<string, RoutePoint>,
  maxDistanceKm = 6
): string[] {
  const center = medianPoint(Object.values(pointsById));
  if (!center) return [];
  return Object.entries(pointsById)
    .filter(([, point]) => distanceKm(point, center) > maxDistanceKm)
    .map(([id]) => id);
}

export function isReasonableRouteDistance(
  routeDistanceMeters: number,
  points: RoutePoint[],
  maxRatio = 1.8
): boolean {
  if (!Number.isFinite(routeDistanceMeters) || routeDistanceMeters <= 0 || points.length < 2) return false;
  const straightDistanceMeters =
    points.slice(1).reduce((total, point, index) => total + distanceKm(points[index], point), 0) * 1000;
  return straightDistanceMeters > 0 && routeDistanceMeters <= straightDistanceMeters * maxRatio;
}
