// The map: its layers, pins and colours.
import * as maplibregl from '../../../assets/maplibre/maplibre-gl.mjs';
import { MAP_LANGUAGE, MAP_STYLE_URL } from '../../config.js';
import { $, icon, node } from '../../core/dom.js';
import { stacked } from '../../core/screens.js';
import { state } from '../../core/state.js';
import { paintMap } from './map-colours.js';
import { hasOla } from '../../services/ola-search.service.js';
import { hasSatellite, satelliteTiles } from '../../services/satellite.service.js';
import { hasTraffic, trafficTiles } from '../../services/traffic.service.js';

// The free map style checks the length of every road number, even on roads that have none,
// which fills the console with warnings. This skips those roads.
function quietRoadNumbers() {
  for (const { id, filter } of baseLayers) {
    if (JSON.stringify(filter ?? '').includes('["get","ref_length"]')) map.setFilter(id, ['all', ['has', 'ref_length'], filter]);
  }
}

function addSecondLanguage() {
  if (!MAP_LANGUAGE) return;
  const second = `name:${MAP_LANGUAGE}`;
  for (const layer of baseLayers) {
    if (layer['source-layer'] !== 'place' || !layer.layout?.['text-field']) continue;
    map.setLayoutProperty(layer.id, 'text-field', ['case', ['has', second],
      ['concat', ['coalesce', ['get', 'name:en'], ['get', 'name']], '\n', ['get', second]], layer.layout['text-field']]);
  }
}

const HOME_VIEW = [78.4747, 17.3850];

export const MAX_TILT = 75; // in 3D. In 2D the map cannot tilt at all

export const map = new maplibregl.Map({
  container: 'map',
  style: MAP_STYLE_URL,
  center: HOME_VIEW, zoom: 11, pitch: state.threeD ? 50 : 0, maxPitch: state.threeD ? MAX_TILT : 0,
  attributionControl: false,
});

// The map style names some small icons it does not include. Leave those blank.
map.setMissingStyleImageResolver((id) => { map.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) }); });

map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: hasOla ? 'Address search by Ola Maps' : undefined }), stacked.matches ? 'bottom-left' : 'bottom-right');
map.addControl(new maplibregl.ScaleControl(), 'bottom-right');
map.addControl(new maplibregl.NavigationControl(), 'bottom-right');

const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

export const line = (coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } });

export const collection = (features) => ({ type: 'FeatureCollection', features });

function chevron() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(11, 7);
  ctx.lineTo(21, 16);
  ctx.lineTo(11, 25);
  ctx.stroke();
  return ctx.getImageData(0, 0, 32, 32);
}

let baseLayers = [];

export const mapReady = new Promise((resolve) => map.once('style.load', () => {
  baseLayers = map.getStyle().layers;
  quietRoadNumbers();
  addSecondLanguage();
  map.addImage('chevron', chevron(), { pixelRatio: 2 });
  if (hasSatellite) {
    map.addSource('satellite', { type: 'raster', tiles: [satelliteTiles()], tileSize: 256, maxzoom: 19, attribution: '© TomTom' });
    map.addLayer({ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }, 'building');
  }
  if (hasTraffic) {
    map.addSource('traffic', { type: 'raster', tiles: [trafficTiles()], tileSize: 512, attribution: '© TomTom' });
    map.addLayer({ id: 'traffic', type: 'raster', source: 'traffic', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.6 } }, 'building');
  }
  map.addSource('slow', { type: 'geojson', data: collection([]) });
  map.addSource('others', { type: 'geojson', data: collection([]) });
  map.addSource('best', { type: 'geojson', data: collection([]) });
  map.addSource('driven', { type: 'geojson', data: collection([]) });
  map.addSource('last-stretch', { type: 'geojson', data: collection([]) });
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  const width = (scale) => ['interpolate', ['linear'], ['zoom'], 12, 5 * scale, 17, 14 * scale];
  map.addLayer({ id: 'others', type: 'line', source: 'others', layout: round, paint: { 'line-width': width(0.75) } });
  map.addLayer({ id: 'last-stretch', type: 'line', source: 'last-stretch', layout: round, paint: { 'line-width': width(0.8), 'line-dasharray': [0.1, 1.8] } });
  map.addLayer({ id: 'best-edge', type: 'line', source: 'best', layout: round, paint: { 'line-width': width(1.6) } });
  map.addLayer({ id: 'best', type: 'line', source: 'best', layout: round, paint: { 'line-width': width(1) } });
  map.addLayer({ id: 'slow', type: 'line', source: 'slow', layout: round, paint: { 'line-width': width(1) } });
  map.addLayer({
    id: 'best-arrows', type: 'symbol', source: 'best',
    layout: {
      'symbol-placement': 'line', 'symbol-spacing': 70, 'icon-image': 'chevron',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 17, 1],
      'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
    },
  });
  map.addLayer({ id: 'driven', type: 'line', source: 'driven', layout: round, paint: { 'line-width': width(1.05) } }); // the part already done
  paint();
  // The map credit folds into its small "i" button after everyone has had time to see it.
  map.once('idle', () => setTimeout(() => {
    const credit = $('.maplibregl-ctrl-attrib');
    credit?.classList.remove('maplibregl-compact-show');
    credit?.removeAttribute('open');
  }, 6000));
  resolve();
}));

function pin(text, className, picture) {
  const element = node('div', `pin ${className}`);
  element.append(icon(picture), node('span', '', text));
  element.title = `${text} point. Drag to move it.`;
  return new maplibregl.Marker({ element });
}

export const pins = { from: pin('Start', 'start', 'go'), to: pin('End', 'end', 'flag') };

export function paint() {
  if (!baseLayers.length) return;
  // Traffic and satellite photos come from TomTom, whose terms do not allow them during navigation.
  const look = state.nav && state.look === 'satellite' ? 'clean' : state.look;
  paintMap(map, baseLayers, look, state.threeD);
  if (hasSatellite) map.setLayoutProperty('satellite', 'visibility', look === 'satellite' ? 'visible' : 'none');
  map.setPaintProperty('best-edge', 'line-color', colour('route-edge'));
  const byKind = (rest) => ['match', ['get', 'kind'], ['easy', 'best'], colour('route'), ['fast', 'next'], colour('fast'), rest];
  map.setPaintProperty('others', 'line-color', byKind(colour('unknown')));
  map.setPaintProperty('best', 'line-color', byKind(colour('route')));
  map.setPaintProperty('last-stretch', 'line-color', byKind(colour('route')));
  map.setPaintProperty('driven', 'line-color', colour('unknown'));
  map.setPaintProperty('slow', 'line-color', ['match', ['get', 'level'], 'jam', colour('jam'), colour('slow')]);
  if (hasTraffic) map.setLayoutProperty('traffic', 'visibility', state.traffic && !state.nav ? 'visible' : 'none');
}
