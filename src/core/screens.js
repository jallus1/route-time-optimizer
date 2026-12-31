// Shows one screen at a time, and makes the phone's Back button work.
// The screens are the sections in index.html: home, search, add, pick, route, arrived and trips. "ride" has no section.
import { $ } from './dom.js';
import { state } from './state.js';

// Phone layout. styles/phone.css uses the same condition.
export const stacked = matchMedia('(max-width: 760px), (max-width: 900px) and (orientation: portrait)');

// How much of the map's lower edge is covered, in pixels. The style sheet gets it too, so buttons sit above it.
export let covered = 0;

export function measure() {
  covered = state.nav ? $('#trip').offsetHeight + 16 : stacked.matches ? $('#panel').offsetHeight : 0;
  document.body.style.setProperty('--sheet', `${covered}px`);
}

const onEnter = {};

// Runs `action` each time this screen opens.
export const whenOpened = (name, action) => { onEnter[name] = action; };

function show(name) {
  state.screen = name;
  document.body.dataset.screen = name;
  document.querySelectorAll('.screen').forEach((section) => { section.hidden = section.id !== name; });
  document.querySelectorAll('[data-go]').forEach((tab) => {
    if (tab.dataset.go === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  $('#panel').scrollTop = 0;
  measure();
  onEnter[name]?.();
}

// `replace` leaves the current screen out of the Back button's list.
export function go(name, { replace = false } = {}) {
  if (name === state.screen) return;
  history[replace ? 'replaceState' : 'pushState']({ screen: name }, '');
  show(name);
}

export function setupScreens() {
  const sizes = new ResizeObserver(measure);
  sizes.observe($('#panel'));
  sizes.observe($('#trip'));
  stacked.addEventListener('change', measure);
  document.querySelectorAll('[data-go]').forEach((tab) => { tab.onclick = () => go(tab.dataset.go); });
  document.querySelectorAll('.back').forEach((button) => { button.onclick = () => history.back(); });
  window.addEventListener('popstate', (event) => {
    if (state.nav) return history.pushState({ screen: 'ride' }, ''); // Back does not end a ride by accident
    const name = event.state?.screen ?? 'home';
    const over = ['ride', 'arrived', 'pick'].includes(name) || (name === 'route' && !(state.from && state.to));
    show(over ? 'home' : name);
  });
  history.replaceState({ screen: 'home' }, '');
  show('home');
}
