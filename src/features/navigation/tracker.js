// Follows a route from GPS positions. No screen code.
import { bearingBetween, cumulativeMetres, metresBetween, pointAt } from '../../core/geometry.js';

const angleBetween = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

function nearestOnSegment(p, a, b) {
  const scale = Math.cos((p[1] * Math.PI) / 180);
  const dx = (b[0] - a[0]) * scale, dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t = length ? Math.min(1, Math.max(0, (((p[0] - a[0]) * scale) * dx + (p[1] - a[1]) * dy) / length)) : 0;
  const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { t, distance: metresBetween(p, at) };
}

export class Tracker {
  constructor(route) {
    this.route = route;
    this.cumulative = cumulativeMetres(route.coords);
    this.total = this.cumulative.at(-1);
    this.along = 0;
  }

  // Where on the route is this GPS fix? Looks near the last position first. After
  // a U-turn both carriageways are close together, so direction and distance
  // skipped count against a match as well as distance from the line.
  locate(fix) {
    const near = this.#search(fix, this.along - 60, this.along + 400);
    return near && near.distance <= 45 && !near.wrongWay ? near : this.#search(fix, 0, this.total);
  }

  #search(fix, from, to) {
    const { coords } = this.route;
    let best = null;
    for (let i = 0; i < coords.length - 1; i++) {
      if (this.cumulative[i + 1] < from || this.cumulative[i] > to) continue;
      const { t, distance } = nearestOnSegment(fix.at, coords[i], coords[i + 1]);
      const along = this.cumulative[i] + (this.cumulative[i + 1] - this.cumulative[i]) * t;
      const wrongWay = fix.heading != null && angleBetween(fix.heading, bearingBetween(coords[i], coords[i + 1])) > 100;
      const score = distance + (wrongWay ? 40 : 0) + Math.abs(along - this.along) * 0.03;
      if (!best || score < best.score) best = { along, distance, score, wrongWay };
    }
    return best;
  }

  // The next turn, and the one after it.
  upcoming(along = this.along) {
    const { steps } = this.route;
    const found = steps.findIndex((step) => this.cumulative[step.start] > along + 5);
    const index = found === -1 ? steps.length - 1 : found;
    const step = steps[index];
    return { index, step, metres: Math.max(0, this.cumulative[step.start] - along), after: steps[index + 1] };
  }

  // The piece of road between two distances along the route.
  between(from, to) {
    const { coords } = this.route;
    return [this.pointAt(from), ...coords.filter((_, i) => this.cumulative[i] > from && this.cumulative[i] < to), this.pointAt(to)];
  }

  pointAt(along) {
    return pointAt(this.route.coords, this.cumulative, along);
  }

  bearingAt(along) {
    const here = Math.min(along, this.total - 1);
    return bearingBetween(this.pointAt(here), this.pointAt(Math.min(this.total, here + 25)));
  }
}
