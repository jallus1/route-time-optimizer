// Speaks out loud, and the mute button.
import { $, iconLink } from '../../core/dom.js';
import { settings } from '../../core/state.js';
import { saveSettings } from '../../core/storage.js';

export function speak(text) {
  if (settings.muted || !('speechSynthesis' in window)) return;
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'en-IN';
  speechSynthesis.speak(words);
}

function drawMute() {
  $('#mute use').setAttribute('href', settings.muted ? iconLink('muted') : iconLink('sound'));
  $('#mute').setAttribute('aria-pressed', Boolean(settings.muted));
}

export function setupVoice() {
  $('#mute').onclick = () => {
    settings.muted = !settings.muted;
    saveSettings({ muted: settings.muted });
    if (settings.muted) speechSynthesis.cancel();
    drawMute();
  };
  drawMute();
}
