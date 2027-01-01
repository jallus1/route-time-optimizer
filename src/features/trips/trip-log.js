// Finished trips, kept only in this browser, and what they add up to. No screen code.
import { coordinateName } from '../../core/format.js';
import { metresBetween } from '../../core/geometry.js';
import { loadSettings, loadTrips, saveSettings, saveTrips } from '../../core/storage.js';

const KEEP = 200;

// A place found by Ola Maps is kept as its search text only. It is found again when the trip is opened.
const toKeep = ({ name, at, query }) => query ? { name, query } : { name, at };

// `rival` is the route the ride is compared with, or null: { km, name }.
export function addTrip({ from, to, vehicle, kind, km, seconds, rival, line, rivalLine }, now = Date.now()) {
  const saved = rival ? Math.max(0, Math.round(rival.km * 10) - Math.round(km * 10)) / 10 : 0;
  const end = to.name === 'My location' ? { ...to, name: coordinateName(to.at) } : to; // the phone will be elsewhere later
  const trip = { time: now, from: toKeep(from), to: toKeep(end), vehicle, kind, km, seconds, saved, rival, line, rivalLine, road: null };
  saveTrips([trip, ...loadTrips()].slice(0, KEEP));
  return trip;
}

export function rateRoad(time, road) {
  saveTrips(loadTrips().map((trip) => trip.time === time ? { ...trip, road } : trip));
}

// Kilometres saved on each day of this week, Monday first.
export function savedThisWeek(trips, now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array(7).fill(0);
  for (const { time, saved } of trips) {
    const date = new Date(time);
    if (date >= monday && date <= now) days[(date.getDay() + 6) % 7] += saved;
  }
  return days;
}

const isSamePlace = (a, b) => a.at && b.at ? metresBetween(a.at, b.at) < 150 : Boolean(a.query) && a.query === b.query;
export const isSameTrip = (a, b) => isSamePlace(a.from, b.from) && isSamePlace(a.to, b.to);

// The trip saved with "Save this route", or else the one made most often, once it was made twice.
export function regularTrip(trips, chosen = null) {
  if (chosen) return chosen;
  let best = null, most = 1;
  for (const trip of trips) {
    const times = trips.filter((other) => isSameTrip(trip, other)).length;
    if (times > most) { most = times; best = trip; }
  }
  return best;
}

export const chosenTrip = () => loadSettings().regular ?? null;
export const chooseTrip = (trip) => saveSettings({ regular: trip });
