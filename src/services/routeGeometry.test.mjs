import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceKm, isReasonableRouteDistance, outlierIds } from './routeGeometry.ts';

test('finds pins more than six kilometers from the route median', () => {
  const points = {
    one: { lat: 40.73, lng: -74.0 },
    two: { lat: 40.72, lng: -73.99 },
    three: { lat: 40.71, lng: -73.98 },
    four: { lat: 40.73, lng: -73.99 },
    outlier: { lat: 40.72, lng: -73.88 },
  };

  assert.deepEqual(outlierIds(points), ['outlier']);
});

test('rejects OSRM routes that detour beyond 1.8 times straight-line legs', () => {
  const points = [
    { lat: 40.73, lng: -74.0 },
    { lat: 40.72, lng: -73.99 },
    { lat: 40.71, lng: -73.98 },
  ];
  const directMeters = points
    .slice(1)
    .reduce((total, point, index) => total + distanceKm(points[index], point), 0) * 1000;

  assert.equal(isReasonableRouteDistance(directMeters * 1.8, points), true);
  assert.equal(isReasonableRouteDistance(directMeters * 1.9, points), false);
});
