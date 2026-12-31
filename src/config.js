// The app's settings, like environment.ts in an Angular project.
// Everything here is public once the app is online. Keys do not belong here: see core/keys.js.

// Finds routes. To use your own Valhalla server, change this (e.g. http://localhost:8002).
export const VALHALLA_URL = 'https://valhalla1.openstreetmap.de';

// Searches for places by name.
export const PLACE_SEARCH_URL = 'https://photon.komoot.io/api/';

// Live traffic, satellite photos and exact addresses. Used only when there is a key.
export const TOMTOM_URL = 'https://api.tomtom.com';

// The map's roads, buildings and labels. features/map/map-colours.js sets the colours.
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

// A second language under the English place names: te Telugu, hi Hindi, ta Tamil, kn Kannada. '' for English only.
export const MAP_LANGUAGE = 'te';
