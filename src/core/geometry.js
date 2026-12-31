// Distances, directions and points along a line. No screen code.
export function decodePolyline(text, precision = 1e6) {
  const points = [];
  let index = 0, lat = 0, lon = 0;
  const next = () => {
    let result = 0, shift = 0, byte;
    do {
      byte = text.charCodeAt(index++) - 63;
      result |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < text.length) {
    lat += next();
    lon += next();
    points.push([lon / precision, lat / precision]);
  }
  return points;
}

const rad = Math.PI / 180;

export function metresBetween(a, b) {
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad);
  const y = (b[1] - a[1]) * rad;
  return Math.hypot(x, y) * 6371000;
}

export function bearingBetween(a, b) {
  const x = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * rad);
  return (Math.atan2(x, b[1] - a[1]) / rad + 360) % 360;
}

// The point some metres away in a direction. Good for short distances.
export function moveBy([lng, lat], bearing, metres) {
  const degrees = metres / 6371000 / rad;
  return [lng + (degrees * Math.sin(bearing * rad)) / Math.cos(lat * rad), lat + degrees * Math.cos(bearing * rad)];
}

export function cumulativeMetres(coords) {
  const out = [0];
  for (let i = 1; i < coords.length; i++) out.push(out[i - 1] + metresBetween(coords[i - 1], coords[i]));
  return out;
}

export function pointAt(coords, cumulative, metres) {
  const total = cumulative[cumulative.length - 1];
  const target = Math.min(Math.max(metres, 0), total);
  let low = 0, high = cumulative.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (cumulative[mid] <= target) low = mid;
    else high = mid;
  }
  const span = cumulative[high] - cumulative[low];
  const t = span ? (target - cumulative[low]) / span : 0;
  const a = coords[low], b = coords[high];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// A short copy of a line, to keep with a finished trip.
export function thinLine(coords, count = 60) {
  const every = Math.max(1, (coords.length - 1) / (count - 1));
  return Array.from({ length: Math.min(count, coords.length) }, (_, i) => coords[Math.round(i * every)].map((n) => Number(n.toFixed(5))));
}

// Where to put a route's label: the spot furthest from every other route.
export function labelPoint(route, others) {
  const along = (r, fractions) => {
    const cumulative = cumulativeMetres(r.coords);
    return fractions.map((f) => pointAt(r.coords, cumulative, cumulative.at(-1) * f));
  };
  const rest = others.flatMap((r) => along(r, Array.from({ length: 41 }, (_, i) => i / 40)));
  let best = null, furthest = -1;
  for (const point of along(route, [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74])) {
    const gap = Math.min(...rest.map((other) => metresBetween(point, other)), 1e6);
    if (gap > furthest) { furthest = gap; best = point; }
  }
  return best;
}
