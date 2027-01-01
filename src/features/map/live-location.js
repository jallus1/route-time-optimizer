// My location: a blue dot where the phone is. It moves only when the phone really moves.
import * as maplibregl from '../../../assets/maplibre/maplibre-gl.mjs';
import { $, node, setStatus, warn } from '../../core/dom.js';
import { state } from '../../core/state.js';
import { Motion, readFix } from '../navigation/motion.js';
import { ridingPadding } from '../navigation/riding-view.js';
import { setPlace } from '../places/place-fields.js';
import { map } from './map.js';

const GOOD_ENOUGH = 100; // metres
const TOO_ROUGH = 5000; // metres. A PC without GPS may know no more than the city
const FRESH = 30000; // milliseconds
// Milliseconds to wait for a good position before using a rough one. A PC has no GPS, so waiting longer does not help there.
const PATIENCE = matchMedia('(pointer: coarse)').matches ? 8000 : 3000;
const LONGEST_WAIT = 24000; // milliseconds without any position at all

const dot = node('div', 'here');
dot.append(node('i'));
const marker = new maplibregl.Marker({ element: dot, rotationAlignment: 'map', pitchAlignment: 'map' });

let watch = null, fix = null, motion = null;
let seen = 0, started = 0; // when the last position came, and when it started listening
let drawn = null; // the last place given to the dot
let drawing = false, previous = 0, drawUntil = 0;
let follow = false; // keep the dot in the middle of the map
let waiting = []; // everyone who asked where the phone is: { quiet, answer, timer }

function setFollow(on) {
  follow = on;
  $('#locate').setAttribute('aria-pressed', on);
}

const centre = () => map.easeTo({ center: fix.at, zoom: Math.max(map.getZoom(), 16), padding: ridingPadding(), duration: 800 }, { following: true });

function answer(place) {
  const asked = waiting;
  waiting = [];
  asked.forEach((request) => { clearTimeout(request.timer); request.answer(place); });
}
const isGood = () => fix && fix.accuracy <= GOOD_ENOUGH;
const answerHere = () => answer({ name: 'My location', at: fix.at });

function onPosition(position) {
  fix = readFix(position, fix);
  seen = Date.now();
  if (state.nav) return; // the ride draws the bike or car instead
  dot.classList.toggle('moving', fix.heading != null);
  const first = !motion;
  motion ??= new Motion();
  motion.report(fix, performance.now());
  if (first) {
    motion.step(performance.now(), 0);
    marker.setLngLat(motion.at).addTo(map);
    if (!state.from && !state.to) map.jumpTo({ center: fix.at, zoom: 14 }); // so searches look near here
  }
  if (fix.at !== drawn) { // also right after a ride, which has moved the phone without moving the dot
    drawn = fix.at;
    draw();
    if (follow) centre();
  }
  if (isGood()) answerHere();
}

function onError(error) {
  if (error.code !== error.PERMISSION_DENIED) return; // it keeps trying, and giveUp() says when it takes too long
  const quiet = waiting.every((request) => request.quiet) && !follow;
  navigator.geolocation.clearWatch(watch);
  watch = fix = motion = drawn = null;
  answer(null);
  marker.remove();
  setFollow(false);
  if (!quiet) warn('Location is blocked', 'Allow location for this site in your browser settings.');
}

// Draws the dot only while it moves, so a phone or PC that stands still has nothing to do.
function draw() {
  drawUntil = performance.now() + 3000;
  if (drawing) return;
  drawing = true;
  previous = performance.now();
  requestAnimationFrame(animate);
}

function animate(now) {
  if (!motion || state.nav || now > drawUntil) {
    drawing = false;
    return;
  }
  motion.step(now, Math.min(1, Math.max(0, (now - previous) / 1000)));
  marker.setLngLat(motion.at).setRotation(motion.bearing);
  previous = now;
  requestAnimationFrame(animate);
}

function start() {
  if (!('geolocation' in navigator)) {
    warn('This browser cannot find your location', 'Use Pick on map instead.');
    return answer(null);
  }
  // A browser may go silent after one report, or after the phone slept. Starting again makes it look again.
  if (watch !== null && Date.now() - Math.max(seen, started) > FRESH) {
    navigator.geolocation.clearWatch(watch);
    watch = null;
  }
  if (watch !== null) return;
  started = Date.now();
  watch = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}

// No good position came in time. Uses a rough one if there is one, so that nobody waits for ever.
async function giveUp(request, waited) {
  if (!waiting.includes(request)) return;
  if (fix && fix.accuracy <= TOO_ROUGH) return answer({ name: 'My location', at: fix.at, approx: 'My location', within: fix.accuracy });
  const allowed = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (!waiting.includes(request)) return;
  if (allowed?.state === 'prompt' || (!fix && waited < LONGEST_WAIT)) { // still being asked for permission, or a slow first position
    request.timer = setTimeout(giveUp, PATIENCE, request, waited + PATIENCE);
    return;
  }
  const wanted = request.wanted();
  answer(null);
  if (!wanted) return;
  if (fix) warn(`This device knows your location only to about ${Math.round(fix.accuracy / 1000)} km`, 'Use Pick on map instead.');
  else warn('Your location was not found', 'Turn on location on this device, or use Pick on map.');
}

// The place where the phone is now, or null when it cannot be known. Always answers, unless it is `quiet`.
// `wanted` tells whether anyone still needs the answer. If not, there is no message about it.
export function whereAmI({ quiet = false, wanted = () => true } = {}) {
  return new Promise((resolve) => {
    const request = { quiet, wanted, answer: resolve };
    waiting.push(request);
    if (isGood() && Date.now() - seen < FRESH) return answerHere();
    if (quiet) return start();
    setStatus('Finding your location…');
    request.timer = setTimeout(giveUp, PATIENCE, request, PATIENCE);
    start();
  });
}

// Fills in a field with where the phone is. `quiet` is for when nobody asked: no messages.
// A place that was typed or picked while it was looking goes first.
export async function useMyLocation(end, { quiet = false } = {}) {
  const before = state[end];
  const here = await whereAmI({ quiet, wanted: () => state[end] === before });
  if (!here || state[end] !== before || document.activeElement === $(`#${end}`) || (quiet && state.typed[end])) return;
  setPlace(end, here);
}

export async function setupLiveLocation() {
  $('#locate').onclick = async () => {
    setFollow(true);
    if (fix) centre();
    const known = Boolean(fix);
    const here = await whereAmI({ quiet: known });
    if (!here) setFollow(false);
    else if (!known) setStatus('');
  };
  // Moving the map by hand, or showing a whole route, ends the following.
  map.on('movestart', (event) => {
    if (!event.following && (event.originalEvent || (state.from && state.to))) setFollow(false);
  });
  // Once location has been allowed, it is ready as soon as the app opens. The app never asks for it by itself on Home.
  const allowed = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (allowed?.state === 'granted') start();
}
