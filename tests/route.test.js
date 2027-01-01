import test from 'node:test';
import assert from 'node:assert/strict';
import { bikeSeconds, mainRoads } from '../src/core/road-times.js';
import { firstChoice, rank, isNewRoute } from '../src/services/route.service.js';

const route = (km, seconds, lon, more = {}) => ({ km, seconds, coords: [[lon, 17.40], [lon, 17.43]], ...more });
const kinds = (routes, options) => rank(routes, options).map((r) => [r.kind, r.km]);

test('puts the shortest first as easy, then the quickest as fast', () => {
  assert.deepEqual(kinds([route(8.5, 1000, 78.35), route(5.4, 1300, 78.37), route(7, 1400, 78.39)]), [['easy', 5.4], ['fast', 8.5], ['other', 7]]);
});

test('calls one route best when it is both, or as good as both', () => {
  assert.deepEqual(kinds([route(8.5, 1500, 78.35), route(5.4, 1300, 78.37)]), [['best', 5.4], ['next', 8.5]]);
  assert.equal(kinds([route(8.5, 1280, 78.35), route(5.4, 1300, 78.37)])[0][0], 'best'); // 20 seconds is nothing
});

test('chooses fewest km or least time first, as asked', () => {
  const two = rank([route(5.4, 1320, 78.37), route(8.5, 1080, 78.35)]);
  assert.equal(two[firstChoice(two)].km, 5.4);
  assert.equal(two[firstChoice(two, 'time')].km, 8.5);
  assert.equal(firstChoice(rank([route(5.4, 1000, 78.37)]), 'time'), 0); // the only one is both
  assert.equal(firstChoice([], 'time'), 0);
});

test('leaves out a closed road, unless there is no other way', () => {
  const closed = route(4, 900, 78.39, { traffic: { closed: true } });
  assert.deepEqual(kinds([closed, route(5.4, 1300, 78.37)]), [['best', 5.4]]);
  assert.deepEqual(kinds([closed]), [['best', 4]]);
});

test('skips toll routes for cars only when asked, and not for a huge detour', () => {
  const toll = route(5, 500, 78.35, { toll: true });
  assert.equal(rank([toll, route(6.8, 1100, 78.37)], { avoidTolls: true })[0].km, 6.8);
  assert.equal(rank([toll, route(6.8, 1100, 78.37)], { avoidTolls: false })[0].km, 5);
  assert.equal(rank([toll, route(9, 1100, 78.37)], { avoidTolls: true })[0].km, 5);
});

test('lets bikes use toll highways, but not the ring road, expressways or car-only routes', () => {
  const highway = route(395, 30000, 78.35, { toll: true });
  const banned = [{ toll: true, ringRoadKm: 20 }, { motorwayKm: 12 }, { carOnly: true }].map((more, i) => route(390, 28000, 78.39 + i / 50, more));
  assert.deepEqual(rank([...banned, highway], { vehicle: 'bike' }).map((r) => r.km), [395]);
});

test('gives a bike its own time', () => {
  assert.equal(rank([route(100, 4000, 78.35, { bikeSeconds: 6000 })], { vehicle: 'bike' })[0].seconds, 6000);
  assert.equal(rank([route(100, 4000, 78.35, { bikeSeconds: 6000 })], { vehicle: 'car' })[0].seconds, 4000);
  assert.equal(bikeSeconds([{ km: 100, seconds: 4000 }]), 6000); // a car at 90 km/h, a bike at 60
  assert.equal(bikeSeconds([{ km: 5, seconds: 1000 }], 400), 800); // half of a 400 second jam is skipped
});

test('merges near-identical routes and keeps the quicker one', () => {
  const merged = rank([route(6.797, 1842, 78.37), route(6.825, 1764, 78.37)]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].seconds, 1764);
});

test('names the two main roads', () => {
  assert.equal(mainRoads([{ km: 1, name: 'ESCI Road' }, { km: 9, name: 'NH65' }, { km: 3, name: 'NH16' }, { km: 4, name: undefined }]), 'NH65 and NH16');
});

test('never gives a bike a route that was made for cars', () => {
  const car = route(9, 800, 78.35, { carOnly: true });
  assert.deepEqual(kinds([car, route(7, 1200, 78.37)], { vehicle: 'bike' }), [['best', 7]]);
  assert.deepEqual(kinds([car], { vehicle: 'bike' }), []); // rather none than a wrong one
  assert.deepEqual(kinds([car], { vehicle: 'car' }), [['best', 9]]);
});

test('a car route does not hide the same route found for a bike', () => {
  const bike = route(7, 1200, 78.37), car = { ...bike, carOnly: true };
  assert.equal(isNewRoute(bike, [car]), true);
  assert.equal(isNewRoute(car, [bike]), false); // a car may use the bike's
  assert.equal(isNewRoute(bike, [bike]), false);
});
