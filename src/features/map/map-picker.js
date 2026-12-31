// The Map menu: a clean, colourful or satellite map, and the TomTom key for this device.
// Its Live traffic box is in traffic/traffic-view.js.
import { $ } from '../../core/dom.js';
import { isKeySaved, saveKey } from '../../core/keys.js';
import { settings, state } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';
import { hasSatellite } from '../../services/satellite.service.js';
import { hasTraffic } from '../../services/traffic.service.js';
import { paint } from './map.js';

const looks = [...document.querySelectorAll('[data-look]')];

function choose(look) {
  state.look = look;
  looks.forEach((button) => button.setAttribute('aria-pressed', button.dataset.look === look));
  paint();
}

function setupKey() {
  $('#key-form').hidden = hasTraffic;
  $('#forget-key').hidden = !isKeySaved();
  $('#key-form').onsubmit = (event) => {
    event.preventDefault();
    const text = $('#key').value.trim();
    if (!text) return;
    saveKey(text);
    location.reload(); // every service reads the key when the app starts
  };
  $('#forget-key').onclick = () => { saveKey(''); location.reload(); };
}

export function setupMapPicker() {
  $('[data-look=satellite]').hidden = !hasSatellite;
  looks.forEach((button) => { button.onclick = () => { choose(button.dataset.look); saveSettings({ look: state.look }); }; });
  choose(looks.some(({ dataset, hidden }) => dataset.look === settings.look && !hidden) ? settings.look : 'clean');
  setupKey();
}
