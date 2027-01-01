// Start ride: live GPS navigation, rerouting and arrival.
import { $, setStatus, warn } from '../../core/dom.js';
import { formatKm, formatLength, formatMinutes } from '../../core/format.js';
import { metresBetween, thinLine } from '../../core/geometry.js';
import { go, measure } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { loadSettings, saveSettings } from '../../core/storage.js';
import { map, paint } from '../map/map.js';
import { Announcer } from './announcer.js';
import { Motion, readFix } from './motion.js';
import { arrowFor, clearRiding, drawDriven, drawSign, drawVehicle, showVehicleMarker } from './riding-view.js';
import { Tracker } from './tracker.js';
import { speak } from './voice.js';
import { drawPlaces } from '../places/place-fields.js';
import { routeChoice } from '../routes/route-finder.js';
import { drawMap } from '../routes/route-map.js';
import { KIND_NAMES, savingOf } from '../routes/route-words.js';
import { learnPace, secondsFor } from '../routes/travel-time.js';
import { addTrip } from '../trips/trip-log.js';
import { showArrived } from '../trips/trip-screens.js';
import { findAgain } from '../../services/route.service.js';

// The browser drops the lock whenever the app is hidden, so ask again on return.
async function keepScreenOn(nav) {
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (state.nav === nav) nav.lock = lock;
    else lock.release();
  } catch {
    if (state.nav === nav) nav.noLock = true;
  }
}

function followRoute(nav, route) {
  nav.tracker = new Tracker(route);
  nav.announcer = new Announcer();
  nav.offCount = 0;
  nav.slack = 0;
}

function startNavigation() {
  if (!('geolocation' in navigator)) return warn('This browser cannot find your location', 'Open the app in Chrome on your phone.');
  const nav = state.nav = { follow: true, fresh: true, nextReroute: 0, motion: new Motion(), metres: 0, request: new AbortController() };
  state.request?.abort(); // no late results during a ride
  setStatus('');
  const route = state.routes[state.selected];
  followRoute(nav, route);
  // What this ride is compared with, on the ride card and in the finished trip.
  const saving = savingOf(route, state.routes);
  nav.start = { from: state.from, kind: route.kind, line: thinLine(route.coords) };
  nav.rival = saving && { km: saving.against.km, name: KIND_NAMES[saving.against.kind], line: thinLine(saving.against.coords) };
  $('#trip-saving').hidden = !saving;
  if (saving) {
    $('#trip-saving strong').textContent = `You save ${formatKm(saving.km)} on this trip`;
    $('#trip-saving span').textContent = `Compared with ${saving.name}, ${formatKm(saving.against.km)}`;
  }
  $('#trip').className = route.kind;
  document.body.classList.add('navigating');
  go('ride');
  $('#trip').hidden = false;
  $('#speed').hidden = true;
  measure();
  paint();
  $('#recentre').hidden = true;
  $('#mute').hidden = !('speechSynthesis' in window);
  drawMap();
  drawSign('place', 'Finding you', 'Waiting for GPS…');
  drawTrip(nav);
  // iPhones and iPads only allow speech that starts from a tap, so speak now.
  speak('Starting navigation.');
  keepScreenOn(nav);
  nav.watch = navigator.geolocation.watchPosition(
    (position) => onPosition(nav, position),
    (error) => onPositionError(nav, error),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
  );
  requestAnimationFrame((now) => animate(nav, now, now));
}

// Clears the ride away. The caller opens the next screen.
export function endNavigation() {
  const { nav } = state;
  if (!nav) return;
  navigator.geolocation.clearWatch(nav.watch);
  nav.request.abort();
  nav.lock?.release();
  state.nav = null;
  document.body.classList.remove('navigating');
  paint();
  $('#trip').hidden = $('#recentre').hidden = true;
  measure();
  clearRiding();
  drawMap();
}

