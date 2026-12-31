// The TomTom key. It is never part of the code on GitHub. It comes from one of two places:
//   1. this device, after pasting it once in the app's Map menu
//   2. src/keys.local.js on your own PC, which git ignores
const SLOT = 'tomtom-key';

const onThisPc = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
const file = onThisPc ? await import('../keys.local.js').catch(() => ({})) : {};

function savedKey() {
  try { return globalThis.document ? localStorage.getItem(SLOT) : null; } catch { return null; }
}

export const TOMTOM_KEY = savedKey() || file.TOMTOM_KEY || '';

export const isKeySaved = () => Boolean(savedKey());

// An empty text removes it from this device.
export function saveKey(text) {
  if (text) localStorage.setItem(SLOT, text);
  else localStorage.removeItem(SLOT);
}
