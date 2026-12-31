// Finds places by name with Photon, and the nearest area when a building is not on the map.
import { PLACE_SEARCH_URL } from '../config.js';
import { areaAtEnd, areaNames, compareNames, isGroupName, matchesQuery, nameWithoutNumber, sound, words } from '../core/address.js';
import { cityAtEnd, cityAtStart, cityWords } from '../core/cities.js';
import { metresBetween } from '../core/geometry.js';
import { findAddress, findFarAway, hasAddressSearch } from './address-search.service.js';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The free search is sometimes too busy to answer. TomTom takes over then, and it gets a minute's rest.
const PATIENCE_MS = hasAddressSearch ? 3000 : 8000;
let restUntil = 0;

async function searchPlaces(query, near, signal, { areasOnly = false, localOnly = false } = {}) {
  const url = new URL(PLACE_SEARCH_URL);
  url.search = new URLSearchParams({ q: query, limit: 5, lon: near[0].toFixed(1), lat: near[1].toFixed(1) });
  if (areasOnly) url.searchParams.set('osm_tag', 'place');
  if (localOnly) url.searchParams.set('bbox', [near[0] - 0.5, near[1] - 0.5, near[0] + 0.5, near[1] + 0.5].map((n) => n.toFixed(1)).join()); // about 50 km each way
  if (hasAddressSearch && Date.now() < restUntil) throw new Error('Place search is busy');
  let features;
  try {
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(PATIENCE_MS)]) });
    if (!response.ok) throw new Error(`Place search returned ${response.status}`);
    ({ features } = await response.json());
  } catch (error) {
    if (!signal.aborted) restUntil = Date.now() + 60000;
    throw error;
  }
  return features.filter(({ properties: p }) => !p.countrycode || p.countrycode === 'IN').map(({ geometry, properties: p }) => ({
    name: p.name || p.street || 'Unnamed place',
    detail: [p.street, p.district, p.city, p.state].filter((v, i, all) => v && v !== p.name && all.indexOf(v) === i).join(', '),
    at: geometry.coordinates,
    town: [p.locality, p.district, p.city, p.county, p.state].filter(Boolean).join(' '), // without the street
    isArea: p.osm_key === 'place',
  }));
}

// Colonies often share a name, so each area must lie inside the wider one before it.
// Without a confirmed locality there is no safe answer, so return nothing.
async function searchAreas(address, near, signal) {
  const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const [city, locality, ...colonies] = areaNames(address);
  if (!locality) return [];
  const find = async (name, around, withinMetres) => {
    await pause(500); // the free search service refuses quick bursts
    const places = await searchPlaces(name, around, signal, { areasOnly: true });
    return places.find((place) => plain(place.name).startsWith(plain(name)) && metresBetween(place.at, around) < withinMetres);
  };
  const cityPlace = await find(city, near, Infinity);
  let best = cityPlace && await find(locality, cityPlace.at, 40000);
  if (!best) return [];
  for (const colony of colonies) {
    try {
      best = await find(colony, best.at, 4000) ?? best;
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      break; // the locality is still a useful answer
    }
  }
  return [best];
}

// "Skyview 20" may be missing while "The Skyview" is on the map. That is much closer than the middle
// of the suburb. It must be near the area that was typed, or be the only one with that name.
async function searchGroup(query, area, near, signal) {
  const group = nameWithoutNumber(query);
  if (!group) return null;
  for (const spelling of new Set([group, group.replaceAll(' ', '')])) { // "Sky View", then "SkyView"
    await pause(500);
    const places = (await searchPlaces(spelling, area?.at ?? near, signal, { localOnly: true }))
      .filter((place) => isGroupName(group, place.name) && (!area || metresBetween(place.at, area.at) < 10000));
    if (places.length === 1 || (area && places.length)) return places[0];
  }
  return null;
}

const CITY_METRES = 60000;

const isRoad = ({ name }) => /\b(road|rd|street|lane|marg)$/i.test(name.trim());

// "approx" keeps the building's own name, for when its pin is dragged into place.
const nearby = (place, query) => ({ ...place, name: `Near ${place.name}`, approx: query.split(',')[0].trim(), typed: query });

