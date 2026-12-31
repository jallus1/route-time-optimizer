import test from 'node:test';
import assert from 'node:assert/strict';
import { pointAt } from '../src/core/geometry.js';
import { Tracker } from '../src/features/navigation/tracker.js';

// North 1 km, U-turn, then back south on a carriageway about 21 m to the east.
const uTurn = {
  coords: [[78.4, 17.4], [78.4, 17.409], [78.4002, 17.409], [78.4002, 17.4]],
  steps: [
    { text: 'Drive north.', km: 1.0, start: 0 },
    { text: 'Make a right U-turn.', km: 0.021, start: 1 },
    { text: 'Turn right.', km: 1.0, start: 2 },
    { text: 'Your destination is on the left.', km: 0, start: 3 },
  ],
};

test('stays on the correct carriageway through a U-turn, despite GPS error', () => {
  const tracker = new Tracker(uTurn);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.0002; // up to about 11 m
  for (let along = 0; along <= tracker.total; along += 10) {
    const [lon, lat] = tracker.pointAt(along);
    const match = tracker.locate({ at: [lon + noise(), lat + noise()], heading: tracker.bearingAt(along) });
    assert.ok(Math.abs(match.along - along) < 45, `at ${along} m it thought ${match.along} m`);
    tracker.along = match.along;
  }
});

test('finds the rider again after a long gap, and sees when they leave the route', () => {
  const tracker = new Tracker(uTurn);
  assert.ok(tracker.locate({ at: tracker.pointAt(1500), heading: 180 }).along > 1400);
  assert.ok(tracker.locate({ at: [78.41, 17.404], heading: null }).distance > 900);
  const oneWay = new Tracker({ coords: [[78.4, 17.4], [78.4, 17.409]], steps: [] });
  assert.equal(oneWay.locate({ at: [78.4, 17.404], heading: 180 }).wrongWay, true);
  assert.equal(oneWay.locate({ at: [78.4, 17.404], heading: 5 }).wrongWay, false);
});

test('cuts out a piece of the route', () => {
  const piece = new Tracker({ coords: [[78.4, 17.4], [78.4, 17.41], [78.4, 17.42]], steps: [] }).between(500, 1500);
  assert.equal(piece.length, 3);
  assert.deepEqual(piece[1], [78.4, 17.41]);
});
