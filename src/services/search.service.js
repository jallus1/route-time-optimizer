// Every address search starts here. It asks Ola Maps, and Photon only when Ola Maps has no answer.
import { findWithOla, hasOla } from './ola-search.service.js';
import { findPlaces as findWithPhoton } from './place-search.service.js';

const KEY_NOTE = hasOla ? '' : 'For better results, add your Ola Maps key on Home.';

const hasPlaces = ({ exact, areas, similar }) => exact.length + areas.length + similar.length > 0;

// Gives exact matches, areas and similar names, with a `note` that says who found them.
// `problem` is set when Ola Maps could not answer, or when nobody could. Finding nothing is not a problem.
export async function findPlaces(query, near, signal) {
  const nothing = { exact: [], areas: [], similar: [], problem: null, note: '' };
  let problem = null;
  if (hasOla) {
    try {
      const found = await findWithOla(query, near, signal);
      if (hasPlaces(found)) return { ...nothing, ...found, note: 'Results from Ola Maps' };
    } catch (error) {
      if (signal.aborted) throw error;
      problem = error;
    }
  }
  try {
    const found = await findWithPhoton(query, near, signal);
    return { ...nothing, ...found, problem, note: [hasPlaces(found) && 'Results from Photon', KEY_NOTE].filter(Boolean).join('. ') };
  } catch (error) {
    if (signal.aborted) throw error;
    return { ...nothing, problem: hasOla ? problem : error }; // Ola Maps has answered when it has no problem
  }
}

// What to use when nobody picks from the list. A place that only sounds similar is not safe to guess.
export const bestMatch = ({ exact, areas }) => exact[0] ?? areas[0] ?? null;
