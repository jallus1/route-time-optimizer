// The list that drops down while you type a place.
import { $, node, setStatus } from '../../core/dom.js';
import { coordinateName } from '../../core/format.js';
import { parseCoordinates } from '../../core/links.js';
import { state } from '../../core/state.js';
import { savedPlaces } from '../../core/storage.js';
import { bestMatch, findPlaces } from '../../services/place-search.service.js';
import { map } from '../map/map.js';
import { setPicking } from './pick-place.js';
import { setPlace } from './place-fields.js';
import { withPosition } from './saved-places.js';

const TYPING_PAUSE_MS = 400;

const PICK = { name: 'Pick it on the map', detail: 'Tap the exact spot', pick: true };

const saved = (text) => savedPlaces()
  .filter((place) => place.name.toLowerCase().includes(text.toLowerCase()))
  .map((place) => ({ ...place, saved: true }));

// Search near the start point, or else near the middle of the map.
function searchNear(end) {
  if (end === 'to' && state.from) return state.from.at;
  const { lng, lat } = map.getCenter();
  return [lng, lat];
}

function placeSearch(end) {
  const input = $(`#${end}`);
  const list = $(`#${end}-list`);
  let timer, request, options = [], active = -1;
  let chosen = false; // the place was picked from the list
  let looking = null; // the search under way: its text and its coming result

  const stop = () => {
    clearTimeout(timer);
    request?.abort();
    looking = null;
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const highlight = (index) => {
    active = index;
    [...list.children].forEach((item, i) => item.setAttribute('aria-selected', i === index));
    if (options[index]) input.setAttribute('aria-activedescendant', `${end}-option-${index}`);
  };
  const choose = async (place) => {
    stop();
    close();
    chosen = true;
    input.blur();
    if (place.pick) return setPicking(end);
    const found = place.saved ? await withPosition(place) : place;
    if (found) setPlace(end, { ...found, guess: false }); // chosen by hand
  };
  const show = (places, message) => {
    options = places;
    list.replaceChildren(...places.map((place, index) => {
      const item = node('li', '', place.name);
      item.id = `${end}-option-${index}`;
      item.setAttribute('role', 'option');
      if (place.detail) item.append(node('small', '', place.detail));
      item.onmousedown = (event) => event.preventDefault(); // keep the field focused until the click
      item.onclick = () => choose(place);
      return item;
    }));
    if (message) list.append(node('li', 'waiting', message));
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight(places.length ? 0 : -1);
  };

  const search = () => {
    stop();
    const text = input.value.trim();
    if (!text) return close();
    const at = parseCoordinates(text);
    if (at) return show([{ name: coordinateName(at), at, detail: 'Use these coordinates' }]);
    const matches = saved(text);
    if (text.length < 3) return show(matches, matches.length ? '' : 'Keep typing');
    show(matches, 'Searching…');
    const { signal } = request = new AbortController();
    const result = new Promise((resolve) => {
      timer = setTimeout(async () => {
        const found = await findPlaces(text, searchNear(end), signal).catch(() => null);
        if (signal.aborted) return;
        resolve(found);
        if (document.activeElement !== input) return;
        if (!found) return show([...matches, { ...PICK, detail: 'The search is not answering right now. Tap the spot instead.' }]);
        const { exact, areas, similar } = found;
        show([
          ...matches, ...exact,
          ...areas.map((place) => ({ ...place, detail: `Area only. You can then drag the pin to the exact spot. ${place.detail}` })),
          ...similar.map((place) => ({ ...place, detail: `Similar name. ${place.detail}` })),
          { ...PICK, detail: exact.length || matches.length ? PICK.detail : `“${text}” was not found. Tap its exact spot instead.` },
        ]);
      }, TYPING_PAUSE_MS);
    });
    looking = { text, result };
  };

  // Leaving the field does not cancel the search. The best match is used when it arrives.
  const finish = async (text, before, notFound) => {
    const mine = looking;
    setStatus(`Looking for “${text}”…`);
    const found = await mine.result;
    // Something else was typed, picked or swapped in the meantime.
    if (looking !== mine || document.activeElement === input || state[end] !== before || (!before && state.typed[end] !== text)) return;
    looking = null;
    const best = found && bestMatch(found);
    if (best) setPlace(end, best);
    else notFound();
  };

  input.onfocus = () => {
    chosen = false;
    setStatus('');
    input.select();
    if (state.typed[end]) search(); // unfinished text searches again
  };
  input.onblur = () => {
    close();
    const text = input.value.trim();
    const place = state[end];
    const unfinished = !chosen && text && text !== place?.name;
    state.typed[end] = unfinished && !place ? text : '';
    input.value = place?.name ?? state.typed[end];
    if (!unfinished) return stop();
    const at = parseCoordinates(text);
    if (at) return setPlace(end, { name: coordinateName(at), at });
    const notFound = () => {
      state.typed[end] = place ? '' : text;
      setStatus(place ? `Still using ${place.name}. To change it, choose a place from the list.`
        : `“${text}” was not found. Choose a place from the list, or pick it on the map.`, true);
    };
    if (!document.hasFocus()) return stop(); // only switched to another window: the search starts again on return
    if (looking?.text !== text) return notFound();
    finish(text, place, notFound);
  };
  input.oninput = search;
  input.onkeydown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!list.hidden && options[active]) choose(options[active]);
      else input.blur(); // uses the best match when it arrives
    } else if (list.hidden) return;
    else if (event.key === 'Escape') { stop(); close(); }
    else if (event.key === 'ArrowDown' && options.length) { event.preventDefault(); highlight((active + 1) % options.length); }
    else if (event.key === 'ArrowUp' && options.length) { event.preventDefault(); highlight((active - 1 + options.length) % options.length); }
  };
}

export function setupPlaceSearch() {
  placeSearch('from');
  placeSearch('to');
  placeSearch('adding');
}
