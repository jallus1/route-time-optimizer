// Finds exact buildings and addresses with TomTom. Used only when the free search has no match,
// because the free TomTom plan allows 2,500 searches a month. Stays off until there is a key.
import { TOMTOM_URL } from '../config.js';
import { TOMTOM_KEY } from '../core/keys.js';
import { WIDE, areaAtEnd, areaNames, isSameName, matchesQuery, nameWithoutNumber, sound, words } from '../core/address.js';

export const hasAddressSearch = Boolean(TOMTOM_KEY);

// TomTom finds nothing for a very long address, so send only the building and its areas.
export function shortAddress(query) {
  const areas = areaNames(query).slice(0, 3).reverse();
  const building = query.split(',')[0].trim();
  return areas.length && !/^\d/.test(building) ? [building, ...areas].join(', ') : query;
}

// Is this the building that was typed, and not one with the same name somewhere else?
export function isSameBuilding(query, { poi, address }) {
  if (!poi) return false;
  const [building, ...rest] = query.split(',').map((part) => part.trim()).filter(Boolean);
  if (!isSameName(words(building), words(poi.name))) return false;

  if (address.postalCode && query.includes(address.postalCode)) return true;
  const areas = rest.filter((part) => !/\d/.test(part) && words(part).some((word) => !WIDE.has(word)));
  const where = sound(`${address.freeformAddress} ${address.municipalitySubdivision ?? ''}`);
  return !areas.length || areas.some((area) => where.includes(sound(area)));
}

async function ask(kind, text, near, signal, options) {
  const url = new URL(`${TOMTOM_URL}/search/2/${kind}/${encodeURIComponent(text)}.json`);
  url.search = new URLSearchParams({ key: TOMTOM_KEY, countrySet: 'IN', lon: near[0].toFixed(1), lat: near[1].toFixed(1), ...options });
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!response.ok) throw new Error(`Address search returned ${response.status}`);
  return (await response.json()).results.filter(({ type }) => type !== 'Cross Street'); // the corner of two roads is not a place
}

// "query" marks a TomTom place. Their terms do not allow storing results, so the star saves this text instead.
const toPlace = ({ type, poi, address, position }) => {
  const name = poi?.name ?? address.freeformAddress.split(',')[0];
  return {
    name, detail: address.freeformAddress, at: [position.lon, position.lat], query: `${name}, ${address.freeformAddress}`,
    town: `${address.freeformAddress.replace(address.streetName ?? '', '')} ${address.municipalitySubdivision ?? ''}`, // without the street
    isArea: type === 'Geography',
  };
};

// The town or area in the address, anywhere in India, and then the building again, this time around that area.
// The first search looks around the map, so it misses places in another city.
export async function findFarAway(query, near, signal) {
  const [city, locality] = areaNames(query);
  const name = locality ?? areaAtEnd(query);
  if (!name) return null;
  const areas = await ask('search', locality ? `${locality}, ${city}` : name, near, signal, { limit: 5, idxSet: 'Geo' });
  const area = areas.find(({ address }) => sound(address.freeformAddress.split(',')[0]) === sound(name));
  if (!area) return null;
  const { lon, lat } = area.position;
  const building = query.split(',')[0].trim();
  const around = query.includes(',') ? await ask('poiSearch', building, [lon, lat], signal, { limit: 5, radius: 15000 }) : [];
  const exact = around.filter((result) => isSameBuilding(query, result));
  return { area: toPlace(area), all: around.map(toPlace), exact: exact.map(toPlace), similar: around.filter((result) => !exact.includes(result)).map(toPlace) };
}

export async function findAddress(query, near, signal) {
  const results = await ask('search', shortAddress(query), near, signal, { limit: 5, typeahead: true });

  const exact = results.filter((result) => isSameBuilding(query, result)
    || (!result.poi && !(result.type === 'Street' && !/\b(road|rd|street|st|lane|marg)\b/i.test(query)) // "Inorbit Mall" is not Inorbit Mall Road
      && matchesQuery(query, { name: result.address.freeformAddress, detail: '' })));
  const others = results.filter((result) => !exact.includes(result));
  const [, ...localities] = areaNames(query); // without the city
  if (!localities.length && query.includes(',')) localities.push(areaAtEnd(query) ?? query);
  const area = others.find((result) => result.type === 'Geography' // a whole area, not some street in it
    && localities.some((name) => sound(result.address.freeformAddress).includes(sound(name))));
  // "Skyview 20" may be missing while "Skyview 10" next door is listed, so also look without the number.
  const plainName = nameWithoutNumber(query);
  const family = !exact.length && plainName
    ? (await ask('poiSearch', plainName, near, signal, { limit: 6, radius: 40000 })).filter(({ poi }) => isSameName(words(plainName), words(poi.name)))
    : [];
  const known = new Set();
  const similar = [...family, ...others.filter((result) => result.poi)].filter(({ id }) => !known.has(id) && known.add(id));
  return {
    exact: exact.map(toPlace),
    areas: area ? [toPlace(area)] : [],
    similar: similar.map(toPlace),
    all: results.map(toPlace),
  };
}
