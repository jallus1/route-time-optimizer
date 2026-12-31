// Travel time at your own pace, learned from finished rides.
import { state } from '../../core/state.js';
import { loadSettings } from '../../core/storage.js';

export const pace = (vehicle = state.vehicle) => loadSettings().pace?.[vehicle];

// Never more than a third off, so one odd ride cannot spoil the times.
const sensible = (factor) => Math.min(1.35, Math.max(0.7, factor));

export const secondsFor = (route, vehicle) => route.seconds * sensible(pace(vehicle)?.factor ?? 1);

// Ride times are learned as a multiplier on the estimate. Each finished
// ride moves it a third of the way, so one unusual ride does not dominate.
export function learnPace(previous, actualSeconds, estimatedSeconds) {
  const ratio = sensible(actualSeconds / estimatedSeconds);
  return previous ? previous + (ratio - previous) / 3 : ratio;
}