// Looks only in and around the city that was typed, wherever the map is.
async function findInCity({ city, rest }, typed, signal) {
  const inCity = (place) => metresBetween(place.at, city.at) < CITY_METRES;
  const cityPlace = { name: city.name, detail: '', at: city.at };
  if (!rest) {
    const [found] = (await searchPlaces(city.name, city.at, signal, { areasOnly: true }).catch(() => [])).filter((place) => inCity(place) && sound(place.name) === sound(city.name));
    return { exact: [found ?? cityPlace], areas: [], similar: [] };
  }
  const query = `${rest}, ${city.name}`;
  const [building, ...suburbs] = rest.split(',').map((part) => part.trim()).filter(Boolean);
  const named = suburbs.filter((part) => !/\d/.test(part));
  // "Howrah Railway Station, Kolkata" and "Tirumala Temple, Tirupati" start with a nearer town, so look in that one.
  const start = cityAtStart(building);
  const inner = start && inCity(start.city) ? start.city : null;
  const centre = inner?.at ?? city.at;
  const ignore = new Set([...cityWords(city), ...(inner ? cityWords(inner) : [])]);

  const compare = (place) => compareNames(building, place.name, ignore);
  const inSuburb = (place) => (!named.length || named.some((suburb) => matchesQuery(suburb, place)))
    && (!inner || matchesQuery(inner.name, { name: compareNames(building, place.name).distance ? '' : place.name, detail: place.town ?? '' }) || sound(place.name).startsWith(sound(building)));
  const score = (place) => compare(place).distance - (place.isArea ? 0.5 : 0); // "T Nagar" the suburb, before a shop called T Nagar
  // Every typed word must be in its name. Without commas, one may be the suburb: "Inorbit Mall Madhapur".
  // Failing that, one different word out of three is probably the same place: "Arasavalli Sun Temple".
  const isIt = (place) => {
    const { wanted, missing } = compare(place);
    if (!inSuburb(place)) return false;
    if (!missing.length || (!suburbs.length && wanted.length > 2 && matchesQuery(rest, place))) return true;
    return wanted.length > 2 && missing.length === 1 && missing[0] !== wanted[0] && !/\d/.test(missing[0]);
  };
  const best = (places) => {
    const seen = [];
    return places.map((place) => ({ ...place, guess: score(place) >= 2 })).sort((a, b) => score(a) - score(b))
      .filter((place) => !seen.some((other) => other.name === place.name && metresBetween(other.at, place.at) < 100) && seen.push(place));
  };
  const without = (places, exact) => places.filter((place) => inCity(place) && !exact.some((other) => metresBetween(place.at, other.at) < 20));

  const free = (await searchPlaces(query, centre, signal).catch((error) => {
    if (signal.aborted || !hasAddressSearch) throw error;
    return [];
  })).filter(inCity);
  let exact = best(free.filter(isIt));
  let similar = without(free, exact);
  if (exact.length && score(exact[0]) < 2) return { exact, areas: [], similar };

  let area = null;
  if (hasAddressSearch) {
    try {
      const [more, local] = await Promise.all([
        findAddress(query, centre, signal),
        // The city's name can hide the place, because it is not in every address on the map.
        pause(500).then(() => searchPlaces(rest, centre, signal, { localOnly: true })).catch(() => []),
      ]);
      signal.throwIfAborted();
      const others = [...more.all, ...more.similar].filter(inCity);
      const known = [...free, ...local].filter(inCity);
      // Two separate services giving the same spot means it is the place, even under another name ("Majestic").
      const agreed = others.filter((place) => !isRoad(place) && inSuburb(place) && known.some((other) => metresBetween(place.at, other.at) < 300 && words(sound(place.name)).some((word) => word.length > 3 && !ignore.has(word) && words(sound(other.name)).includes(word))));
      exact = best([...known.filter(isIt), ...others.filter(isIt), ...more.exact.filter((place) => inCity(place) && inSuburb(place) && !compare(place).missing.length)]);
      if (!exact.length) exact = agreed.slice(0, 1).map((place) => ({ ...place, guess: true }));
      similar = [...more.similar, ...known];
      const isArea = (place) => inCity(place) && !ignore.has(sound(place.name));
      area = more.areas.find(isArea) ?? null;
      if (!exact.length) { // look again, this time only around the suburb or town
        const around = await findFarAway(query, centre, signal);
        exact = best((around?.all ?? []).filter((place) => inCity(place) && isIt(place)));
        similar = [...(around?.similar ?? []), ...similar];
        if (!area && around && isArea(around.area)) ({ area } = around);
      }
    } catch (error) {
      if (signal.aborted) throw error; // otherwise, such as over the monthly limit, carry on without it
    }
  }
  similar = without(similar, exact);
  if (exact.length) return { exact, areas: [], similar };

  // Not on the map. Use the smallest part of the address that is: a colony or suburb, or else the city.
  const parts = rest.split(',').map((part) => part.trim());
  const names = [...parts.slice(1).filter((part) => !/\d/.test(part)), parts[0].split(/\s+/)[0]].filter((name) => name.length > 3).slice(0, 3);
  for (const name of area ? [] : names) {
    await pause(500); // the free search service refuses quick bursts
    const places = await searchPlaces(name, city.at, signal, { areasOnly: true }).catch((error) => { if (signal.aborted) throw error; return []; });
    area = places.find((place) => inCity(place) && sound(place.name) === sound(name));
    if (area) break;
  }
  const group = await searchGroup(rest, area ?? cityPlace, city.at, signal).catch((error) => { if (signal.aborted) throw error; return null; });
  const spot = group ?? area ?? cityPlace;
  similar.sort((a, b) => metresBetween(a.at, spot.at) - metresBetween(b.at, spot.at));
  return { exact, areas: [nearby(spot, typed)], similar };
}

