// Live traffic from TomTom. Stays off until there is a key.
import { TOMTOM_URL } from '../config.js';
import { TOMTOM_KEY } from '../core/keys.js';
import { problemWith } from '../core/problems.js';
import { cumulativeMetres, pointAt } from '../core/geometry.js';
import { ask } from './ask.js';

export const hasTraffic = Boolean(TOMTOM_KEY);

const FRESH_MS = 4 * 60000;

// Coloured roads for the whole map.
export const trafficTiles = () =>
  `${TOMTOM_URL}/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?tileSize=512&key=${encodeURIComponent(TOMTOM_KEY)}`;

// Compares the speed now with the speed on an empty road. Same limits as TomTom's map colours.
export function levelOf({ currentSpeed, freeFlowSpeed, roadClosure }) {
  if (roadClosure) return 'jam';
  if (!(freeFlowSpeed > 0) || !(currentSpeed >= 0)) return 'unknown';
  const ratio = currentSpeed / freeFlowSpeed;
  return ratio >= 0.75 ? 'clear' : ratio >= 0.35 ? 'slow' : 'jam';
}

async function askSpeed([lon, lat], signal, key = TOMTOM_KEY) {
  const url = new URL(`${TOMTOM_URL}/traffic/services/4/flowSegmentData/relative0/14/json`);
  url.search = new URLSearchParams({ key, point: `${lat.toFixed(5)},${lon.toFixed(5)}`, unit: 'kmph' });
  const { ok, status, data } = await ask('tomtom', url, { signal, timeout: 12000 });
  if ([401, 403, 429].includes(status)) throw problemWith('tomtom', status);
  // Any other refusal means TomTom has nothing for this road, which is common on small streets.
  return ok ? data.flowSegmentData ?? {} : {};
}

// Tries a new key before it is saved. Gives the problem, or null when the key works.
export const checkTomTomKey = (key) => askSpeed([78.47, 17.38], undefined, key).then(() => null, (problem) => problem);

// Checks the traffic at even gaps along a route. Each check counts towards the free
// daily limit, so there are at most 16 and the answer is kept for four minutes.
export async function checkTraffic(route, signal) {
  if (route.traffic && Date.now() - route.traffic.time < FRESH_MS) return route.traffic;
  const cumulative = cumulativeMetres(route.coords);
  const total = cumulative.at(-1);
  const count = Math.min(16, Math.max(6, Math.round(total / 500)));
  const speeds = [];
  for (let i = 0; i < count; i += 4) { // four at a time, to stay under the per-second limit
    const batch = Array.from({ length: Math.min(4, count - i) }, (_, k) => pointAt(route.coords, cumulative, total * (i + k + 0.5) / count));
    speeds.push(...await Promise.all(batch.map((at) => askSpeed(at, signal))));
  }
  route.traffic = { time: Date.now(), ...summarise(speeds, total) };
  return route.traffic;
}

export function summarise(speeds, total) {
  const length = total / speeds.length;
  const sections = [];
  let delay = 0;
  speeds.forEach((speed, i) => {
    const level = levelOf(speed);
    if (level !== 'unknown' && !speed.roadClosure) {
      delay += Math.max(0, length / (Math.max(speed.currentSpeed, 3) / 3.6) - length / (speed.freeFlowSpeed / 3.6));
    }
    const last = sections.at(-1);
    if (last?.level === level) last.end += length;
    else sections.push({ level, start: i * length, end: (i + 1) * length });
  });
  return { sections, delay, closed: speeds.some((speed) => speed.roadClosure) };
}

const asKm = (metres) => `${(metres / 1000).toFixed(1)} km`;

// One line of words for the bar.
export function describe({ sections, delay, closed, works, included }) {
  if (sections.every(({ level }) => level === 'unknown')) return 'No traffic information for these roads.';
  const minutes = Math.round(delay / 60);
  const late = minutes < 1 ? '' : included ? ` The time includes ${minutes} min of traffic.` : ` About ${minutes} min extra.`;
  const ahead = sections.filter(({ level }) => level === 'slow' || level === 'jam');
  if (!ahead.length) return `Traffic is clear.${late}`;
  const next = ahead.find(({ level }) => level === 'jam') ?? ahead[0];
  const place = next.start <= 50 ? 'at the start' : `after ${asKm(next.start)}`;
  if (closed) return `A road on this route may be closed.${late}`;
  return `${next.level === 'jam' ? 'Jam' : works ? 'Road works or slow traffic' : 'Slow traffic'} ${place}.${late}`;
}
