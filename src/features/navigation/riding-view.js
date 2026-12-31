// What a ride looks like: the bike or car, the moving map and the next-turn card.
import * as maplibregl from '../../../assets/maplibre/maplibre-gl.mjs';
import { $, iconLink, node } from '../../core/dom.js';
import { covered, stacked } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { collection, line, map } from '../map/map.js';
import { turnTowards } from './motion.js';

// Two pictures of the bike or car: from above for the flat map, and from behind for riding in 3D.
const vehicleElement = node('div', 'vehicle');
const pictures = { top: node('img', 'top'), behind: node('img', 'behind') };
for (const picture of Object.values(pictures)) picture.alt = '';
vehicleElement.append(pictures.top, pictures.behind);

const vehicleMarker = new maplibregl.Marker({ element: vehicleElement, rotationAlignment: 'map', pitchAlignment: 'map' });

const calm = matchMedia('(prefers-reduced-motion: reduce)');

let camera = null; // where the map is turned and zoomed, while it follows the vehicle
let lean = 0, lastBearing = null, drivenAt = 0;

export function showVehicleMarker(at) {
  const vehicle = state.vehicle ?? 'bike';
  for (const [side, picture] of Object.entries(pictures)) picture.src = `assets/vehicles/${vehicle}-${side}.png`;
  vehicleElement.classList.toggle('car', vehicle === 'car');
  camera = lastBearing = null;
  lean = 0;
  vehicleMarker.setLngLat(at).addTo(map);
}

// Valhalla's numbered manoeuvre types. In India U-turns are made to the right.
export function arrowFor(step) {
  const { type } = step;
  if (/right u-turn/i.test(step.text)) return 'uturn-right';
  if ([4, 5, 6].includes(type)) return 'place';
  if ([12, 13].includes(type)) return 'uturn-left';
  if ([9, 18, 20, 23].includes(type)) return 'slight-right';
  if ([10, 11].includes(type)) return 'right';
  if ([14, 15].includes(type)) return 'left';
  if ([16, 19, 21, 24].includes(type)) return 'slight-left';
  if ([26, 27].includes(type)) return 'round';
  return 'straight';
}

export function ridingPadding() {
  if (state.nav) { // low on the screen to show more road ahead, but clear of the trip card
    return { top: Math.max(0, Math.min(200, innerHeight / 5, innerHeight - 2 * (covered + 75))), bottom: 0, left: 0, right: 0 };
  }
  return stacked.matches ? { top: 130, bottom: Math.min($('#panel').offsetHeight, innerHeight * 0.45), left: 0, right: 0 } : { top: 180, bottom: 0, left: 400, right: 0 };
}

// A bike leans into a turn, as a real one does at that speed. A car's body rolls a little the other way.
function leanFor(bearing, speed, seconds) {
  const turning = lastBearing === null || !seconds ? 0 : (bearing - lastBearing) / seconds;
  lastBearing = bearing;
  const angle = (Math.atan((speed * turning * Math.PI) / 180 / 9.8) * 180) / Math.PI;
  const wanted = state.vehicle === 'car' ? -angle / 8 : Math.max(-30, Math.min(30, angle));
  lean += (wanted - lean) * Math.min(1, seconds * 4);
  return calm.matches ? 0 : lean;
}

// Called for every frame. `speed` is in metres a second.
export function drawVehicle(at, bearing, { seconds, speed = 0, follow = true }) {
  const behind = state.threeD && follow;
  vehicleElement.classList.toggle('from-behind', behind);
  vehicleElement.style.setProperty('--lean', `${leanFor(bearing, speed, seconds).toFixed(1)}deg`);
  vehicleMarker.setPitchAlignment(behind ? 'viewport' : 'map').setLngLat(at).setRotation(bearing);
  if (!follow) {
    camera = null;
    return;
  }
  camera ??= { bearing: map.getBearing(), zoom: map.getZoom(), pitch: map.getPitch() };
  // The vehicle turns first and the map follows a moment later. Faster means zoomed out more, to see further ahead.
  const ease = calm.matches ? 1 : Math.min(1, seconds * 2);
  const zoom = 17.5 - Math.min(speed, 28) / 20;
  camera.bearing = turnTowards(camera.bearing, bearing, ease);
  camera.zoom += (zoom - camera.zoom) * ease;
  camera.pitch += ((state.threeD ? 60 : 0) - camera.pitch) * ease;
  if (!state.threeD && camera.pitch < 0.5) {
    camera.pitch = 0;
    if (map.getMaxPitch()) map.setMaxPitch(0);
  }
  map.jumpTo({ center: at, ...camera, padding: ridingPadding() });
}

// The road already covered turns grey behind the vehicle. Long routes are redrawn less often, to save battery.
export function drawDriven(tracker, from, to, now) {
  if (now - drivenAt < (tracker.route.coords.length < 2000 ? 200 : 1000)) return;
  drivenAt = now;
  map.getSource('driven').setData(collection(to > from ? [line(tracker.between(from, to))] : []));
}

export function drawSign(arrow, distance, text) {
  $('#sign').hidden = false;
  $('#sign-arrow').setAttribute('href', iconLink(arrow));
  $('#sign-distance').textContent = distance;
  $('#sign-text').textContent = text;
}

export function clearRiding() {
  vehicleMarker.remove();
  map.getSource('driven').setData(collection([]));
  if (!state.threeD) map.setMaxPitch(0);
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  $('#sign').hidden = true;
}