function stopRide() {
  window.speechSynthesis?.cancel();
  endNavigation();
  go('route', { replace: true });
}

function onPositionError(nav, error) {
  if (state.nav !== nav) return;
  if (error.code === error.PERMISSION_DENIED) {
    stopRide();
    warn('Location is blocked', 'Allow location for this site in your browser settings, then start again.');
  } else {
    drawSign('place', 'No GPS signal', 'Move to an open area. Navigation continues when the signal returns.');
  }
}

// Moves the vehicle: along the route while on it, otherwise to exactly where the phone is.
function moveVehicle(nav, along = null) {
  const { fix, tracker } = nav;
  nav.onRoute = along !== null;
  nav.motion.report(nav.onRoute ? { tracker, along, speed: fix.speed } : fix, performance.now());
  nav.located = true;
}

function onPosition(nav, position) {
  if (state.nav !== nav) return;
  const fix = readFix(position, nav.fix);
  if (fix.accuracy > 100) {
    drawSign('place', 'Weak GPS signal', 'Waiting for a more exact position.');
    return;
  }
  nav.fix = fix;
  $('#speed').hidden = false;
  $('#speed strong').textContent = Math.round(fix.speed * 3.6);
  if (nav.rerouting) return moveVehicle(nav);

  const match = nav.tracker.locate(fix);
  const close = Math.max(45, fix.accuracy * 1.5);
  const limit = close + nav.slack;
  if (nav.fresh) {
    // First position after a new route. Starting a little way off it, such as
    // inside a gate or car park, is normal and should not trigger a reroute.
    nav.fresh = false;
    if (match.distance > 120 && !nav.rerouted) {
      moveVehicle(nav);
      return reroute(nav, 'Finding a route from where you are.');
    }
    nav.slack = match.distance > 45 ? match.distance : 0;
    nav.started = { time: fix.time, along: match.along };
    nav.began ??= fix.time;
    nav.skipped ??= match.along; // metres of the route that were already behind you at the start
  } else if (match.distance > limit || match.wrongWay) {
    // Off the route, or on it but heading the wrong way. Wait for a few reports first, since one can be a GPS glitch.
    nav.offCount++;
    moveVehicle(nav);
    if (nav.offCount >= (match.wrongWay ? 5 : 3)) reroute(nav, 'Rerouting.');
    return;
  }
  if (match.distance <= 45) nav.slack = 0;
  nav.offCount = 0;
  nav.tracker.along = match.along;
  moveVehicle(nav, match.distance <= close ? match.along : null);

  const { tracker } = nav;
  const nearEnd = metresBetween(fix.at, state.to.at) < 35 && tracker.total - match.along < 150;
  if (tracker.total - match.along < 25 || nearEnd) return arrive(nav, fix.time);

  const words = nav.announcer.next(tracker, fix.speed);
  if (words) speak(words);
  const { step, metres } = tracker.upcoming();
  drawSign(arrowFor(step), formatLength(metres), step.text);
  drawTrip(nav);
}

