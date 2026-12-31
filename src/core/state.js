// What the app knows right now. Every feature reads and changes this one object.
import { hasTraffic } from '../services/traffic.service.js';
import { loadSettings } from './storage.js';

export const settings = loadSettings();

export const state = {
  screen: '', // the open screen, set by screens.js

  // Places
  from: null, to: null,
  adding: null, // the address on the "Add a place" screen
  field: 'to', // the field that My location, Pick on map and saved places fill in
  typed: { from: '', to: '', adding: '' }, // text that has not been matched to a place yet

  // Routes
  vehicle: null, // bike or car, chosen after both places
  prefer: settings.prefer ?? 'km', // which route to choose first: fewest km, or least time
  found: [], // every route between the two places
  routes: [], selected: 0, // the ones for the chosen vehicle, best first
  picked: false, // true after tapping a route, so a late result does not change it
  request: null, // the route search under way, so that it can be stopped

  // Ride
  nav: null, // the ride under way

  // Map
  threeD: settings.threeD === true, // flat unless 3D is switched on
  look: 'clean', // clean, colourful or satellite
  traffic: hasTraffic && settings.traffic !== false,
};
