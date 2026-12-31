import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, savingOf } from '../src/features/routes/route-words.js';

const easy = { kind: 'easy', km: 5.4, seconds: 1320 };
const fast = { kind: 'fast', km: 8.5, seconds: 1080 };
const routes = [easy, fast];

test('says what the easy route saves', () => {
  assert.equal(compare(easy, routes), 'Saves 3.1 km on this trip. Takes about 4 min longer.');
  assert.equal(compare(fast, routes), 'About 4 min quicker, but 3.1 km longer than the easy route.');
  assert.equal(savingOf(easy, routes).against.km, 8.5);
  assert.equal(savingOf({ ...easy, km: 6.23 }, [{ ...fast, km: 7.46 }]).km, 1.3); // shown as 6.2 and 7.5
});

test('claims no saving when there is nothing to compare', () => {
  const best = { kind: 'best', km: 5.4, seconds: 1000 };
  assert.equal(savingOf(best, [best]), null);
  assert.equal(savingOf(easy, [easy]), null); // such as after a reroute
  assert.equal(compare(best, [best]), 'The shortest way, and about the quickest.');
  assert.equal(compare(best, [best, { kind: 'next', km: 7.6, seconds: 1100 }]), 'Saves 2.2 km on this trip, and is about the quickest too.');
  assert.equal(compare({ kind: 'other', km: 7, seconds: 1400 }, routes), '1.6 km longer than the easy route.');
});
