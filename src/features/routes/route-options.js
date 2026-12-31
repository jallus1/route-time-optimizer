// Bike or car, and avoiding tolls.
import { $, press } from '../../core/dom.js';
import { state } from '../../core/state.js';
import { applyRanking, showVehicle } from './route-finder.js';

const vehicleButtons = [...document.querySelectorAll('button[data-vehicle]')];

// null means not chosen yet.
export function setVehicle(vehicle) {
  state.vehicle = vehicle;
  press(vehicleButtons, vehicleButtons.find((button) => button.dataset.vehicle === vehicle));
  $('#toll-option').hidden = vehicle !== 'car';
  $('#end').textContent = vehicle === 'car' ? 'End drive' : 'End ride';
}

export function setupRouteOptions() {
  vehicleButtons.forEach((button) => button.onclick = () => {
    if (state.vehicle === button.dataset.vehicle) return;
    setVehicle(button.dataset.vehicle);
    showVehicle();
  });
  $('#avoid-tolls').onchange = () => {
    state.picked = false;
    if (state.found.length) applyRanking();
  };
}
