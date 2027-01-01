// The Live traffic box in the Map menu, the coloured trip bar and slow roads on the map.
import { $, node, setStatus } from '../../core/dom.js';
import { state } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';
import { collection, line, map, paint } from '../map/map.js';
import { showProblem } from '../map/map-picker.js';
import { Tracker } from '../navigation/tracker.js';
import { checkTraffic, describe, hasTraffic } from '../../services/traffic.service.js';

function drawSlowRoads(route) {
  const slow = (route && state.traffic && route.traffic?.sections || []).filter(({ level }) => level === 'slow' || level === 'jam');
  const tracker = slow.length && new Tracker(route);
  map.getSource('slow').setData(collection(slow.map(({ level, start, end }) => (
    { ...line(tracker.between(start, end)), properties: { level } }))));
}

function drawBar(traffic) {
  $('#traffic-bar').hidden = !traffic;
  if (!traffic) return;
  const bar = $('#traffic-bar .bar');
  bar.replaceChildren(...traffic.sections.map(({ level, start, end }) => {
    const part = node('span', level);
    part.style.flexGrow = end - start;
    return part;
  }));
  const words = describe(traffic);
  bar.setAttribute('aria-label', `Traffic along the trip. ${words}`);
  $('#traffic-bar p').textContent = words;
}

// Only while planning: TomTom's terms do not allow its traffic in turn-by-turn navigation.
export async function updateTraffic(route) {
  state.trafficRequest?.abort();
  if (state.nav) return drawSlowRoads(null);
  drawSlowRoads(route);
  if (!route || !state.traffic) return drawBar(null);
  const request = state.trafficRequest = new AbortController();
  if (!route.traffic) drawBar(null);
  try {
    const traffic = await checkTraffic(route, request.signal);
    if (request.signal.aborted) return;
    drawSlowRoads(route);
    drawBar(traffic);
  } catch (error) {
    if (request.signal.aborted) return;
    drawBar(null);
    showProblem(error);
  }
}

export function setupTraffic() {
  $('#traffic-option').hidden = !hasTraffic;
  $('#show-traffic').checked = state.traffic;
  $('#show-traffic').onchange = () => {
    state.traffic = $('#show-traffic').checked;
    saveSettings({ traffic: state.traffic });
    setStatus('');
    paint();
    updateTraffic(state.routes[state.selected]);
  };
}
