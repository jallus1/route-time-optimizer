// Finds places and addresses with Ola Maps, which is made for India. One question gives the names and their positions.
import { OLA_URL } from '../config.js';
import { isHouseNumber, matchesQuery } from '../core/address.js';
import { cityAtEnd } from '../core/cities.js';
import { metresBetween } from '../core/geometry.js';
import { OLA_KEY } from '../core/keys.js';
import { problemWith } from '../core/problems.js';
import { ask } from './ask.js';

export const hasOla = Boolean(OLA_KEY);

const CITY_METRES = 60000;

// "query" is what gets saved instead of the position. The place is found again when it is used.
const toPlace = ({ description = '', structured_formatting: words, geometry }) => ({
  name: words?.main_text || description.split(',')[0],
  detail: (words?.secondary_text ?? '').replace(/,?\s*India$/, ''),
  at: [geometry.location.lng, geometry.location.lat],
  query: description,
});

// Ola Maps puts the best result first, but it also answers when it does not know the place.
// So a place is exact only when it has every typed word, in the typed city. The others are "similar".
export function sortPlaces(query, predictions) {
  const end = cityAtEnd(query);
  const wanted = (end ? end.rest : query).replace(/\b\d{3}\s?\d{3}\b/g, ' ').replace(/\b(station|near|beside|behind)\b/gi, ' ');
  const places = predictions.filter(({ geometry }) => Number.isFinite(geometry?.location?.lat) && Number.isFinite(geometry.location.lng)).map(toPlace);
  const isIt = (place) => matchesQuery(wanted, place) && (!end || metresBetween(place.at, end.city.at) < CITY_METRES);
  return { exact: places.filter(isIt), areas: [], similar: places.filter((place) => !isIt(place)) };
}

async function askOla(query, near, signal, key = OLA_KEY) {
  const [lon, lat] = cityAtEnd(query)?.city.at ?? near;
  const url = new URL(`${OLA_URL}/places/v1/autocomplete`);
  url.search = new URLSearchParams({ input: query, location: `${lat.toFixed(2)},${lon.toFixed(2)}`, api_key: key });
  const { ok, status, data } = await ask('ola', url, { signal, timeout: 6000 });
  if (!ok) throw problemWith('ola', status);
  return sortPlaces(query, data.predictions ?? []);
}

// Tries a new key before it is saved. Gives the problem, or null when the key works.
export const checkOlaKey = (key) => askOla('Hyderabad', [78.47, 17.38], undefined, key).then(() => null, (problem) => problem);

export async function findWithOla(query, near, signal) {
  const found = await askOla(query, near, signal);
  // "Plot 12, Road No 36, Jubilee Hills": without that house, go to the road or building after it.
  const [house, ...address] = query.split(',').map((part) => part.trim()).filter(Boolean);
  if (found.exact.length || address.length < 2 || !isHouseNumber(house)) return found;
  const { exact: [place], similar } = await askOla(address.join(', '), near, signal);
  return place ? { exact: [], areas: [{ ...place, name: `Near ${place.name}`, approx: house }], similar: found.similar } : { exact: [], areas: [], similar: [...found.similar, ...similar] };
}
