// Finds every sensible route, then picks the easy (shortest) and the fast one for a bike or a car.
// The routes come from Valhalla, a free server. TomTom, if there is a key, adds live times and closed roads.
import { VALHALLA_URL } from '../config.js';
import { cumulativeMetres, decodePolyline, pointAt } from '../core/geometry.js';
import { Problem, problemWith } from '../core/problems.js';
import { bikeSeconds, isNoBikes, isRingRoad, mainRoads } from '../core/road-times.js';
import { ask } from './ask.js';
import { canCheckRoutes, checkRoute } from './route-check.service.js';

const COSTING = { bike: 'motorcycle', car: 'auto' }; // the server's names for the two

// The public server asks for at most one request per second.
const REQUEST_GAP_MS = 1100;

// Three different questions, because no single request reliably returns the shortest,
// the fastest and the highway-free route.
const QUESTIONS = [
  { options: { shortest: true }, alternates: 1 },
  { options: {}, alternates: 2 },
  { options: { use_highways: 0, use_tolls: 0 }, alternates: 1 },
];

function toRoute(trip) {
  const leg = trip.legs[0];
  const steps = leg.maneuvers.map((m) => ({
    type: m.type,
    text: m.instruction,
    km: m.length,
    seconds: m.time,
    start: m.begin_shape_index,
    names: m.street_names ?? [],
  }));
  return {
    km: trip.summary.length,
    seconds: trip.summary.time,
    serverSeconds: trip.summary.time,
    bikeSeconds: bikeSeconds(steps),
    toll: Boolean(trip.summary.has_toll),
    motorwayKm: 0,
    noBikesKm: steps.filter((s) => s.names.some(isNoBikes)).reduce((sum, s) => sum + s.km, 0),
    ringRoadKm: steps.filter((s) => s.names.some(isRingRoad)).reduce((sum, s) => sum + s.km, 0),
    via: mainRoads(steps.map((s) => ({ km: s.km, name: s.names.find((n) => /[a-z]/i.test(n)) }))),
    coords: decodePolyline(leg.shape),
    steps,
  };
}

// The squares of a grid of roughly 35 m that a route passes through.
const squares = new WeakMap();
function squaresOf({ coords }) {
  if (!squares.has(coords)) {
    const set = new Set();
    const cumulative = cumulativeMetres(coords);
    for (let m = 0; m <= cumulative.at(-1); m += 20) {
      const [lon, lat] = pointAt(coords, cumulative, m);
      set.add(`${Math.round(lon * 3000)},${Math.round(lat * 3000)}`);
    }
    squares.set(coords, set);
  }
  return squares.get(coords);
}

// Share of route a that also lies on route b.
function overlap(a, b) {
  const first = squaresOf(a), second = squaresOf(b);
  let shared = 0;
  for (const square of first) if (second.has(square)) shared++;
  return shared / first.size;
}

const isTwin = (a, b) => Math.abs(a.km - b.km) < Math.max(a.km, b.km) * 0.05 && overlap(a, b) > 0.8 && overlap(b, a) > 0.8;

// Two routes that differ only by a side street are one choice to a rider.
// Keep the quicker of the pair unless it is over 1% longer.
function dropNearDuplicates(routes) {
  const kept = [];
  for (const route of [...routes].sort((a, b) => a.km - b.km)) {
    const twin = kept.findIndex((k) => isTwin(route, k));
    if (twin === -1) kept.push(route);
    else if (route.seconds < kept[twin].seconds && route.km <= kept[twin].km * 1.01) kept[twin] = route;
  }
  return kept;
}

// Bikes do not pay at national highway toll plazas, so a toll only rules out the paid ring road. They are not
// allowed there, nor on expressways. Cars skip toll roads if asked, unless every toll-free route is a very long way round.
const bikesAllowed = (r) => !r.carOnly && !(r.motorwayKm > 0.3) && !(r.noBikesKm > 0.3) && !(r.toll && r.ringRoadKm > 0);

