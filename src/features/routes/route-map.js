// The drawn side of a route: lines and distance labels on the map.
import * as maplibregl from '../../../assets/maplibre/maplibre-gl.mjs';
import { $, node } from '../../core/dom.js';
import { formatKm, formatMinutes } from '../../core/format.js';
import { bearingBetween, labelPoint, metresBetween } from '../../core/geometry.js';
import { stacked } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { collection, line, map } from '../map/map.js';
import { ridingPadding } from '../navigation/riding-view.js';
import { pick } from './route-finder.js';
import { isMain } from './route-words.js';
import { secondsFor } from './travel-time.js';
import { updateTraffic } from '../traffic/traffic-view.js';

const tags = [];

export function drawMap() {
  if (!map.getSource('best')) return; // the map is still opening
  const route = state.routes[state.selected];
  tags.splice(0).forEach((tag) => tag.remove());
  if (state.vehicle && !state.nav) state.routes.forEach((r, index) => {
    if (!isMain(r) && index !== state.selected) return; // the others are in the list
    const button = node('button', `tag ${r.kind}`);
    button.type = 'button';
    button.setAttribute('aria-pressed', index === state.selected);
    button.append(node('strong', '', formatKm(r.km)), node('span', '', formatMinutes(secondsFor(r))));
    button.onclick = (event) => { event.stopPropagation(); pick(index); };
    tags.push(new maplibregl.Marker({ element: button, anchor: index ? 'top' : 'bottom', offset: [0, index ? 10 : -10] })
      .setLngLat(labelPoint(r, state.routes.filter((other) => other !== r))).addTo(map));
  });
  const others = state.routes
    .map((r, index) => ({ ...line(r.coords), properties: { index, kind: r.kind } }))
    .filter((_, index) => index !== state.selected)
    .sort((a, b) => isMain(a.properties) - isMain(b.properties)); // the main ones on top
  map.getSource('others').setData(collection(state.nav ? [] : others));
  const drawn = (coords) => ({ ...line(coords), properties: { kind: route.kind } });
  map.getSource('best').setData(collection(route ? [drawn(route.coords)] : []));
  // Routes stop on the nearest road. Dots show the last stretch to the address itself.
  const ends = route ? [[state.from.at, route.coords[0]], [route.coords.at(-1), state.to.at]] : [];
  map.getSource('last-stretch').setData(collection(ends.filter(([a, b]) => metresBetween(a, b) > 15).map(drawn)));
  updateTraffic(route);
}

export function showWholeRoute() {
  const route = state.routes[state.selected];
  if (!route) return;
  const bounds = new maplibregl.LngLatBounds();
  route.coords.forEach((c) => bounds.extend(c));
  const padding = stacked.matches
    ? { top: $('#trip-places').getBoundingClientRect().bottom + 30, bottom: Math.min($('#panel').offsetHeight + 50, innerHeight * 0.66), left: 45, right: 85 }
    : { top: 110, bottom: 60, left: 460, right: 100 };
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); // the map adds any earlier padding to this one
  map.fitBounds(bounds, { padding, pitch: !state.threeD ? 0 : stacked.matches ? 20 : 45, // flatter on a phone, where the map is small
    bearing: 0, duration: 1200, maxZoom: 17 });
}

export function showStep(route, step) {
  const last = route.coords.length - 1;
  const here = route.coords[step.start];
  const bearing = step.start >= last ? map.getBearing() : bearingBetween(here, route.coords[step.start + 1]);
  map.flyTo({ center: here, zoom: 17, pitch: state.threeD ? 62 : 0, bearing, padding: ridingPadding() });
}

export function setupRouteMap() {
  map.on('click', 'others', (event) => {
    if (state.screen === 'route') pick(event.features[0].properties.index);
  });
}
