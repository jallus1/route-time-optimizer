// How long a bike takes, and which roads to name. No screen code.

// Map services give bikes the same speed as cars. On a long open road a bike averages about 60 km/h in India,
// stops included, however fast the cars go. Change it to suit your own riding.
export const BIKE_TOP_AVERAGE = 60;

// `pieces` are stretches of road, each with its length and how long a car takes on it.
// A bike also gets past about half of the traffic that holds cars up.
export function bikeSeconds(pieces, trafficDelay = 0) {
  const open = pieces.reduce((sum, { km, seconds }) => sum + Math.max(seconds, km / BIKE_TOP_AVERAGE * 3600), 0);
  return Math.max(open - trafficDelay / 2, 60);
}

export const isRingRoad = (name) => /outer ring road|^ORR$/i.test(name);

// Indian expressways are closed to bikes, such as the PVNR Expressway in Hyderabad. Reports disagree about
// the new Khammam to Devarapalli highway (NH365BG), so bikes stay off that one too.
export const isNoBikes = (name) => /expressway|^NH\s?365BG$/i.test(name);

// The two roads that make up most of the way.
export function mainRoads(pieces) {
  const byRoad = new Map();
  for (const { km, name } of pieces) if (name && /[a-z]/i.test(name)) byRoad.set(name, (byRoad.get(name) ?? 0) + km);
  const names = [...byRoad].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name]) => name);
  return names.length ? names.join(' and ') : 'local streets';
}
