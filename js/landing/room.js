// The acoustics of the stage. Positions are metres from the seat: x to the right, y to the front.

const METRES_PER_MS = .343;
const NEAREST = .55;

export const distance = ([x, y]) => Math.hypot(x, y);
export const flightMs = position => distance(position) / METRES_PER_MS;

/** How long each speaker waits so that all of them arrive with the farthest one. */
export function waits(positions) {
  const flights = positions.map(flightMs);
  const longest = Math.max(...flights);
  return flights.map(ms => longest - ms);
}

/** Time between the first and the last arrival. */
export function spreadMs(positions, waiting) {
  const arrivals = positions.map((p, i) => flightMs(p) + waiting[i]);
  return Math.max(...arrivals) - Math.min(...arrivals);
}

/** Keeps a position within `bounds` and off the seat. */
export function keepInRoom([x, y], { left, right, front, back }) {
  x = Math.min(right, Math.max(left, x));
  y = Math.min(front, Math.max(back, y));
  const d = distance([x, y]);
  if (d >= NEAREST) return [x, y];
  return d ? [x / d * NEAREST, y / d * NEAREST] : [0, NEAREST];
}
