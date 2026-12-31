// The 3D button. The map is flat (2D) unless it is switched on.
import { $ } from '../../core/dom.js';
import { settings, state } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';
import { MAX_TILT, map, paint } from './map.js';

function draw() {
  $('#view').setAttribute('aria-pressed', state.threeD);
}

export function setupView() {
  draw();
  $('#view').onclick = () => {
    state.threeD = settings.threeD = !state.threeD;
    saveSettings({ threeD: state.threeD });
    draw();
    paint(); // shows or hides the tall buildings
    if (state.threeD) map.setMaxPitch(MAX_TILT);
    if (state.nav?.follow) { // the ride moves the camera itself
      if (!state.threeD) map.setMaxPitch(0);
      return;
    }
    map.easeTo({ pitch: state.threeD ? 50 : 0, duration: 600 });
    if (!state.threeD) map.once('moveend', () => { if (!state.threeD) map.setMaxPitch(0); });
  };
}