// Everything the search box needs: exact matches, or the nearest known area when the place itself is not
// on the map, then places that only have a similar name.
export async function findPlaces(query, near, signal) {
  const end = cityAtEnd(query);
  if (end) return findInCity(end, query, signal);
  const found = await findAround(query, near, signal);
  const start = found.exact.length ? null : cityAtStart(query);
  if (!start) return found;
  const there = await findInCity(start, query, signal);
  return there.exact.length ? there : { ...there, similar: [...there.similar, ...found.similar] };
}

// No known city in the text, so look around the map first.
async function findAround(query, near, signal) {
  const seen = new Set();
  const found = await searchPlaces(query, near, signal).catch((error) => {
    if (error.name === 'AbortError' || !hasAddressSearch) throw error;
    return []; // the free search is sometimes busy, and TomTom may still know the place
  });
  const places = found.filter((place) => {
    const label = `${place.name}|${place.detail}`;
    if (seen.has(label) || metresBetween(place.at, near) > 1500000) return false;
    return seen.add(label);
  });
  // "Jagannath Temple, Puri": a place called "Puri Jagannath Temple" in another town is not the one.
  const town = query.includes(',') ? query.split(',').at(-1) : '';
  const exact = places.filter((place) => matchesQuery(query, place) && (!town || /\d/.test(town) || matchesQuery(town, { name: '', detail: place.detail })))
    .sort((a, b) => compareNames(query.split(',')[0], a.name).distance - compareNames(query.split(',')[0], b.name).distance);
  let similar = places.filter((place) => !exact.includes(place));
  if (exact.length) return { exact, areas: [], similar };
  let areas = [];
  if (hasAddressSearch && query.length > 4) {
    try {
      const more = await findAddress(query, near, signal);
      if (more.exact.length) return { ...more, areas: [] };
      areas = more.areas;
      similar = [...more.similar, ...similar];
      const far = areas.length ? null : await findFarAway(query, near, signal);
      if (far?.exact.length) return { exact: far.exact, areas: [], similar: far.similar };
      if (far) {
        areas = [far.area];
        similar = [...far.similar, ...similar];
      }
    } catch (error) {
      if (error.name === 'AbortError') throw error; // otherwise, such as over the monthly limit, carry on without it
    }
  }
  try {
    if (!areas.length) areas = await searchAreas(query, near, signal);
    const name = areas.length ? null : areaAtEnd(query);
    if (name) {
      await pause(500);
      const named = await searchPlaces(name, near, signal, { areasOnly: true });
      const best = named.find((place) => place.name.toLowerCase().startsWith(name.toLowerCase()) && metresBetween(place.at, near) < 60000)
        ?? named.find((place) => query.includes(',') && sound(place.name) === sound(name) && metresBetween(place.at, near) < 1500000); // in another city, only the very same name is safe
      areas = best ? [best] : [];
    }
    const group = await searchGroup(query, areas[0], near, signal);
    if (group) areas = [group];
  } catch (error) {
    if (error.name === 'AbortError') throw error; // otherwise the similar names are still useful
  }
  if (areas.length) similar.sort((a, b) => metresBetween(a.at, areas[0].at) - metresBetween(b.at, areas[0].at));
  return { exact, areas: areas.map((place) => nearby(place, query)), similar };
}

// What to use when nobody picks from the list. A place that only sounds similar is not safe to guess.
export const bestMatch = ({ exact, areas }) => exact[0] ?? areas[0] ?? null;
