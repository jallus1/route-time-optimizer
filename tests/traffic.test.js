import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, levelOf, summarise } from '../src/services/traffic.service.js';

const speed = (currentSpeed, freeFlowSpeed = 40) => ({ currentSpeed, freeFlowSpeed });

test('names traffic levels', () => {
  assert.deepEqual([speed(38), speed(20), speed(5), {}].map(levelOf), ['clear', 'slow', 'jam', 'unknown']);
  assert.equal(levelOf({ ...speed(40), roadClosure: true }), 'jam');
});

test('joins equal sections and adds up the delay', () => {
  const traffic = summarise([speed(40), speed(40), speed(20), speed(4)], 4000);
  assert.deepEqual(traffic.sections.map(({ level, start, end }) => [level, start, end]), [['clear', 0, 2000], ['slow', 2000, 3000], ['jam', 3000, 4000]]);
  assert.equal(Math.round(traffic.delay), 90 + 810);
  assert.equal(describe(traffic), 'Jam after 3.0 km. About 15 min extra.');
  assert.equal(describe({ ...traffic, included: true }), 'Jam after 3.0 km. The time includes 15 min of traffic.');
});

test('says so when there is no traffic information', () => {
  assert.equal(describe(summarise([{}, {}], 1000)), 'No traffic information for these roads.');
  assert.equal(describe(summarise([speed(40)], 1000)), 'Traffic is clear.');
});
