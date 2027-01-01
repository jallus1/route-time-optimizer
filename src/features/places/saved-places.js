// The Home screen's list of saved places, the same list on New route, and the Add a place screen.
import { $, icon, node, setStatus, warn } from '../../core/dom.js';
import { go, whenOpened } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { removePlace, savedPlaces, savePlace } from '../../core/storage.js';
import { OLA_KEY, TOMTOM_KEY } from '../../core/keys.js';
import { problemWith } from '../../core/problems.js';
import { bestMatch, findPlaces } from '../../services/search.service.js';
import { map } from '../map/map.js';
import { showProblem } from '../map/map-picker.js';
import { drawRegularTrip } from '../trips/trip-screens.js';
import { setPlace } from './place-fields.js';

let editing = false; // tapping a place removes it

// A place found by Ola Maps was saved as its search text, so look up where it is.
export async function withPosition(place) {
  if (place.at) return place;
  setStatus(`Looking for “${place.name}”…`);
  const { lng, lat } = map.getCenter();
  const answer = await findPlaces(place.query, [lng, lat], AbortSignal.timeout(20000))
    .catch(() => ({ exact: [], areas: [], similar: [], problem: problemWith('photon') })); // it took too long
  const best = [...answer.exact, ...answer.similar].find(({ query }) => query === place.query) ?? bestMatch(answer);
  if (best && !best.approx) {
    setStatus('');
    return { ...best, name: place.name, query: place.query };
  }
  if (answer.problem) showProblem(answer.problem);
  else warn(`“${place.name}” was not found`, 'Search for it again, or use Pick on map.');
  return null;
}

async function use(saved) {
  const end = state.screen === 'home' ? 'to' : state.field;
  const place = await withPosition(saved);
  if (!place) return;
  setPlace(end, place);
  if (state.screen === 'home') go('search');
}

function row(picture, title, detail, action, ending = 'next') {
  const button = node('button', 'row');
  button.type = 'button';
  const words = node('span');
  words.append(node('strong', '', title), node('small', '', detail));
  button.append(icon(picture), words, icon(ending));
  button.onclick = action;
  return button;
}

function placeRow(place) {
  const picture = /\bhome\b/i.test(place.name) ? 'home' : 'place';
  if (!editing) return row(picture, place.name, place.detail ?? '', () => use(place));
  const button = row(picture, place.name, 'Tap to remove', () => { removePlace(place); drawSavedPlaces(); }, 'close');
  button.setAttribute('aria-label', `Remove ${place.name}`);
  return button;
}

export function drawSavedPlaces() {
  const places = savedPlaces();
  if (!places.length) editing = false;
  $('#edit-places').hidden = !places.length;
  $('#edit-places').textContent = editing ? 'Done' : 'Edit';
  $('#edit-places').setAttribute('aria-pressed', editing);
  document.querySelectorAll('[data-places]').forEach((list) => list.replaceChildren(
    ...places.map(placeRow),
    row('plus', 'Add a place', 'Office, gym or a friend’s home', () => go('add')),
  ));
}

export function setupSavedPlaces() {
  $('#open-search').onclick = () => { go('search'); $('#to').focus(); };
  $('#edit-places').onclick = () => { editing = !editing; drawSavedPlaces(); };
  const missing = [!OLA_KEY && ['Ola Maps', 'better address search'], !TOMTOM_KEY && ['TomTom', 'live traffic']].filter(Boolean);
  const list = (part) => missing.map((service) => service[part]).join(' and ');
  $('#setup').hidden = !missing.length;
  $('#setup').replaceChildren(`Add your ${list(0)} key${missing.length > 1 ? 's' : ''}`, node('small', '', `For ${list(1)}`));
  whenOpened('home', () => { setStatus(''); drawRegularTrip(); drawSavedPlaces(); });

  whenOpened('add', () => { state.field = 'adding'; setStatus(''); });
  $('#add-form').onsubmit = (event) => {
    event.preventDefault();
    const { adding } = state;
    if (!adding) return warn('The address is missing', 'Type it, then choose it from the list.');
    const name = $('#adding-name').value.trim() || adding.name;
    savePlace({ ...adding, name, detail: [adding.name, adding.detail].filter((part) => part && part !== name).join(', ') });
    $('#adding-name').value = '';
    setPlace('adding', null);
    history.back();
  };
}
