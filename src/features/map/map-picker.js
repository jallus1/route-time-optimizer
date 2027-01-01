// The Map menu: a clean, colourful or satellite map, and the keys for this device.
// Its Live traffic box is in traffic/traffic-view.js.
import { $, fillWarning, warn } from '../../core/dom.js';
import { OLA_KEY, saveKey, TOMTOM_KEY } from '../../core/keys.js';
import { Problem, serviceName } from '../../core/problems.js';
import { settings, state } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';
import { refusedKeys } from '../../services/ask.js';
import { checkOlaKey } from '../../services/ola-search.service.js';
import { hasSatellite } from '../../services/satellite.service.js';
import { checkTomTomKey } from '../../services/traffic.service.js';
import { paint } from './map.js';

const looks = [...document.querySelectorAll('[data-look]')];

function choose(look) {
  state.look = look;
  looks.forEach((button) => button.setAttribute('aria-pressed', button.dataset.look === look));
  paint();
}

// `help` is what to check when the service does not accept the key.
const KEYS = {
  ola: {
    key: OLA_KEY, check: checkOlaKey,
    help: `Copy the API key from Ola’s Credentials page, not the Client ID or Client secret. If you filled in Allowed domains there, add ${location.hostname}. A new key can need a few minutes to start.`,
  },
  tomtom: {
    key: TOMTOM_KEY, check: checkTomTomKey,
    help: 'Copy the whole key again from my.tomtom.com/keys. A deleted key stops working.',
  },
};

// The box for one key. It shows only when the key is missing, or when the service did not accept it.
function setupKeyBox(name) {
  const { key, check, help } = KEYS[name];
  const box = $(`[data-key=${name}]`);
  const [form, warning, input, save] = ['form', '.warning', 'input', '.key-row button'].map((part) => box.querySelector(part));
  const tell = (title, advice) => {
    fillWarning(warning, title, advice);
    warning.hidden = false;
  };
  const draw = () => {
    const refused = refusedKeys.has(name);
    form.hidden = Boolean(key) && !refused;
    warning.hidden = true;
    if (refused) tell(`${serviceName(name)} did not accept your key`, help);
  };

  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return tell('The box is empty', 'Paste your key first, then tap Save.');
    save.disabled = true;
    save.textContent = 'Checking…';
    const problem = await check(text);
    if (problem?.key) { // any other problem, such as no internet, says nothing about the key
      save.disabled = false;
      save.textContent = 'Save';
      return tell(`${serviceName(name)} did not accept this key`, help);
    }
    saveKey(name, text);
    location.reload(); // every service reads its key when the app starts
  };
  $('#map-picker').addEventListener('beforetoggle', draw); // a key can also be refused later on
}

// Opens the menu, where the box of a refused key says what to check.
export const openKeys = () => $('#map-picker').showPopover();

// Puts a problem on the open screen. `retry` adds a Try again button.
export function showProblem(error, retry) {
  if (!(error instanceof Problem)) {
    console.error(error);
    return warn('Something went wrong', 'Close the app, open it and try again.');
  }
  warn(error.message, error.advice, error.key ? { text: 'Fix my key', run: openKeys } : retry && { text: 'Try again', run: retry });
}

export function setupMapPicker() {
  $('[data-look=satellite]').hidden = !hasSatellite;
  looks.forEach((button) => { button.onclick = () => { choose(button.dataset.look); saveSettings({ look: state.look }); }; });
  choose(looks.some(({ dataset, hidden }) => dataset.look === settings.look && !hidden) ? settings.look : 'clean');
  Object.keys(KEYS).forEach(setupKeyBox);
}
