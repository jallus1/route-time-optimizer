// The Trips and Arrived screens, and the regular trip on Home.
import { $, node, press, setStatus } from '../../core/dom.js';
import { formatKm, formatMinutes } from '../../core/format.js';
import { go, whenOpened } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { loadTrips } from '../../core/storage.js';
import { whereAmI } from '../map/live-location.js';
import { withPosition } from '../places/saved-places.js';
import { KIND_NAMES } from '../routes/route-words.js';
import { setVehicle } from '../routes/route-options.js';
import { chooseTrip, chosenTrip, isSameTrip, rateRoad, regularTrip, savedThisWeek } from './trip-log.js';
import { tripPicture } from './trip-picture.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const titleOf = ({ from, to }) => from.name === 'My location' ? `To ${to.name}` : `${from.name} to ${to.name}`;

// Opens the same trip again, with fresh routes and traffic. "My location" means where the phone is now.
async function openTrip(trip) {
  const { screen } = state;
  const fromHere = trip.from.name === 'My location';
  const [from, to] = await Promise.all([fromHere ? whereAmI() : withPosition(trip.from), withPosition(trip.to)]);
  if (state.screen !== screen) return; // something else was opened in the meantime
  if (!to || (!from && !fromHere)) return; // withPosition has said why
  Object.assign(state, { from, to, found: [], routes: [] });
  setVehicle(trip.vehicle);
  if (!from) {
    go('search');
    return setStatus('Your location is not known. Choose where you start.', true);
  }
  go('route');
}

export function drawRegularTrip() {
  const trip = regularTrip(loadTrips(), chosenTrip());
  $('#regular').hidden = !trip;
  if (!trip) return;
  const words = node('span', 'words');
  words.append(
    node('strong', '', titleOf(trip)),
    node('b', 'big-number', formatKm(trip.km)),
    node('span', '', `${KIND_NAMES[trip.kind]}, ${formatMinutes(trip.seconds)}`),
    node('strong', 'last', trip.saved ? `Saves ${formatKm(trip.saved)} each time` : ''),
  );
  $('#regular-trip').replaceChildren(tripPicture(trip), words);
  $('#regular-trip').onclick = () => openTrip(trip);
}

function drawWeek(trips) {
  const days = savedThisWeek(trips);
  const most = Math.max(...days);
  $('#week-total').textContent = formatKm(days.reduce((sum, km) => sum + km, 0));
  $('#week').replaceChildren(...days.map((km, i) => {
    const day = node('li');
    const bar = node('i');
    bar.style.height = km ? `${Math.max(8, 78 * km / most)}px` : '4px';
    bar.className = km ? '' : 'none';
    day.append(node('b', '', km ? km.toFixed(1) : ''), bar, node('span', '', DAYS[i]));
    return day;
  }));
}

function drawRecent(trips) {
  const day = new Intl.DateTimeFormat('en-IN', { weekday: 'long' });
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
  const weekAgo = Date.now() - 6 * 86400000;
  $('#recent').replaceChildren(...trips.slice(0, 30).map((trip) => {
    const button = node('button', 'row');
    button.type = 'button';
    const picture = node('img');
    picture.src = `assets/vehicles/${trip.vehicle}-side.png`;
    picture.alt = trip.vehicle;
    const words = node('span');
    const when = (trip.time > weekAgo ? day : date).format(trip.time);
    words.append(node('strong', '', `To ${trip.to.name}`),
      node('small', '', [when, formatKm(trip.km), KIND_NAMES[trip.kind].toLowerCase(), trip.road?.toLowerCase()].filter(Boolean).join(', ')));
    button.append(picture, words);
    button.onclick = () => openTrip(trip);
    return button;
  }));
  if (!trips.length) $('#recent').append(node('p', 'empty', 'No trips yet. When you finish a ride, it shows here with the kilometres you saved.'));
}

// The last finished ride, shown on the Arrived screen.
export function showArrived(trip) {
  $('#arrived-at').textContent = trip.to.name;
  $('#saved-big').textContent = trip.saved ? `${formatKm(trip.saved)} saved` : `${formatKm(trip.km)} done`;
  const bar = (className, km, words) => {
    const row = node('p');
    const line = node('i', className);
    line.style.width = `${100 * km / Math.max(trip.km, trip.rival?.km ?? 0)}%`;
    row.append(line, node('span', '', `${words} ${km.toFixed(1)}`));
    return row;
  };
  const verb = trip.vehicle === 'car' ? 'You drove' : 'You rode';
  $('#arrived-bars').replaceChildren(bar('mine', trip.km, verb), ...(trip.saved ? [bar('rival', trip.rival.km, trip.rival.name)] : []));
  $('#arrived-km').textContent = formatKm(trip.km);
  $('#arrived-time').textContent = formatMinutes(trip.seconds);

  const roads = [...document.querySelectorAll('[data-road]')];
  press(roads, null);
  roads.forEach((button) => { button.onclick = () => { press(roads, button); rateRoad(trip.time, button.dataset.road); }; });

  const drawSave = () => {
    const chosen = chosenTrip();
    const saved = Boolean(chosen && isSameTrip(chosen, trip));
    $('#save-trip').setAttribute('aria-pressed', saved);
    $('#save-trip span').textContent = saved ? 'Saved as your regular trip' : 'Save this route';
  };
  $('#save-trip').onclick = () => {
    chooseTrip($('#save-trip').getAttribute('aria-pressed') === 'true' ? null : trip);
    drawSave();
  };
  drawSave();
  go('arrived', { replace: true });
}

export function setupTripScreens() {
  $('#done').onclick = () => go('home', { replace: true });
  whenOpened('trips', () => {
    const trips = loadTrips();
    drawWeek(trips);
    drawRecent(trips);
  });
}
