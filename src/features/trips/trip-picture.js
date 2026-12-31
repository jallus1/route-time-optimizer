// A small drawing of a trip: both routes with their start and end.
const SVG = 'http://www.w3.org/2000/svg';
const WIDTH = 128, HEIGHT = 196, EDGE = 24;

function shape(name, attributes) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

export function tripPicture({ line, rivalLine }) {
  const picture = shape('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true', class: 'trip-picture' });
  const squash = Math.cos((line[0][1] * Math.PI) / 180); // a degree sideways is shorter than a degree up
  const flat = (points) => points.map(([lng, lat]) => [lng * squash, -lat]);
  const all = flat([...line, ...rivalLine ?? []]);
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const scale = Math.min((WIDTH - 2 * EDGE) / (wide || 1e-9), (HEIGHT - 2 * EDGE) / (high || 1e-9));
  const place = ([x, y]) => [(WIDTH - wide * scale) / 2 + (x - left) * scale, (HEIGHT - high * scale) / 2 + (y - top) * scale];
  const draw = (points, className) => picture.append(shape('polyline', { class: className, points: flat(points).map((p) => place(p).map((n) => n.toFixed(1)).join()).join(' ') }));
  if (rivalLine) draw(rivalLine, 'rival');
  draw(line, 'mine');
  for (const [point, className] of [[line[0], 'start'], [line.at(-1), 'end']]) {
    const [cx, cy] = place(flat([point])[0]);
    picture.append(shape('circle', { class: className, cx, cy, r: 8 }));
  }
  return picture;
}