function allowedRoutes(routes, vehicle, avoidTolls) {
  if (vehicle === 'bike') {
    const open = routes.filter(bikesAllowed);
    return open.length ? open : routes.filter((r) => !r.carOnly); // never a route that was made for cars
  }
  const shortest = (list) => Math.min(...list.map((r) => r.km));
  const tollFree = routes.filter((r) => !r.toll);
  return avoidTolls && shortest(tollFree) <= shortest(routes) * 1.5 ? tollFree : routes;
}

const smallest = (routes, key) => routes.reduce((best, route) => route[key] < best[key] ? route : best);

// The easy (shortest) route first, then the fast one, then the others by distance. When one route is both, it is "best",
// and the quickest of the others is "next", so there is always something to compare it with.
export function rank(routes, { vehicle = 'car', avoidTolls = false } = {}) {
  if (!routes.length) return [];
  const timed = routes.map((r) => ({ ...r, seconds: vehicle === 'bike' ? r.bikeSeconds ?? r.seconds : r.seconds }));
  const open = timed.filter((r) => !r.traffic?.closed);
  const list = dropNearDuplicates(allowedRoutes(open.length ? open : timed, vehicle, avoidTolls));
  if (!list.length) return [];
  const fast = smallest(list, 'seconds');
  let easy = smallest(list, 'km');
  if (fast.km - easy.km < 0.1) easy = fast; // the same length, so take the quicker
  const single = easy === fast || easy.seconds - fast.seconds < Math.max(60, fast.seconds * 0.01);
  if (single) easy.kind = 'best';
  else {
    easy.kind = 'easy';
    fast.kind = 'fast';
  }
  const top = single ? [easy] : [easy, fast];
  const others = list.filter((r) => !top.includes(r) && r.km < easy.km * 2 && r.seconds < fast.seconds * 2); // nobody wants the rest
  others.forEach((r) => { r.kind = 'other'; });
  if (single && others.length) smallest(others, 'seconds').kind = 'next';
  return [...top, ...others.sort((a, b) => (b.kind === 'next') - (a.kind === 'next') || a.km - b.km)];
}

// Which of the ranked routes to choose at first: the one with the fewest km, or the least time.
export const firstChoice = (ranked, prefer = 'km') => prefer === 'time' ? Math.max(0, ranked.findIndex(({ kind }) => kind === 'fast')) : 0;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let lastRequest = 0;

const TOO_FAR = 154; // Valhalla's own number for it
const noRoute = () => new Problem('No route was found between these places', 'Check both pins on the map. Each one must be near a road.');

async function askValhalla(from, to, costing, { options, alternates }, signal, { heading, avoid } = {}) {
  const start = lastRequest = Math.max(Date.now(), lastRequest + REQUEST_GAP_MS); // keeps its place in the queue
  await wait(start - Date.now());
  signal?.throwIfAborted();
  const { ok, status, data } = await ask('valhalla', `${VALHALLA_URL}/route`, {
    signal, timeout: 30000,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      // `heading` (degrees) and a 40 m radius let the server pick the carriageway you are actually on.
      // Without the radius it takes the nearest one, whichever way it runs.
      locations: [
        { lat: from[1], lon: from[0], ...(heading == null ? {} : { heading: Math.round(heading) % 360, heading_tolerance: 60, radius: 40 }) },
        { lat: to[1], lon: to[0] },
      ],
      ...(avoid ? { exclude_locations: avoid.map(([lon, lat]) => ({ lat, lon })) } : {}),
      costing, costing_options: { [costing]: options }, alternates, units: 'kilometers',
    }),
  });
  if (status === 400) throw data?.error_code === TOO_FAR ? new Problem('These places are too far apart', 'Choose two places that are closer together.') : noRoute();
  if (!ok) throw problemWith('valhalla', status);
  return [data.trip, ...(data.alternates ?? []).map((a) => a.trip)].map(toRoute);
}

