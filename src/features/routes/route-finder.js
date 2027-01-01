// Finds the routes for the two places and keeps track of the chosen one.
import { $, setStatus } from '../../core/dom.js';
import { formatLength } from '../../core/format.js';
import { problemWith } from '../../core/problems.js';
import { go, whenOpened } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { refusedKeys } from '../../services/ask.js';
import { findRoutes, firstChoice, rank } from '../../services/route.service.js';
import { mapReady } from '../map/map.js';
import { showProblem } from '../map/map-picker.js';
import { drawPlaces } from '../places/place-fields.js';
import { drawMap, showWholeRoute } from './route-map.js';
import { drawLists } from './route-panel.js';

let searching = false;

export const routeChoice = (vehicle = state.vehicle ?? 'bike') => ({ vehicle, avoidTolls: $('#avoid-tolls').checked });

function select(index) {
  state.selected = index;
  drawLists();
  drawMap();
  showWholeRoute();
}

// After a tap on a route. It stays chosen when more routes arrive.
export function pick(index) {
  state.picked = true;
  select(index);
}

export function applyRanking() {
  const chosen = state.picked && state.routes[state.selected]?.coords;
  let ranked = rank(state.found, routeChoice());
  if (!state.vehicle && !ranked.length) ranked = rank(state.found, routeChoice('car'));
  const first = firstChoice(ranked, state.prefer);
  if (!state.vehicle) { // one clear line until bike or car is chosen
    state.routes = ranked.slice(first, first + 1);
    return select(0);
  }
  state.routes = ranked;
  const kept = ranked.findIndex((route) => route.coords === chosen);
  select(kept === -1 ? first : kept);
}

// Shown while a place is only known by its area, or was picked without anyone choosing it from the list.
export function placeHint() {
  const ends = ['from', 'to'].filter((end) => state[end]?.approx);
  if (!ends.length) {
    const guess = [state.from, state.to].find((place) => place?.guess);
    return guess ? `“${guess.name}” is the closest match found. Check its pin on the map.` : '';
  }
  const { within } = state[ends[0]];
  if (ends.length === 1 && within) { // a PC, or a phone without a clear view of the sky
    return `This device knows your location only to about ${formatLength(Math.ceil(within / 100) * 100)}. Drag the ${ends[0] === 'from' ? 'Start' : 'End'} pin on the map to your exact spot.`;
  }
  const names = ends.map((end) => `“${state[end].approx}”`).join(' and ');
  return ends.length > 1 ? `${names} were not found exactly. Drag each pin to its exact spot.`
    : `${names} was not found exactly. Drag the ${ends[0] === 'from' ? 'start' : 'end'} pin to its exact spot.`;
}

const routeHint = () => placeHint() || (!state.vehicle ? 'Choose how you want to go.' : searching ? 'Checking for a shorter way…'
  : rank(state.found, routeChoice()).length ? '' : `No ${state.vehicle} route was found between these places.`);

// The routes still come without TomTom, but then the times are rough. So say why.
function showHint() {
  const hint = routeHint();
  if (!hint && refusedKeys.has('tomtom')) showProblem(problemWith('tomtom', 401));
  else setStatus(hint);
}

// After tapping Bike or Car.
export function showVehicle() {
  state.picked = false;
  if (!state.found.length) return searching ? null : refresh();
  showHint();
  applyRanking();
}

export async function refresh() {
  state.request?.abort();
  const { signal } = state.request = new AbortController();
  state.found = state.routes = [];
  state.selected = 0;
  state.picked = false;
  searching = true;
  drawLists();
  drawPlaces();
  setStatus('Finding the best route…');
  try {
    await mapReady;
    signal.throwIfAborted();
    drawMap();
    await findRoutes(state.from.at, state.to.at, signal, (found) => {
      if (signal.aborted) return;
      state.found = found;
      showHint();
      applyRanking();
    });
    if (signal.aborted) return;
    searching = false;
    showHint();
  } catch (error) {
    if (signal.aborted) return;
    searching = false;
    showProblem(error, refresh);
  }
}

export function setupRouteFinder() {
  whenOpened('route', () => {
    if (!state.from || !state.to) return go('search', { replace: true });
    if (!state.found.length) return refresh();
    showHint();
    applyRanking(); // "Fewest km" or "Least time" may have changed
  });
}
