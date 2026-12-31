// Checks a route against TomTom's live traffic: how long it takes now, tolls and closed roads.
// Stays off until there is a key. The free plan allows 20,000 checks a month. One trip uses up to eight.
//
// Only for planning. TomTom's terms do not allow its data in turn-by-turn navigation, or keeping its answers,
// so rides are guided by the free map alone: https://docs.tomtom.com/legal/terms-and-conditions
import { TOMTOM_URL } from '../config.js';
import { TOMTOM_KEY } from '../core/keys.js';
import { bikeSeconds, isNoBikes } from '../core/road-times.js';

export const canCheckRoutes = Boolean(TOMTOM_KEY);

// How bad the traffic is, from TomTom's 0 to 4. 4 means closed, or a delay nobody can estimate, such as road works.
const LEVELS = { 1: 'slow', 2: 'slow', 3: 'jam', 4: 'slow' };
const isClosed = (section) => section.simpleCategory === 'ROAD_CLOSURE';
const levelOf = (section) => isClosed(section) ? 'jam' : LEVELS[section.magnitudeOfDelay];

// `at` turns a point's number into metres along the route.
function readTraffic(sections, at, total, delay) {
  const parts = [];
  let done = 0;
  const add = (level, end) => { if (end > done) { parts.push({ level, start: done, end }); done = end; } };
  const known = sections.filter((s) => s.sectionType === 'TRAFFIC' && levelOf(s)).sort((a, b) => a.startPointIndex - b.startPointIndex);
  for (const section of known) {
    add('clear', at(section.startPointIndex));
    add(levelOf(section), at(section.endPointIndex));
  }
  add('clear', total);
  return { time: Date.now(), sections: parts, delay, included: true, closed: known.some(isClosed), works: known.some((s) => s.simpleCategory === 'ROAD_WORK') };
}

// Adds what TomTom knows to our own route. Its map sometimes lacks a turn or a gap in the divider that the free
// map has, and makes the trip longer. Google Maps agreed with the free map when compared in Gachibowli, so our own
// length stays, and the time is scaled to it.
export function addCheck(route, { summary, legs, sections = [], guidance }) {
  const km = summary.lengthInMeters / 1000;
  const share = route.km / km;
  const all = guidance.instructions;
  const pieces = all.map((step, i) => ({
    names: [step.street, ...step.roadNumbers ?? []].filter(Boolean),
    km: ((all[i + 1]?.routeOffsetInMeters ?? step.routeOffsetInMeters) - step.routeOffsetInMeters) / 1000,
    seconds: (all[i + 1]?.travelTimeInSeconds ?? step.travelTimeInSeconds) - step.travelTimeInSeconds,
  }));
  const points = legs.reduce((sum, leg) => sum + leg.points.length, 0) - 1;
  const steps = [...all.map((step) => [step.pointIndex, step.routeOffsetInMeters]), [points, summary.lengthInMeters]];
  const at = (index) => { // metres along, between the two nearest instructions
    const next = Math.max(1, steps.findIndex(([point]) => point >= index));
    const [a, from] = steps[next - 1], [b, to] = steps[next];
    return share * (b > a ? from + (to - from) * (index - a) / (b - a) : to);
  };
  const has = (type) => sections.filter((s) => s.sectionType === type);
  const delay = summary.trafficDelayInSeconds ?? 0;
  return {
    ...route,
    checked: true,
    seconds: summary.travelTimeInSeconds * share,
    bikeSeconds: bikeSeconds(pieces, delay) * share,
    toll: has('TOLL_ROAD').length > 0,
    motorwayKm: has('MOTORWAY').reduce((sum, s) => sum + at(s.endPointIndex) - at(s.startPointIndex), 0) / 1000,
    noBikesKm: Math.max(route.noBikesKm, pieces.filter((p) => p.names.some(isNoBikes)).reduce((sum, p) => sum + p.km, 0)),
    traffic: readTraffic(sections, at, route.km * 1000, delay),
  };
}

export async function checkRoute(route, from, to, signal) {
  const url = new URL(`${TOMTOM_URL}/routing/1/calculateRoute/${[from, to].map(([lon, lat]) => `${lat},${lon}`).join(':')}/json`);
  url.search = new URLSearchParams({ key: TOMTOM_KEY, traffic: true, instructionsType: 'coded' });
  for (const type of ['traffic', 'tollRoad', 'motorway']) url.searchParams.append('sectionType', type);
  const every = Math.ceil(route.coords.length / 3000);
  const points = route.coords.filter((_, i) => i % every === 0 || i === route.coords.length - 1);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ supportingPoints: points.map(([longitude, latitude]) => ({ latitude, longitude })) }),
    signal: AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]),
  });
  if (!response.ok) throw new Error(`TomTom returned ${response.status}`);
  return addCheck(route, (await response.json()).routes[0]);
}
