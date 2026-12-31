// The colours of roads, water, buildings and labels.
const COLOURS = {
  ground: '#e2e9ef', green: '#cde6c6', water: '#b3d8f0', minor: '#ffffff', major: '#ffffff', casing: '#c6d1db',
  building: '#f1f5f8', buildingEdge: '#c9d4dd', rail: '#b9c5d0', border: '#94a2b1', text: '#33405a', halo: '#f5f8fa', waterText: '#24608a', icons: 1,
};

const SKY = {
  'sky-color': '#bcdcf2', 'horizon-color': '#e8eef3', 'fog-color': '#e8eef3',
  'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.7,
};

const LABELS_ON_PHOTOS = { ...COLOURS, text: '#ffffff', halo: '#0b1010', waterText: '#a9dcf0' };

function coloursFor({ id, type, 'source-layer': source }, c) {
  if (type === 'background') return { 'background-color': c.ground };
  if (type === 'raster') return { 'raster-opacity': 0 };
  if (type === 'fill-extrusion') return { 'fill-extrusion-color': c.building, 'fill-extrusion-opacity': 0.9 };
  if (type === 'symbol') {
    const text = /^water/.test(source) ? c.waterText : c.text;
    if (/shield|arrow/.test(id)) return { 'icon-opacity': c.icons };
    return { 'text-color': text, 'text-halo-color': c.halo, 'text-halo-width': 1.3, 'icon-opacity': c.icons };
  }
  if (type === 'fill') {
    if (/wetland|pattern/.test(id)) return { 'fill-opacity': 0 };
    if (id === 'water') return { 'fill-color': c.water };
    if (id === 'building') return { 'fill-color': c.building, 'fill-outline-color': c.buildingEdge };
    if (/park|wood|grass|pitch|cemetery/.test(id)) return { 'fill-color': c.green };
    return { 'fill-color': c.ground };
  }
  if (type === 'line') {
    if (source === 'waterway') return { 'line-color': c.water };
    if (source === 'boundary') return { 'line-color': c.border };
    if (id === 'park_outline') return { 'line-color': c.green };
    if (/rail/.test(id)) return { 'line-color': c.rail };
    if (/casing/.test(id)) return { 'line-color': c.casing };
    return { 'line-color': /motorway|trunk|secondary/.test(id) ? c.major : c.minor };
  }
  return {};
}

// `layers` is the map style's own list, taken before the app adds its route.
// Colourful puts the style's own colours back. Satellite photos cover the roads and land,
// so only the names stay, in light text, and the buildings go. Tall buildings show only in 3D. In 2D their flat outlines stay on when zoomed in.
export function paintMap(map, layers, look, threeD) {
  const labels = look === 'satellite' ? LABELS_ON_PHOTOS : COLOURS;
  for (const layer of layers) {
    const wanted = coloursFor(layer, layer.type === 'symbol' ? labels : COLOURS);
    for (const [name, value] of Object.entries(wanted)) {
      map.setPaintProperty(layer.id, name, look === 'colourful' ? layer.paint?.[name] : value);
    }
    if (layer['source-layer'] !== 'building') continue;
    const tall = layer.type === 'fill-extrusion';
    map.setLayoutProperty(layer.id, 'visibility', look === 'satellite' || (tall && !threeD) ? 'none' : 'visible');
    if (!tall) map.setLayerZoomRange(layer.id, layer.minzoom ?? 0, threeD ? layer.maxzoom ?? 24 : 24);
  }
  map.setSky(SKY);
}