// Cars get a last question of their own, for roads bikes may not use, such as the ring road.
const ALL_QUESTIONS = [
  ...QUESTIONS.map((question) => ({ question, costing: 'motorcycle' })),
  { question: QUESTIONS[1], costing: 'auto' },
];

// Places every few kilometres along roads that are closed to bikes, for the server to leave out.
function bannedPlaces(route) {
  const cumulative = cumulativeMetres(route.coords);
  const pieces = route.steps.map((step, i) => ({ names: step.names, from: cumulative[step.start], to: cumulative[route.steps[i + 1]?.start ?? step.start] }))
    .filter((piece) => piece.names.some(isNoBikes));
  const total = pieces.reduce((sum, piece) => sum + piece.to - piece.from, 0);
  const gap = Math.max(500, total / 40); // the server accepts 50 places
  return pieces.flatMap(({ from, to }) => Array.from({ length: Math.floor((to - from) / gap + 0.5) }, (_, i) => pointAt(route.coords, cumulative, from + gap * (i + 0.5))));
}

// A car's route does not hide the same route found for a bike, because a bike may not use the car's.
export const isNewRoute = (route, known) => !known.some((other) => !(other.carOnly && !route.carOnly) && isTwin(route, other) && other.km <= route.km * 1.01);

const cache = new Map(); // only the free server's answers. Traffic is always asked again.

// Every route between two places, for both vehicles. `show` runs as soon as there is something to see,
// and again whenever more routes have been found and checked.
export async function findRoutes(from, to, signal, show = () => {}) {
  const key = [...from, ...to].join();
  const answers = cache.get(key) ?? [];
  const routes = [];
  let failure = null;

  const add = async (found) => {
    const fresh = dropNearDuplicates(found).filter((route) => isNewRoute(route, routes));
    routes.push(...await Promise.all(fresh.map((route) => canCheckRoutes ? checkRoute(route, from, to, signal).catch(() => route) : route)));
    signal?.throwIfAborted();
    if (fresh.length) show([...routes]);
  };
  const ask = async (index, costing, question, avoid) => {
    try {
      const found = answers[index] ?? await askValhalla(from, to, costing, question, signal, { avoid });
      answers[index] = found;
      await add(costing === 'auto' ? found.map((route) => ({ ...route, carOnly: true })) : found);
    } catch (error) {
      if (signal?.aborted) throw error;
      failure = error;
    }
  };

  for (const [index, { question, costing }] of ALL_QUESTIONS.entries()) await ask(index, costing, question);
  // When a road closed to bikes is much the shortest, look for the best way around it.
  const banned = routes.filter((r) => r.noBikesKm > 0.3).sort((a, b) => a.km - b.km)[0];
  if (banned && !routes.some((r) => bikesAllowed(r) && r.km < banned.km * 1.05)) {
    const avoid = [...new Map(routes.filter((r) => r.noBikesKm > 0.3).flatMap(bannedPlaces).map((at) => [at.map((n) => n.toFixed(2)).join(), at])).values()].slice(0, 50);
    if (avoid.length) await ask(ALL_QUESTIONS.length, 'motorcycle', QUESTIONS[1], avoid);
  }
  if (!routes.length) throw failure ?? noRoute();
  if (!failure) cache.set(key, answers);
  return routes;
}

// One new route from where you are, during a ride. Its time follows how the first route's time
// compared with this server's own estimate.
export async function findAgain(from, to, { vehicle, avoidTolls, heading, signal, old }) {
  const question = old.kind === 'fast' ? QUESTIONS[1] : QUESTIONS[0];
  const found = await askValhalla(from, to, COSTING[vehicle], question, signal, { heading });
  const ranked = rank(found, { vehicle, avoidTolls });
  const route = ranked.find(({ kind }) => kind === old.kind) ?? ranked[0];
  return { ...route, kind: old.kind, seconds: route.serverSeconds * old.seconds / old.serverSeconds };
}
