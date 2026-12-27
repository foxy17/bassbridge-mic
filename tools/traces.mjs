// Draws the wide sound traces of the calibration section: node tools/traces.mjs
import { writeFileSync } from 'node:fs';

const WIDTH = 1600;
const HEIGHT = 240;
const BONE = '#f4efe4';
const CONE = '#f2bc1b';

/** An image of `wave`, which maps 0..1 to -1..1, stretched to whatever size it gets. */
function trace(name, color, points, wave) {
  const path = Array.from({ length: points + 1 }, (_, i) => {
    const x = i / points;
    return `${(x * WIDTH).toFixed(1)} ${(HEIGHT / 2 * (1 - .96 * wave(x))).toFixed(1)}`;
  });
  writeFileSync(new URL(`../img/${name}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none">`
    + `<path d="M${path.join('L')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>\n`);
}

let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
const fade = (x, length) => Math.min(1, x / length, (1 - x) / length);

// A hiss that gets 10 dB louder halfway.
trace('hiss', BONE, 1400, x => random() * fade(x, .02) * (x < .5 ? 10 ** (-10 / 20) : 1));

// A sweep whose pitch rises exponentially. Fewer octaves than the real one, so that it can be drawn.
const [LOW, HIGH] = [3, 130];
const RATIO = Math.log(HIGH / LOW);
trace('sweep', BONE, 5000, x => Math.sin(2 * Math.PI * LOW / RATIO * (Math.exp(x * RATIO) - 1)) * fade(x, .02) * .9);

// The same hit from two speakers.
const hit = (width, crests) => x => {
  const from = (x - .5) / width;
  return Math.exp(-from * from) * Math.cos(from * crests);
};
trace('hit-main', BONE, 1200, hit(.05, 6));
trace('hit-bass', CONE, 1200, hit(.11, 3.4));
