// Reads coordinates out of text, and makes and opens trip links.
const valid = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

// Accepts "17.43, 78.36" or a full Google Maps link. The place's own pin (!3d…!4d…)
// comes before the map centre (@…), which is only where the map was looking.
export function parseCoordinates(text) {
  const number = '(-?\\d+(?:\\.\\d+)?)';
  let decoded = text.trim();
  try { decoded = decodeURIComponent(decoded); } catch { /* not encoded */ }
  const patterns = [`^${number}\\s*,\\s*${number}$`];
  if (/^https?:\/\//.test(decoded)) patterns.push(`!3d${number}!4d${number}`, `[?&](?:q|query|ll)=${number},\\s*${number}`, `@${number},${number}`);
  for (const pattern of patterns) {
    const match = decoded.match(new RegExp(pattern));
    if (match && valid(Number(match[1]), Number(match[2]))) return [Number(match[2]), Number(match[1])];
  }
  return null;
}

// The trip sits after the # in the link. Browsers never send that part to the website.
export function tripLink(base, { from, to, vehicle }) {
  const text = ({ name, at }) => `${at[1].toFixed(6)},${at[0].toFixed(6)},${name}`;
  const url = new URL(base);
  url.hash = new URLSearchParams({ from: text(from), to: text(to), vehicle });
  return url.href;
}

export function readTrip(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const place = (value) => {
    const [lat, lon, ...name] = (value ?? '').split(',');
    if (!lat || !lon || !valid(Number(lat), Number(lon))) return null;
    return { name: name.join(',').slice(0, 80) || `${lat}, ${lon}`, at: [Number(lon), Number(lat)] };
  };
  return { from: place(params.get('from')), to: place(params.get('to')), vehicle: ['bike', 'car'].find((vehicle) => vehicle === params.get('vehicle')) ?? null };
}
