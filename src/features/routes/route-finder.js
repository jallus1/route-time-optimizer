// Finds the routes for the two places and keeps track of the chosen one.
import { $, setStatus } from '../../core/dom.js';
import { go, whenOpened } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { findRoutes, firstChoice, rank } from '../../services/route.service.js';
import { mapReady } from '../map/map.js';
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
  const ranked = rank(state.found, routeChoice());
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
  const names = ends.map((end) => `“${state[end].approx}”`).join(' and ');
  return ends.length > 1 ? `${names} were not found exactly. Drag each pin to its exact spot.`
    : `${names} was not found exactly. Drag the ${ends[0] === 'from' ? 'start' : 'end'} pin to its exact spot.`;
}

const routeHint = () => placeHint() || (!state.vehicle ? 'Choose how you want to go.' : searching ? 'Checking for a shorter way…' : '');

// After tapping Bike or Car.
export function showVehicle() {
  state.picked = false;
  if (!state.found.length) return searching ? null : refresh();
  setStatus(routeHint());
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
      setStatus(routeHint());
      applyRanking();
    });
    if (signal.aborted) return;
    searching = false;
    setStatus(routeHint());
  } catch (error) {
    if (signal.aborted) return;
    searching = false;
    setStatus(`No route found. ${error.message}. Check both places and your internet, then try again.`, true);
  }
}

export function setupRouteFinder() {
  whenOpened('route', () => {
    if (!state.from || !state.to) return go('search', { replace: true });
    if (!state.found.length) return refresh();
    setStatus(routeHint());
    applyRanking(); // "Fewest km" or "Least time" may have changed
  });
}
