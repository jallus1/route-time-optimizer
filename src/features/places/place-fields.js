// The New route screen: its Start and End fields, and the buttons under them.
import { $, press, setStatus, warn } from '../../core/dom.js';
import { go, stacked, whenOpened } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';
import { useMyLocation } from '../map/live-location.js';
import { map, pins } from '../map/map.js';
import { drawMap } from '../routes/route-map.js';
import { placeHint, refresh } from '../routes/route-finder.js';
import { setVehicle } from '../routes/route-options.js';
import { setPicking } from './pick-place.js';
import { drawSavedPlaces } from './saved-places.js';

let waiting = false; // Find routes was tapped before both places were known

export function drawPlaces() {
  for (const end of ['from', 'to', 'adding']) {
    const place = state[end];
    if (document.activeElement !== $(`#${end}`)) $(`#${end}`).value = place?.name ?? state.typed[end];
    if (end === 'adding') continue;
    $(`#${end}-name`).textContent = place?.name ?? '';
    if (place) pins[end].setLngLat(place.at).addTo(map);
    else pins[end].remove();
  }
}

function forgetRoutes() {
  state.request?.abort();
  state.found = state.routes = [];
  drawMap();
}

// A new address is a new trip, so bike or car is asked again. Moving a pin keeps the choice.
export function setPlace(end, place, sameTrip = false) {
  state[end] = place;
  state.typed[end] = '';
  drawPlaces();
  if (end === 'adding') return setStatus(place?.approx ? `“${place.approx}” was not found exactly. Tap Pick on map to set its exact spot.` : '');
  if (!sameTrip) setVehicle(null);
  forgetRoutes();
  if (state.screen === 'route') return refresh();
  setStatus(placeHint());
  state.field = state.from ? 'to' : 'from'; // what is filled in next
  if (waiting && state.from && state.to) go('route');
  else if (place && !stacked.matches) map.easeTo({ center: place.at, zoom: 14 }); // on a phone the map is out of sight
}

function find() {
  if (state.from && state.to) return go('route');
  waiting = true; // the last field may still be looking for its address
  if (!Object.values(state.typed).some(Boolean)) warn(`Choose where you ${state.from ? 'are going' : 'start'}`, `Type a place in ${state.from ? 'End' : 'Start'}, or use Pick on map.`);
}

export function setupPlaceFields() {
  $('#places').onsubmit = (event) => event.preventDefault();
  $('#find').onclick = find;
  $('#edit').onclick = () => go('search');
  $('#use-location').onclick = () => {
    document.activeElement?.blur(); // iPhones leave the field open
    useMyLocation('from'); // always the start. The swap button makes it the end
  };
  document.querySelectorAll('[data-pick]').forEach((button) => { button.onclick = () => setPicking(state.field); });
  $('#swap').onclick = () => {
    [state.from, state.to] = [state.to, state.from];
    [state.typed.from, state.typed.to] = [state.typed.to, state.typed.from];
    drawPlaces();
    forgetRoutes();
    setStatus(placeHint()); // it names the start or end pin
  };
  for (const end of ['from', 'to', 'adding']) {
    $(`#${end}`).addEventListener('focus', () => { state.field = end; waiting = false; });
  }

  const choices = [...document.querySelectorAll('[data-prefer]')];
  const drawChoice = () => press(choices, choices.find(({ dataset }) => dataset.prefer === state.prefer));
  choices.forEach((button) => {
    button.onclick = () => {
      state.prefer = button.dataset.prefer;
      saveSettings({ prefer: state.prefer });
      drawChoice();
    };
  });
  drawChoice();

  whenOpened('search', () => {
    waiting = false;
    state.field = state.from ? 'to' : 'from';
    setStatus(placeHint());
    drawPlaces();
    drawSavedPlaces();
    if (!state.from) useMyLocation('from', { quiet: true });
  });
}
