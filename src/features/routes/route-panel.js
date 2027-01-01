// The written side of a route: the Easy and Fast cards, other ways and directions.
import { $, icon, node } from '../../core/dom.js';
import { formatKm, formatLength, formatMinutes } from '../../core/format.js';
import { tripLink } from '../../core/links.js';
import { stacked } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { firstChoice, rank } from '../../services/route.service.js';
import { arrowFor } from '../navigation/riding-view.js';
import { pick, routeChoice } from './route-finder.js';
import { showStep } from './route-map.js';
import { compare, isMain, KIND_NAMES } from './route-words.js';
import { pace, secondsFor } from './travel-time.js';

// Things worth knowing before choosing a route.
function facts(route) {
  const list = [];
  if (route.toll && state.vehicle === 'car') list.push('Toll road');
  if (route.noBikesKm > 0.3 && state.vehicle === 'bike') list.push('Uses a road closed to bikes');
  if (route.ringRoadKm > 0.3) list.push(`${formatKm(route.ringRoadKm)} on the ORR${state.vehicle === 'bike' ? ' service road' : ''}`);
  return list.join(', ');
}

// Bike and Car, each with its own best distance and time. They appear once a route is found.
function drawVehicles() {
  $('#vehicles').hidden = !state.found.length;
  document.querySelectorAll('button[data-vehicle]').forEach((button) => {
    const { vehicle } = button.dataset;
    const ranked = rank(state.found, routeChoice(vehicle));
    const best = ranked[firstChoice(ranked, state.prefer)];
    button.querySelector('strong').textContent = best ? formatKm(best.km) : '';
    button.querySelector('small').textContent = best ? formatMinutes(secondsFor(best, vehicle)) : '';
  });
}

// One route as a card. The bar shows its length beside the longest card.
function card(route, index, longest) {
  const button = node('button', `card ${route.kind}`);
  button.type = 'button';
  button.setAttribute('aria-pressed', index === state.selected);
  const bar = node('i');
  bar.style.width = `${100 * route.km / longest}%`;
  button.append(
    node('strong', '', KIND_NAMES[route.kind]),
    node('span', '', `${formatMinutes(secondsFor(route))} via ${route.via}`),
    node('b', '', formatKm(route.km)),
    bar,
  );
  const extra = facts(route);
  if (extra) button.append(node('small', '', extra));
  button.onclick = () => pick(index);
  return button;
}

function drawCards() {
  const all = state.routes.map((route, index) => ({ route, index }));
  const main = all.filter(({ route, index }) => isMain(route) || index === state.selected);
  const others = all.filter((item) => !main.includes(item));
  const longest = Math.max(...main.map(({ route }) => route.km));
  $('#cards').replaceChildren(...main.map(({ route, index }) => card(route, index, longest)));
  $('#other-ways').hidden = !others.length;
  $('#routes').replaceChildren(...others.map(({ route, index }) => card(route, index, Math.max(longest, route.km))));
}

function drawNote(route) {
  const rides = pace()?.rides;
  $('#note').textContent = [
    route.checked ? 'Times use TomTom live traffic.' : 'Times are rough estimates without live traffic.',
    state.vehicle === 'bike' ? 'Bike times are an estimate.' : '',
    rides ? `They are adjusted from your ${rides} finished ${rides === 1 ? 'ride' : 'rides'}.` : 'They adjust to your pace after your first full ride.',
    'Follow road signs where they differ from the map.',
  ].filter(Boolean).join(' ');
}

function drawSteps(route) {
  $('#steps').replaceChildren(...route.steps.map((step) => {
    const button = node('button');
    button.type = 'button';
    button.append(icon(arrowFor(step)), node('span', '', step.text), node('small', '', step.km ? formatLength(step.km * 1000) : ''));
    button.onclick = () => {
      if (stacked.matches) showMore(false); // uncovers the map
      showStep(route, step);
    };
    const item = node('li');
    item.append(button);
    return item;
  }));
}

// Everything about the chosen route, once bike or car is chosen.
export function drawLists() {
  drawVehicles();
  const route = state.vehicle && state.routes[state.selected];
  document.body.classList.toggle('has-route', Boolean(route));
  $('#summary').hidden = !route;
  if (!route) return showMore(false);
  $('#cards-title').textContent = state.vehicle === 'bike' ? 'Bike routes' : 'Car routes';
  drawCards();
  drawNote(route);
  drawSteps(route);
  $('#saving').textContent = compare(route, state.routes, secondsFor);
  $('#navigate').textContent = `Start ${KIND_NAMES[route.kind].toLowerCase()}`;
}

function showMore(open) {
  $('#extra').hidden = !open;
  $('#more').setAttribute('aria-expanded', open);
  $('#more').textContent = open ? 'Fewer options' : 'More options';
}

export function setupRoutePanel() {
  $('#more').onclick = () => showMore($('#extra').hidden);
  $('#share').onclick = async () => {
    const copied = await navigator.clipboard.writeText(tripLink(location.href, state)).then(() => true, () => false);
    $('#share').textContent = copied ? 'Link copied' : 'Copying is blocked';
    setTimeout(() => { $('#share').textContent = 'Copy trip link'; }, 2500);
  };
}
