import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCoordinates, readTrip, tripLink } from '../src/core/links.js';

test('reads coordinates and Google Maps links, preferring the place pin', () => {
  assert.deepEqual(parseCoordinates('17.3850, 78.4867'), [78.4867, 17.385]);
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/place/X/@17.1,78.1,17z/data=!3m1!8m2!3d17.385!4d78.4867'), [78.4867, 17.385]);
  assert.equal(parseCoordinates('https://maps.app.goo.gl/abc123'), null);
  assert.equal(parseCoordinates('Charminar'), null);
  assert.equal(parseCoordinates('95, 200'), null);
});

test('a trip link round-trips and ignores rubbish', () => {
  const trip = { from: { name: 'Home, sweet & home', at: [78.4, 17.4] }, to: { name: 'Work', at: [78.5, 17.5] }, vehicle: 'car' };
  assert.deepEqual(readTrip(new URL(tripLink('https://example.com/app/', trip)).hash), trip);
  assert.deepEqual(readTrip('#from=abc&to='), { from: null, to: null, vehicle: null });
});
