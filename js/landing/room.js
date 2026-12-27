// The acoustics of the stage. Positions are metres from the seat: x to the right, y to the front.

const METRES_PER_MS = .343;
const NEAREST = .75;
const APART = .7;

export const distance = ([x, y]) => Math.hypot(x, y);
export const flightMs = position => distance(position) / METRES_PER_MS;

/** How long each speaker waits so that all of them arrive with the farthest one. */
export function waits(positions) {
  const flights = positions.map(flightMs);
  const longest = Math.max(...flights);
  return flights.map(ms => longest - ms);
}

/** How long before the last arrival each speaker is heard. */
export function earliness(positions, waiting) {
  const arrivals = positions.map((p, i) => flightMs(p) + waiting[i]);
  const last = Math.max(...arrivals);
  return arrivals.map(ms => last - ms);
}

/** Keeps a position within `bounds` and off the seat. */
export function keepInRoom([x, y], { left, right, front, back }) {
  x = Math.min(right, Math.max(left, x));
  y = Math.min(front, Math.max(back, y));
  if (distance([x, y]) >= NEAREST) return [x, y];
  // Straight ahead is always free.
  return [x, Math.sqrt(NEAREST ** 2 - x ** 2)];
}

/** Where a speaker ends up on its way to `wanted`. It goes around the `others`, or stays at `from`. */
export function moveTo(wanted, from, others, bounds) {
  let [x, y] = keepInRoom(wanted, bounds);
  for (const other of others) {
    const away = [x - other[0], y - other[1]];
    const d = distance(away);
    if (d >= APART) continue;
    const [dx, dy] = d ? away.map(v => v / d) : [0, 1];
    [x, y] = keepInRoom([other[0] + dx * APART, other[1] + dy * APART], bounds);
  }
  const free = others.every(other => distance([x - other[0], y - other[1]]) > APART - .01);
  return free ? [x, y] : from;
}
