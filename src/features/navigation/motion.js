// Turns GPS reports, which come about once a second, into smooth movement. No screen code.
import { bearingBetween, metresBetween, moveBy } from '../../core/geometry.js';

const LOOK_AHEAD = 2; // seconds to keep moving when the next report is late
const SLOWEST = 0.8; // metres a second. Slower than a walk is standing still
const FASTEST = 60; // metres a second, about 215 km/h
const JUMP = 150; // metres. A bigger correction jumps there instead of sliding

export function turnTowards(bearing, target, amount) {
  const turn = ((((target - bearing + 180) % 360) + 360) % 360) - 180;
  return bearing + turn * Math.min(1, amount);
}

// One GPS report in the app's own form. Some phones leave out the speed or direction,
// so they are worked out from how far the phone has moved since the last reports.
// GPS wanders a few metres even when the phone lies on a table. That is not movement, so the place then stays the same.
export function readFix({ coords, timestamp }, last) {
  const at = [coords.longitude, coords.latitude];
  const seconds = last ? (timestamp - last.time) / 1000 : 0;
  const away = last ? metresBetween(last.at, at) : 0; // from where it was last drawn
  let speed = coords.speed;
  if (!Number.isFinite(speed)) {
    const wobble = last?.speed ? Math.max(4, coords.accuracy / 2) : Math.max(10, coords.accuracy); // setting off needs a clear move
    speed = seconds > 0 && away > wobble ? metresBetween(last.raw, at) / seconds : 0;
    if (speed > FASTEST) speed = last.speed; // the GPS jumped, not the vehicle
  }
  const clearer = last?.sure > 20 && coords.accuracy < last.sure * 0.7; // the first position is often rough
  if (last && !clearer && speed < SLOWEST && away < Math.max(10, coords.accuracy)) {
    return { ...last, raw: at, accuracy: coords.accuracy, speed: 0, heading: null, time: timestamp };
  }
  const base = last?.base ?? at; // where the direction is measured from
  const far = metresBetween(base, at) > Math.max(8, coords.accuracy / 2);
  const moving = speed > 1.5;
  let heading = null;
  if (moving && Number.isFinite(coords.heading)) heading = coords.heading;
  else if (moving) heading = far ? bearingBetween(base, at) : last?.heading ?? null;
  return { at, sure: coords.accuracy, raw: at, accuracy: coords.accuracy, speed, heading, time: timestamp, base: far ? at : base };
}

// Where to draw the vehicle at each moment. Between reports it keeps going at the last known speed,
// and each new report's difference fades out gently instead of making it jump.
export class Motion {
  at = null;
  bearing = 0;
  along = 0; // metres along the route, while on it
  #report = null;
  #behind = 0; // metres still to correct along the route
  #aside = [0, 0]; // degrees still to correct in any direction

  // On the route: { tracker, along, speed }. Off it, or without one: { at, heading, speed }.
  report(report, now) {
    const same = report.tracker && report.tracker === this.#report?.tracker;
    const gap = same ? this.along - report.along : 0;
    this.#behind = Math.abs(gap) < JUMP ? gap : 0;
    if (same && !this.#behind) this.along = report.along;
    this.#report = { ...report, now };
    if (!same) {
      const to = report.tracker ? report.tracker.pointAt(report.along) : report.at;
      const near = this.at && metresBetween(this.at, to) < JUMP;
      this.#aside = near ? [this.at[0] - to[0], this.at[1] - to[1]] : [0, 0];
      this.along = report.along ?? 0;
    }
  }

  step(now, seconds) {
    const { tracker, along, at, heading, speed, now: start } = this.#report;
    const first = !this.at;
    const fade = Math.exp(-2.5 * seconds);
    const ahead = speed * Math.min(LOOK_AHEAD, Math.max(0, (now - start) / 1000));
    this.#behind *= fade;
    this.#aside = this.#aside.map((part) => part * fade);
    let to, facing;
    if (tracker) {
      const next = Math.min(tracker.total, along + ahead + this.#behind);
      // Braking can put the next report a little behind the drawn place. Wait there instead of rolling back.
      this.along = next < this.along && this.along - next < 30 ? this.along : next;
      to = tracker.pointAt(this.along);
      facing = tracker.bearingAt(this.along);
    } else {
      to = heading == null ? at : moveBy(at, heading, ahead);
      facing = heading ?? this.bearing;
    }
    this.at = [to[0] + this.#aside[0], to[1] + this.#aside[1]];
    this.bearing = turnTowards(this.bearing, facing, first ? 1 : seconds * 5);
  }
}
