import test from 'node:test';
import assert from 'node:assert/strict';
import { learnPace } from '../src/features/routes/travel-time.js';

test('learns pace gradually', () => {
  assert.ok(Math.abs(learnPace(undefined, 1400, 1740) - 0.805) < 0.01);
  assert.ok(Math.abs(learnPace(0.8, 1740, 1740) - 0.867) < 0.01);
});

test('does not let one odd ride spoil the times', () => {
  assert.equal(learnPace(undefined, 60, 1740), 0.7);
  assert.equal(learnPace(undefined, 9000, 1740), 1.35);
});
