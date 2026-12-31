// Reads the parts of a typed address. No screen code.
export const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// Indian names are spelled many ways: "Kontamuru" and "Konthamuru", "Seshadri" and "Sheshadri".
// This drops the "h" after a consonant and doubled letters, so both spellings come out the same.
export const sound = (text) => words(text).join(' ').replace(/([bcdgjkpst])h/g, '$1').replace(/(\p{L})\1+/gu, '$1');

export const STATES = /^(india|telangana|andhra pradesh|andhra|karnataka|maharashtra|tamil nadu|tamilnadu|kerala|goa|odisha|orissa|chhattisgarh|gujarat|rajasthan|punjab|haryana|bihar|jharkhand|assam|uttarakhand|uttar pradesh|madhya pradesh|himachal pradesh|west bengal|ts|tg|ap|tn|ka|mh)$/i;

export const WIDE = new Set(['hyderabad', 'telangana', 'india', 'near', 'the', 'road', 'rd', 'street', 'opposite', 'opp']);

// One slip in a long word: "Jubliee" and "Jubilee", "Arasavalli" and "Arasavilli". Short names differ by one letter too often.
export function isClose(a, b) {
  if (a === b) return true;
  if (/\d/.test(a + b) || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length && a.length > 4 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return true; // two letters swapped
  if (Math.min(a.length, b.length) < 7) return false;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

// Does this result contain what was typed? "Apartment" also matches "Apartments".
export function matchesQuery(query, place) {
  const found = words(sound(`${place.name} ${place.detail}`));
  const wanted = words(query).filter((word) => !WIDE.has(word)).map(sound);
  // A number must match fully: the 10 in "Skyview 10" is not the 104 in "Ward 104".
  return wanted.every((word) => /^\d+$/.test(word) || word.length < 3 ? found.includes(word) : found.some((other) => isClose(word, other) || other.startsWith(word) || (other.length > 3 && word.startsWith(other))));
}

const GENERIC = new Set(['sri', 'shri', 'the', 'of', 'and', 'at', 'in'].map(sound));

// Compares a place's name with the one that was typed. "distance" is 0 for the same name, and grows with every
// missing or extra word: "Inorbit Mall Road" and "Dominos Inorbit Mall" are not the mall itself.
export function compareNames(typed, name, ignore = new Set()) {
  const clean = (text) => words(sound(text)).filter((word) => !GENERIC.has(word));
  const useful = (list) => list.filter((word) => !ignore.has(word));
  const wanted = useful(clean(typed)).length ? useful(clean(typed)) : clean(typed);
  const found = useful(clean(name)).length ? useful(clean(name)) : clean(name);
  const same = (a, b) => isClose(a, b) || (!/\d/.test(a + b) && Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a))); // "Apartment" and "Apartments"
  const missing = wanted.filter((word) => !found.some((other) => same(word, other)));
  const extra = found.filter((word) => !wanted.some((other) => same(word, other))).length;
  const before = Math.max(0, found.findIndex((word) => wanted.some((other) => same(word, other))));
  const road = /\b(road|rd|street|lane|marg)$/i, beside = /\b(near|opp|opposite|beside|behind)\b/i;
  const other = (road.test(name.trim()) && !/\b(road|rd|street|lane|marg)\b/i.test(typed) ? 4 : 0) + (beside.test(name) && !beside.test(typed) ? 6 : 0);
  return { wanted, missing, distance: missing.length * 3 + extra + before + other };
}

// "Skyview 10" and "The Sky View 10" are the same name, but "Skyview 1" and "Skyview 10" are not.
export function isSameName(typed, name) {
  const numbers = (list) => list.filter((word) => /\d/.test(word));
  if (!numbers(typed).every((number) => name.includes(number))) return false;
  // Words must match fully, because "Sarika" and "Sarikam" are different names. Only an "s" at the end may differ,
  // and the last word may be half typed.
  const plain = (word) => sound(word).replace(/s$/, '');
  if (typed.every((word, i) => WIDE.has(word) || name.some((other) => plain(other) === plain(word) || (i > 0 && i === typed.length - 1 && other.startsWith(word))))) return true;
  if (name.length > 1 && name[0] === typed[0] && name.every((word) => typed.includes(word))) return true;
  const joined = typed.join('');
  return joined.length > 5 && name.join('').includes(joined);
}

// "Skyview 20, Gachibowli" gives "Skyview": the group of buildings that number 20 belongs to.
export function nameWithoutNumber(query) {
  const [building] = query.split(',');
  const name = building.replace(/\S*\d\S*/g, ' ').replace(/\s+/g, ' ').trim();
  return /^\D+\d/.test(building) && name.length > 4 ? name : null;
}

// Is it the group's own name, such as "The Skyview", and not "Skyview Bakery"?
export function isGroupName(group, name) {
  const plain = (text) => words(text).filter((word) => !WIDE.has(word)).join('');
  return plain(group) !== '' && plain(group) === plain(name);
}

// The area at the end of a short search: "Green Homes, Kondapur" or "Green Homes Kondapur".
export function areaAtEnd(query) {
  const useful = (text) => text && !/\d/.test(text) && words(text).some((word) => !WIDE.has(word));
  const parts = query.split(',').map((part) => part.trim()).slice(1).filter(useful);
  if (parts.length) return parts[0];
  const all = query.split(/[\s,]+/).filter(useful).filter((word) => !WIDE.has(word.toLowerCase()));
  return all.length > 1 ? all.at(-1) : null;
}

// Many Indian buildings are not in OpenStreetMap, so a full address finds nothing.
// This lists the area names inside an address, widest first: city, locality, colony.
// It leaves out the building, any part with a number, the state and the PIN code.
export function areaNames(address) {
  const parts = address.split(',').map((part) => part.replace(/\b\d{3}\s?\d{3}\b/, '').trim()).filter(Boolean);
  while (STATES.test(parts.at(-1) ?? '')) parts.pop();
  if (parts.length < 3) return [];
  return parts.slice(1).filter((part) => !/\d/.test(part)).reverse().slice(0, 4);
}
