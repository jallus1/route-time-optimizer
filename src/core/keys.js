// The keys for Ola Maps and TomTom. They are never part of the code on GitHub. Each comes from one of two places:
//   1. this device, after pasting it once in the app's Map menu
//   2. src/keys.local.js on your own PC, which git ignores
const SLOTS = { ola: 'ola-key', tomtom: 'tomtom-key' };

const onThisPc = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
const file = onThisPc ? await import('../keys.local.js').catch(() => ({})) : {};

function savedKey(name) {
  try { return globalThis.document ? localStorage.getItem(SLOTS[name]) : null; } catch { return null; }
}

export const OLA_KEY = savedKey('ola') || file.OLA_KEY || '';
export const TOMTOM_KEY = savedKey('tomtom') || file.TOMTOM_KEY || '';

export const saveKey = (name, text) => localStorage.setItem(SLOTS[name], text);
