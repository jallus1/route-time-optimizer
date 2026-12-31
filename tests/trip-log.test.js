import test from 'node:test';
import assert from 'node:assert/strict';
import { thinLine } from '../src/core/geometry.js';
import { regularTrip, savedThisWeek } from '../src/features/trips/trip-log.js';

const place = (lng) => ({ name: 'A', at: [lng, 17.4] });
const trip = (from, to, more = {}) => ({ from: place(from), to: place(to), ...more });

test('adds up what was saved on each day of this week', () => {
  const now = new Date(2026, 6, 16, 18); // a Thursday
  const on = (day, hour, saved) => ({ time: new Date(2026, 6, day, hour).getTime(), saved });
  const days = savedThisWeek([on(13, 9, 3.1), on(13, 19, 3.1), on(16, 9, 2), on(12, 9, 50)], now); // the 12th is last Sunday
  assert.deepEqual(days, [6.2, 0, 0, 2, 0, 0, 0]);
});

test('the regular trip is the one made most often, or the one that was saved', () => {
  const work = trip(78.35, 78.4), nearWork = trip(78.3505, 78.4), other = trip(78.4, 78.5);
  assert.equal(regularTrip([other, work, nearWork]), work); // 50 metres apart is the same place
  assert.equal(regularTrip([other, work]), null); // once each is not regular
  assert.equal(regularTrip([work, nearWork], other), other);
  const found = (query) => ({ from: { name: 'B', query }, to: { name: 'C', query: 'c' } }); // places kept as text
  assert.ok(regularTrip([found('b'), found('b')]));
  assert.equal(regularTrip([found('b'), found('x')]), null);
});

test('shortens a line but keeps its ends', () => {
  const long = Array.from({ length: 1000 }, (_, i) => [78 + i / 1000, 17]);
  const thin = thinLine(long);
  assert.equal(thin.length, 60);
  assert.deepEqual([thin[0], thin.at(-1)], [[78, 17], [78.999, 17]]);
  assert.equal(thinLine(long.slice(0, 2)).length, 2);
});
