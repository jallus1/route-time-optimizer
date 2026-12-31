// My location: a blue dot where the phone is. It moves only when the phone really moves.
import * as maplibregl from '../../../assets/maplibre/maplibre-gl.mjs';
import { $, node, setStatus } from '../../core/dom.js';
import { state } from '../../core/state.js';
import { Motion, readFix } from '../navigation/motion.js';
import { ridingPadding } from '../navigation/riding-view.js';
import { setPlace } from '../places/place-fields.js';
import { map } from './map.js';

const GOOD_ENOUGH = 100; // metres

const dot = node('div', 'here');
dot.append(node('i'));
const marker = new maplibregl.Marker({ element: dot, rotationAlignment: 'map', pitchAlignment: 'map' });

let watch = null, fix = null, motion = null, previous = 0;
let follow = false; // keep the dot in the middle of the map
let waiting = null; // who wants to know where the phone is: { quiet, answer }

function setFollow(on) {
  follow = on;
  $('#locate').setAttribute('aria-pressed', on);
}

const centre = () => map.easeTo({ center: fix.at, zoom: Math.max(map.getZoom(), 16), padding: ridingPadding(), duration: 800 }, { following: true });

function answer(place) {
  waiting?.answer(place);
  waiting = null;
}
const answerHere = () => answer({ name: 'My location', at: fix.at });

function onPosition(position) {
  const before = fix;
  fix = readFix(position, fix);
  if (state.nav) return; // the ride draws the bike or car instead
  dot.classList.toggle('moving', fix.heading != null);
  motion ??= new Motion();
  motion.report(fix, performance.now());
  if (!before) {
    motion.step(performance.now(), 0);
    marker.setLngLat(motion.at).addTo(map);
    if (!state.from && !state.to) map.jumpTo({ center: fix.at, zoom: 14 }); // so searches look near here
    requestAnimationFrame(animate);
  }
  if (fix.accuracy <= GOOD_ENOUGH) answerHere();
  if (follow && fix.at !== before?.at) centre();
}

function onError(error) {
  const quiet = waiting?.quiet && !follow;
  if (error.code !== error.PERMISSION_DENIED) {
    if (!quiet && !fix) setStatus('Your location could not be found yet. Still trying.', true);
    return;
  }
  navigator.geolocation.clearWatch(watch);
  watch = fix = motion = null;
  answer(null);
  marker.remove();
  setFollow(false);
  if (!quiet) setStatus('Location is blocked. Allow location for this site in your browser settings.', true);
}

function animate(now) {
  if (!motion) return;
  dot.hidden = Boolean(state.nav);
  if (!state.nav) {
    motion.step(now, Math.min(1, Math.max(0, (now - previous) / 1000)));
    marker.setLngLat(motion.at).setRotation(motion.bearing);
  }
  previous = now;
  requestAnimationFrame(animate);
}

function start() {
  if (!('geolocation' in navigator)) {
    setStatus('This browser has no GPS support.', true);
    return answer(null);
  }
  watch ??= navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}

// The place where the phone is now, or null when it cannot be known.
export function whereAmI({ quiet = false } = {}) {
  answer(null); // only the newest request counts
  return new Promise((resolve) => {
    waiting = { quiet, answer: resolve };
    if (fix && fix.accuracy <= GOOD_ENOUGH) return answerHere();
    if (!quiet) setStatus('Finding your location…');
    start();
  });
}

// Fills in a field with where the phone is. `quiet` is for when nobody asked: no messages, and typing goes first.
export async function useMyLocation(end, { quiet = false } = {}) {
  const here = await whereAmI({ quiet });
  if (!here || (quiet && (state[end] || state.typed[end] || document.activeElement === $(`#${end}`)))) return;
  setPlace(end, here);
}

export async function setupLiveLocation() {
  $('#locate').onclick = () => {
    setFollow(true);
    start();
    if (fix) centre();
  };
  // Moving the map by hand, or showing a whole route, ends the following.
  map.on('movestart', (event) => {
    if (!event.following && (event.originalEvent || (state.from && state.to))) setFollow(false);
  });
  // Once location has been allowed, it is ready as soon as the app opens. The app never asks for it by itself on Home.
  const allowed = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (allowed?.state === 'granted') start();
}
