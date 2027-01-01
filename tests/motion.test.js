import test from 'node:test';
import assert from 'node:assert/strict';
import { metresBetween } from '../src/core/geometry.js';
import { Motion, readFix, turnTowards } from '../src/features/navigation/motion.js';
import { Tracker } from '../src/features/navigation/tracker.js';

const report = (lng, lat, time, more = {}) => ({ coords: { longitude: lng, latitude: lat, accuracy: 6, speed: null, heading: null, ...more }, timestamp: time });

test('works out speed and direction from the movement when the phone does not give them', () => {
  const first = readFix(report(78.4, 17.4, 0), null);
  assert.equal(first.speed, 0);
  assert.equal(first.heading, null);
  const second = readFix(report(78.4001, 17.4, 1000), first); // about 10.6 m east in one second
  assert.ok(Math.abs(second.speed - 10.6) < 0.3);
  assert.ok(Math.abs(second.heading - 90) < 1);
});

test('stays exactly in place while the phone is still, whether or not it reports a speed', () => {
  for (const speed of [null, 0, 0.4]) {
    let fix = readFix(report(78.4, 17.4, 0, { speed }), null);
    for (let i = 1; i <= 120; i++) { // two minutes of wandering, up to 5 m each way
      fix = readFix(report(78.4 + Math.sin(i * 7) * 0.000045, 17.4 + Math.cos(i * 5) * 0.000045, i * 1000, { speed }), fix);
      assert.deepEqual(fix.at, [78.4, 17.4]);
      assert.equal(fix.speed, 0);
      assert.equal(fix.heading, null);
    }
  }
});

test('starts moving again after a stop', () => {
  let fix = readFix(report(78.4, 17.4, 0), null);
  for (let i = 1; i <= 30; i++) fix = readFix(report(78.4, 17.4, i * 1000), fix);
  for (let i = 1; i <= 6; i++) fix = readFix(report(78.4 + i * 0.00008, 17.4, (30 + i) * 1000), fix); // 8.5 m/s east
  assert.ok(Math.abs(fix.speed - 8.5) < 0.3);
  assert.ok(Math.abs(fix.heading - 90) < 1);
});

test('takes the short way round, even after circling several times', () => {
  assert.equal(turnTowards(350, 10, 1), 370);
  assert.equal(turnTowards(1090, 0, 1), 1080); // three full circles, then 10 degrees back
  assert.equal(turnTowards(-1090, 0, 1), -1080);
});

test('a GPS jump does not show an impossible speed', () => {
  const first = readFix(report(78.4, 17.4, 0, { speed: 9 }), null);
  assert.equal(readFix(report(78.401, 17.4, 1000), first).speed, 9); // 106 m in one second
});

test('the phone’s own speed and direction are used when it has them', () => {
  const fix = readFix(report(78.4, 17.4, 0, { speed: 9, heading: 200 }), null);
  assert.equal(fix.speed, 9);
  assert.equal(fix.heading, 200);
});

const road = new Tracker({ coords: [[78.4, 17.4], [78.4, 17.41], [78.41, 17.41]], steps: [] });

test('moves evenly between reports, never backwards, and turns the corner', () => {
  const motion = new Motion();
  const corner = road.cumulative[1];
  let last = 0, biggest = 0;
  for (let ms = 0; ms <= 100000; ms += 20) {
    // One report a second at 15 m/s, each up to 6 m wrong.
    if (ms % 1000 === 0) motion.report({ tracker: road, along: Math.max(0, corner - 750 + ms * 0.015 + Math.sin(ms) * 6), speed: 15 }, ms);
    motion.step(ms, 0.02);
    if (ms) {
      assert.ok(motion.along >= last, `rolled back at ${ms}`);
      biggest = Math.max(biggest, motion.along - last);
    }
    last = motion.along;
  }
  assert.ok(biggest < 1.2, `a jump of ${biggest} m in one frame`); // an even 15 m/s is 0.3 m
  assert.ok(Math.abs(motion.along - (corner + 750)) < 25);
  assert.ok(Math.abs(motion.bearing % 360 - 90) < 2);
});

test('stops when the reports stop', () => {
  const motion = new Motion();
  motion.report({ tracker: road, along: 100, speed: 10 }, 0);
  for (let ms = 0; ms <= 20000; ms += 50) motion.step(ms, 0.05);
  assert.ok(Math.abs(motion.along - 120) < 1);
});

test('slides to the real position after leaving the route', () => {
  const motion = new Motion();
  motion.report({ tracker: road, along: 500, speed: 10 }, 0);
  motion.step(0, 0);
  const before = motion.at;
  const away = [before[0] + 0.0006, before[1]]; // about 64 m to the side
  motion.report({ at: away, heading: 90, speed: 0 }, 0);
  motion.step(20, 0.02);
  assert.ok(metresBetween(before, motion.at) < 5);
  for (let ms = 40; ms <= 4000; ms += 20) motion.step(ms, 0.02);
  assert.ok(metresBetween(away, motion.at) < 1);
});

test('takes a much clearer position, even while standing still', () => {
  const rough = readFix(report(78.4, 17.4, 0, { accuracy: 600 }), null);
  const clear = readFix(report(78.402, 17.4, 5000, { accuracy: 10, speed: 0 }), rough); // about 210 m away, inside the rough circle
  assert.deepEqual(clear.at, [78.402, 17.4]);
  assert.equal(clear.heading, null);
  const still = readFix(report(78.40202, 17.4, 6000, { accuracy: 5, speed: 0 }), clear); // both are clear, so it does not fidget
  assert.deepEqual(still.at, [78.402, 17.4]);
});
