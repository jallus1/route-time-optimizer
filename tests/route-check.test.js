import test from 'node:test';
import assert from 'node:assert/strict';
import { addCheck } from '../src/services/route-check.service.js';

const route = { km: 10, seconds: 900, bikeSeconds: 900, noBikesKm: 0, coords: [], steps: [] };
const answer = (metres, sections = []) => ({
  summary: { lengthInMeters: metres, travelTimeInSeconds: 600, trafficDelayInSeconds: 0 },
  legs: [{ points: Array(101) }],
  sections,
  guidance: { instructions: [{ street: 'NH65', pointIndex: 0, routeOffsetInMeters: 0, travelTimeInSeconds: 0 }, { pointIndex: 100, routeOffsetInMeters: metres, travelTimeInSeconds: 600 }] },
});

test('takes the live time, and gives a bike 60 km/h on open roads', () => {
  const checked = addCheck(route, answer(10000));
  assert.deepEqual([checked.seconds, checked.bikeSeconds], [600, 600]);
  const quick = answer(10000);
  quick.summary.travelTimeInSeconds = quick.guidance.instructions[1].travelTimeInSeconds = 400; // 90 km/h
  assert.equal(addCheck(route, quick).bikeSeconds, 600);
});

test('keeps our own length, and scales the time, when the traffic map only knows a longer way', () => {
  const checked = addCheck(route, answer(15000));
  assert.deepEqual([checked.km, checked.seconds], [10, 400]);
});

test('places slow and closed roads along the route', () => {
  const { traffic } = addCheck(route, answer(10000, [
    { sectionType: 'TRAFFIC', simpleCategory: 'ROAD_WORK', magnitudeOfDelay: 4, startPointIndex: 20, endPointIndex: 30 },
    { sectionType: 'TRAFFIC', simpleCategory: 'ROAD_CLOSURE', magnitudeOfDelay: 4, startPointIndex: 50, endPointIndex: 60 },
  ]));
  assert.deepEqual(traffic.sections.map(({ level, start, end }) => [level, start, end]), [['clear', 0, 2000], ['slow', 2000, 3000], ['clear', 3000, 5000], ['jam', 5000, 6000], ['clear', 6000, 10000]]);
  assert.equal(traffic.closed, true);
});
