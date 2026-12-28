const NYC_BOUNDS = { minLat: 40.49, maxLat: 40.92, minLng: -74.26, maxLng: -73.7 };

export function routeMedianPoint(points) {
  const valid = points.filter((point) => point && Number.isFinite(point.lat) && Number.isFinite(point.lng));
  if (!valid.length) return null;
  const median = (values) => {
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  return { lat: median(valid.map((point) => point.lat)), lng: median(valid.map((point) => point.lng)) };
}

export function chooseRouteTravelMode(mode, points) {
  const median = routeMedianPoint(points);
  if (
    median &&
    median.lat >= NYC_BOUNDS.minLat &&
    median.lat <= NYC_BOUNDS.maxLat &&
    median.lng >= NYC_BOUNDS.minLng &&
    median.lng <= NYC_BOUNDS.maxLng
  ) {
    return 'walk_transit';
  }
  return mode === 'drive' ? 'drive' : 'walk_transit';
}

export function haversineMiles(a, b) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const lat1 = radians(a.lat);
  const lat2 = radians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildRouteLegs(points, measurements, travelMode) {
  const legs = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    if (!from || !to) {
      legs.push(null);
      continue;
    }
    const measured = measurements[index];
    const miles = Math.round(((measured?.miles ?? haversineMiles(from, to) * 1.3) + Number.EPSILON) * 10) / 10;
    const mode =
      travelMode === 'drive'
        ? miles <= 0.4 ? 'walk' : 'drive'
        : miles <= 1.2 ? 'walk' : 'transit';
    const mins =
      mode === 'walk'
        ? Math.max(1, Math.round(miles * 20))
        : mode === 'transit'
          ? Math.round(6 + miles * 4)
          : measured?.durationSeconds != null
            ? Math.round((measured.durationSeconds / 60) * 1.2 + 3)
            : Math.round(miles * 3 + 3);
    legs.push({ mode, miles, mins });
  }
  const routeLegs = legs.filter(Boolean);
  return {
    legs,
    totalMiles: Math.round(routeLegs.reduce((sum, leg) => sum + leg.miles, 0) * 10) / 10,
    totalMins: routeLegs.reduce((sum, leg) => sum + leg.mins, 0),
  };
}

export function formatRouteLeg(leg) {
  if (leg.mode === 'transit') return `~${leg.mins} min transit`;
  return `${leg.mins} min ${leg.mode}`;
}
