import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteLegs, chooseRouteTravelMode } from './routeLegMath.mjs';

test('forces walk/transit when the median stop is inside the NYC five-borough bounds', () => {
  assert.equal(
    chooseRouteTravelMode('drive', [
      { lat: 40.71, lng: -74.0 },
      { lat: 40.75, lng: -73.95 },
      { lat: 40.8, lng: -73.9 },
    ]),
    'walk_transit'
  );
});

test('defaults missing travel mode to walk/transit and preserves suburban drive mode', () => {
  assert.equal(chooseRouteTravelMode(undefined, [{ lat: 41.03, lng: -73.76 }]), 'walk_transit');
  assert.equal(chooseRouteTravelMode('drive', [{ lat: 41.03, lng: -73.76 }]), 'drive');
});

test('11.8 miles of walking across short legs uses a realistic walking duration', () => {
  const points = Array.from({ length: 11 }, (_, index) => ({ lat: 40 + index * 0.001, lng: -73.9 }));
  const measurements = [...Array(9).fill({ miles: 1.2 }), { miles: 1 }];
  const result = buildRouteLegs(points, measurements, 'walk_transit');
  assert.equal(result.totalMiles, 11.8);
  assert.equal(result.totalMins, 236);
  assert.notEqual(result.totalMins, 50);
});

test('a long walk-transit leg is classified as transit and a drive uses OSRM duration plus parking', () => {
  const points = [{ lat: 41, lng: -74 }, { lat: 41.03, lng: -74 }];
  assert.deepEqual(buildRouteLegs(points, [{ miles: 2 }], 'walk_transit').legs[0], {
    mode: 'transit',
    miles: 2,
    mins: 14,
  });
  assert.deepEqual(buildRouteLegs(points, [{ miles: 2, durationSeconds: 600 }], 'drive').legs[0], {
    mode: 'drive',
    miles: 2,
    mins: 15,
  });
});
