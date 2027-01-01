// What can go wrong with an online service, in plain words: what is wrong, and what to do about it.
// Every service throws a Problem. showProblem() in features/map/map-picker.js puts it on the screen.
const NAMES = { ola: 'Ola Maps', tomtom: 'TomTom', photon: 'The address search', valhalla: 'The route service' };
const WITH_KEY = ['ola', 'tomtom'];

export const serviceName = (service) => NAMES[service];

export class Problem extends Error {
  // `key` is the service that did not accept its key, so that the app can open the right box.
  constructor(message, advice, key = null) {
    super(message);
    Object.assign(this, { name: 'Problem', advice, key });
  }
}

// `status` is the number the service answered with. Without one, there was no answer at all.
export function problemWith(service, status) {
  const name = NAMES[service];
  if (!status && globalThis.navigator?.onLine === false) return new Problem('You are offline', 'Turn on mobile data or Wi-Fi, then try again.');
  if ((status === 401 || status === 403) && WITH_KEY.includes(service)) return new Problem(`${name} did not accept your key`, 'Check the key in the Map menu.', service);
  if (status === 429) return new Problem(`${name} has had too many requests`, 'Try again in a minute. If it keeps happening, the free limit may be used up.');
  return new Problem(`${name} is not answering`, 'Check your internet, or try again in a minute.');
}
