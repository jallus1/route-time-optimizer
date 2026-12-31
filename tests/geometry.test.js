import test from 'node:test';
import assert from 'node:assert/strict';
import { bearingBetween, decodePolyline, labelPoint, metresBetween } from '../src/core/geometry.js';

const route = (km, seconds, lon, toll = false) => ({ km, seconds, toll, coords: [[lon, 17.40], [lon, 17.43]] });

test('decodes the published polyline example', () => {
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 1e5), [[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
});

test('measures distance and bearing', () => {
  assert.ok(Math.abs(metresBetween([78, 17], [78, 18]) - 111195) < 50);
  assert.equal(Math.round(bearingBetween([78, 17], [79, 17])), 90);
  assert.equal(Math.round(bearingBetween([78, 17], [78, 16])), 180);
});

test('labels a route away from the others', () => {
  const a = { coords: [[78.4, 17.40], [78.4, 17.44]] };
  const b = { coords: [[78.4, 17.40], [78.4, 17.42], [78.43, 17.44]] };
  assert.ok(labelPoint(a, [b])[1] > 17.42);
  assert.ok(labelPoint(a, []));
});