function drawTrip(nav) {
  const { tracker } = nav;
  const left = 1 - tracker.along / tracker.total;
  const seconds = secondsFor(tracker.route) * left;
  const arrival = new Date(Date.now() + seconds * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#trip-main').textContent = `${formatMinutes(seconds)} to go`;
  $('#trip-detail').textContent = `${formatLength(tracker.total * left)} left on the ${KIND_NAMES[tracker.route.kind].toLowerCase()}, arrive ${arrival}${nav.noLock ? '. Screen may turn off.' : ''}`;
  const done = `${100 - 100 * left}%`;
  $('#trip-done').style.width = $('#trip-here').style.left = done;
  $('#trip-progress').setAttribute('aria-valuenow', Math.round(100 - 100 * left));
}

async function reroute(nav, words) {
  if (nav.rerouting || Date.now() < nav.nextReroute) return;
  nav.rerouting = true;
  drawSign('round', 'Rerouting', 'Finding a new route from here…');
  speak(words);
  try {
    const route = await findAgain(nav.fix.at, state.to.at, {
      ...routeChoice(), old: nav.tracker.route, heading: nav.fix.heading, signal: nav.request.signal,
    });
    if (state.nav !== nav) return;
    nav.metres += Math.max(0, nav.tracker.along - (nav.started?.along ?? 0));
    state.from = { name: 'My location', at: nav.fix.at };
    state.found = []; // looked up again when Bike or Car is tapped
    state.routes = [route];
    $('#trip-saving').hidden = true; // the numbers were for the old route
    state.selected = 0;
    nav.fresh = nav.rerouted = true;
    followRoute(nav, route);
    drawPlaces();
    drawMap();
    speak(route.steps[0].text);
    nav.nextReroute = Date.now() + 8000;
  } catch (error) {
    if (state.nav !== nav || error.name === 'AbortError') return;
    nav.nextReroute = Date.now() + 5000;
    drawSign('place', 'No new route', 'Check your internet. Trying again shortly.');
  } finally {
    nav.rerouting = false;
  }
}

function arrive(nav, time) {
  const { tracker, started } = nav;
  // Learn only from rides that covered nearly the whole route without a reroute.
  if (!nav.rerouted && started.along < tracker.total * 0.1 && tracker.total > 1000) {
    const paces = loadSettings().pace ?? {};
    const old = paces[state.vehicle];
    const share = (tracker.along - started.along) / tracker.total;
    paces[state.vehicle] = {
      factor: learnPace(old?.factor, (time - started.time) / 1000, tracker.route.seconds * share),
      rides: (old?.rides ?? 0) + 1,
    };
    saveSettings({ pace: paces });
  }
  speak('You have arrived.');
  endNavigation();
  const { from, kind, line } = nav.start;
  showArrived(addTrip({
    from, to: state.to, vehicle: state.vehicle, kind, line,
    km: (nav.metres + tracker.along - started.along) / 1000,
    seconds: (time - nav.began) / 1000,
    rival: nav.rival && { km: Math.max(0, nav.rival.km - nav.skipped / 1000), name: nav.rival.name }, // compared over the part you rode
    rivalLine: nav.rival?.line ?? null,
  }));
}

// GPS reports about once a second. This moves the vehicle smoothly between reports.
function animate(nav, now, previous) {
  if (state.nav !== nav) return;
  const seconds = Math.min(1, (now - previous) / 1000);
  const { motion } = nav;
  if (nav.located) {
    const first = !motion.at;
    motion.step(now, seconds);
    if (first) showVehicleMarker(motion.at);
    drawVehicle(motion.at, motion.bearing, { seconds, speed: nav.fix.speed, follow: nav.follow });
    if (nav.onRoute) drawDriven(nav.tracker, nav.started.along, motion.along, now);
  }
  requestAnimationFrame((next) => animate(nav, next, now));
}

export function setupLiveRide() {
  document.addEventListener('visibilitychange', () => {
    if (state.nav && document.visibilityState === 'visible') keepScreenOn(state.nav);
  });

  // Touching the map during navigation lets you look around until you recentre.
  for (const type of ['pointerdown', 'wheel']) {
    map.getCanvasContainer().addEventListener(type, () => {
      if (!state.nav?.located) return;
      state.nav.follow = false;
      $('#recentre').hidden = false;
    }, { capture: true, passive: true });
  }
  $('#recentre').onclick = () => {
    state.nav.follow = true;
    $('#recentre').hidden = true;
  };
  $('#navigate').onclick = startNavigation;
  $('#end').onclick = stopRide;
  // Shows every route again, now from where you are.
  $('#change').onclick = () => {
    const at = state.nav?.fix?.at;
    if (at) {
      state.from = { name: 'My location', at };
      state.found = []; // looked up again when the route screen opens
    }
    stopRide();
  };
}
