// Sets a place by tapping the map or dragging its pin.
import { $ } from '../../core/dom.js';
import { coordinateName } from '../../core/format.js';
import { metresBetween } from '../../core/geometry.js';
import { go } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { map, pins } from '../map/map.js';
import { setPlace } from './place-fields.js';

const WORDS = { from: 'your start point', to: 'your end point', adding: 'the place to save' };

let picking = 'to';

export function setPicking(end) {
  picking = end;
  $('#pick-words').textContent = `Tap the map to set ${WORDS[end]}`;
  go('pick');
}

// A pin keeps its place's name after a small move. Further away it is a different place.
function pinMoved(end) {
  const place = state[end];
  if (!place) return;
  if (state.nav) return pins[end].setLngLat(place.at);
  const { lng, lat } = pins[end].getLngLat();
  const at = [lng, lat];
  const near = place.name !== 'My location' && metresBetween(at, place.at) < 500;
  setPlace(end, { name: place.approx || (near ? place.name : coordinateName(at)), at }, true);
}

export function setupPicking() {
  for (const end of ['from', 'to']) pins[end].setDraggable(true).on('dragend', () => pinMoved(end));
  map.on('click', ({ lngLat }) => {
    if (state.screen !== 'pick') return;
    const at = [lngLat.lng, lngLat.lat];
    setPlace(picking, { name: coordinateName(at), at });
    history.back(); // to the screen that asked
  });
}
