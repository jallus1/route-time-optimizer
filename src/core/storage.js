// Saved places, finished trips and settings. Kept only in this browser.
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off or full */ }
};

// A place found by Ola Maps is kept as its search text, without its position, and is found again when used.
const same = (a, b) => {
  if (!a || !b) return false;
  if (a.query || b.query) return a.query === b.query;
  return Math.abs(a.at[0] - b.at[0]) < 1e-5 && Math.abs(a.at[1] - b.at[1]) < 1e-5;
};

export const savedPlaces = () => read('places', []);

export function savePlace({ name, at, query, detail }) {
  const place = query ? { name, query, detail } : { name, at, detail };
  write('places', [...savedPlaces().filter((p) => !same(p, place)), place]);
}

export const removePlace = (place) => write('places', savedPlaces().filter((p) => !same(p, place)));

export const loadTrips = () => read('trips', []);

export const saveTrips = (trips) => write('trips', trips);

export const loadSettings = () => read('settings', {});

export const saveSettings = (change) => write('settings', { ...loadSettings(), ...change });
