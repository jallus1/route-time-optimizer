// Starts the app: switches on each feature, then opens Home or the trip in the link.
import { readTrip } from './core/links.js';
import { go, setupScreens } from './core/screens.js';
import { state } from './core/state.js';
import { setupLiveLocation } from './features/map/live-location.js';
import { setupMapPicker } from './features/map/map-picker.js';
import { setupView } from './features/map/view.js';
import { endNavigation, setupLiveRide } from './features/navigation/live-ride.js';
import { setupVoice } from './features/navigation/voice.js';
import { setupPicking } from './features/places/pick-place.js';
import { setupPlaceFields } from './features/places/place-fields.js';
import { setupPlaceSearch } from './features/places/place-search-box.js';
import { setupSavedPlaces } from './features/places/saved-places.js';
import { refresh, setupRouteFinder } from './features/routes/route-finder.js';
import { setupRouteMap } from './features/routes/route-map.js';
import { setupRouteOptions, setVehicle } from './features/routes/route-options.js';
import { setupRoutePanel } from './features/routes/route-panel.js';
import { setupTraffic } from './features/traffic/traffic-view.js';
import { setupTripScreens } from './features/trips/trip-screens.js';

function openTripFromLink() {
  const { from, to, vehicle } = readTrip(location.hash);
  if (!from || !to) return;
  endNavigation(); // before the places change, because it redraws the old route
  // Take the addresses back out of the address bar and browser history.
  history.replaceState(history.state, '', location.pathname + location.search);
  Object.assign(state, { from, to, found: [], routes: [] });
  setVehicle(vehicle);
  if (state.screen === 'route') refresh();
  else go('route');
}

setupMapPicker();
setupView();
setupPlaceSearch();
setupPlaceFields();
setupSavedPlaces();
setupPicking();
setupRouteOptions();
setupRouteFinder();
setupRoutePanel();
setupRouteMap();
setupTraffic();
setupVoice();
setupLiveRide();
setupTripScreens();
setupScreens(); // opens Home, so it comes after the features that draw it
setupLiveLocation();

window.addEventListener('hashchange', openTripFromLink);
openTripFromLink();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
