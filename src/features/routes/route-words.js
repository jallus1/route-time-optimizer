// The names of routes, and one line comparing the chosen route with the others. No screen code.
import { formatKm, formatMinutes } from '../../core/format.js';

export const KIND_NAMES = { easy: 'Easy route', fast: 'Fast route', best: 'Best route', next: 'Next best', other: 'Another way' };

// The routes with a card and a label on the map. The rest are listed under "Other ways".
export const isMain = ({ kind }) => kind !== 'other';

// The difference between two distances as they are shown, so 7.5 km and 6.2 km always differ by 1.3 km.
const difference = (a, b) => (Math.round(a.km * 10) - Math.round(b.km * 10)) / 10;

// What the shortest route saves against the fast or next best one, or null when there is nothing to compare.
export function savingOf(route, routes) {
  const against = ['easy', 'best'].includes(route.kind) && routes.find(({ kind }) => kind === 'fast' || kind === 'next');
  if (!against || difference(against, route) <= 0) return null;
  return { km: difference(against, route), against, name: against.kind === 'fast' ? 'the fast route' : 'the next best route' };
}

export function compare(route, routes, secondsOf = ({ seconds }) => seconds) {
  const minutes = (a, b) => formatMinutes(Math.abs(secondsOf(a) - secondsOf(b)));
  const easy = routes.find(({ kind }) => kind === 'easy' || kind === 'best');
  const saving = savingOf(route, routes);
  if (route.kind === 'best') return saving ? `Saves ${formatKm(saving.km)} on this trip, and is about the quickest too.` : 'The shortest way, and about the quickest.';
  if (saving) return `Saves ${formatKm(saving.km)} on this trip. Takes about ${minutes(route, saving.against)} longer.`;
  if (!easy || easy === route) return '';
  const longer = `${formatKm(difference(route, easy))} longer than the ${KIND_NAMES[easy.kind].toLowerCase()}`;
  return secondsOf(route) < secondsOf(easy) - 30 ? `About ${minutes(route, easy)} quicker, but ${longer}.` : `${longer}.`;
}
