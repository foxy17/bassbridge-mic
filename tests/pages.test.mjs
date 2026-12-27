import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { earliness, flightMs, keepInRoom, moveTo, waits } from '../js/landing/room.js';
import { readInvitation } from '../js/mic/invitation.js';

const root = new URL('../', import.meta.url);
const base64url = bytes => Buffer.from(bytes).toString('base64url');

test('an invitation is read as BassBridge writes it', () => {
  const code = [1, 192, 168, 1, 4, 0xbc, 0x52, ...Array(16).fill(0xab), ...Array(32).fill(0xcd)];
  assert.deepEqual(readInvitation(`#${base64url(code)}`), {
    ip: '192.168.1.4', port: 48210, password: 'ab'.repeat(16), certificateHash: Array(32).fill('CD').join(':'),
  });
});

test('anything else is no invitation', () => {
  const other = [2, ...Array(54).fill(0)];
  for (const hash of ['', '#', '#calibration', '#%%%', `#${base64url(other)}`, `#${base64url([1, 2, 3])}`]) {
    assert.equal(readInvitation(hash), null, hash);
  }
});

test('waiting makes every speaker arrive with the farthest one', () => {
  const room = [[-1.1, 1.7], [1, 1.7], [1.3, .3]];
  const waiting = waits(room);
  assert.equal(Math.min(...waiting), 0);
  assert.ok(Math.max(...earliness(room, waiting)) < 1e-9);
  assert.ok(earliness(room, [0, 0, 0])[2] > 1, 'the closest one is early');
  assert.ok(Math.abs(flightMs([0, .343]) - 1) < 1e-9);
});

test('speakers stay in the room and off the seat', () => {
  const bounds = { left: -2, right: 2, front: 2, back: 0 };
  assert.deepEqual(keepInRoom([-9, 9], bounds), [-2, 2]);
  for (const spot of [[0, 0], [.1, .1], [0, .3], [.5, 0], [-.5, -.1]]) {
    assert.ok(Math.hypot(...keepInRoom(spot, bounds)) >= .7499);
  }
});

test('speakers never cover each other', () => {
  const bounds = { left: -2, right: 2, front: 2, back: 0 };
  const others = [[-1, 1.5], [2, 2]];
  for (let x = -3; x <= 3; x += .25) {
    for (let y = -1; y <= 3; y += .25) {
      const [px, py] = moveTo([x, y], [0, 1], others, bounds);
      for (const o of others) assert.ok(Math.hypot(px - o[0], py - o[1]) > .68, `${x}, ${y}`);
      assert.ok(Math.abs(px) <= 2 && py >= 0 && py <= 2);
    }
  }
});

test('every local file that a page or style names exists', () => {
  const missing = [];
  const files = ['index.html', 'mic/index.html', ...readdirSync(new URL('css/', root)).map(f => `css/${f}`)];
  for (const file of files) {
    const here = new URL(file, root);
    for (const [, a, b] of readFileSync(here, 'utf8').matchAll(/(?:src|href|srcset)="([^"#]+)"|url\(([^)]+)\)/g)) {
      const name = a ?? b;
      if (/^(https?|data):/.test(name)) continue;
      const target = new URL(name, here);
      try { readFileSync(target.pathname.endsWith('/') ? new URL('index.html', target) : target); } catch { missing.push(`${file}: ${name}`); }
    }
  }
  assert.deepEqual(missing, []);
});
