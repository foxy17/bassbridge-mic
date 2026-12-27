// The room at the top of the page, whose speakers can be dragged.
import { distance, earliness, keepInRoom, moveTo, waits } from './room.js';
import { SLOWDOWN, createWaves } from './waves.js';

const STEP = .1; // metres per arrow key
const KEYS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
const NUMBERS = 4; // per speaker, for the shader
const STANDS_AT = .88; // how far down its picture a speaker touches the floor
const MARGIN = 10; // pixels around a speaker
const FARTHEST = 4; // metres to the front
const TOGETHER_MS = .05; // differences that show as 0.0
const SEAT_LAYER = 50; // as in the style sheet
const TRACK_MS = 4; // length of the arrival track
const SETTLE_SECONDS = .25; // how gently waves move to a new wait
const DEMO_MS = 7500; // two hits without BassBridge before it switches on

const number = (style, name) => parseFloat(style.getPropertyValue(name));
const ms = value => `${value.toFixed(1)} ms`;
const inWords = (value, none, some) => value < TOGETHER_MS ? none : some(ms(value));

/** Says in words what the seat hears. */
function describe(early, names) {
  const most = Math.max(...early);
  if (most < TOGETHER_MS) return 'All three arrive together, as one hit.';
  return `${names[early.indexOf(most)]} arrives ${ms(most)} too early.`;
}

/** Sets up the stage. `still` leaves out everything that moves by itself. */
export function createStage(root, { still }) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const choices = Array.from(root.querySelectorAll('.choice button'));
  const marks = Array.from(root.querySelectorAll('.track i'));
  const verdict = root.querySelector('#verdict');
  const header = document.querySelector('.top');
  const controls = root.querySelector('.sync');
  const seat = root.querySelector('.seat img');
  const speakers = Array.from(root.querySelectorAll('.speaker'), element => ({
    element,
    tag: element.querySelector('.tag'),
    low: 'low' in element.dataset,
    position: [0, 0],
    moved: false,
    wait: 0, // seconds on screen
  }));
  const names = speakers.map(s => s.element.dataset.name);

  const scene = {
    seat: [0, 0], metre: 1, tilt: 1, strength: 1, speakers: new Float32Array(speakers.length * NUMBERS),
    beforeFrame(seconds) {
      const share = 1 - Math.exp(-seconds / SETTLE_SECONDS);
      speakers.forEach((s, i) => {
        const at = i * NUMBERS + 2;
        scene.speakers[at] += (s.wait - scene.speakers[at]) * share;
      });
    },
    arrived(i) {
      const options = { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)', composite: 'add' };
      // Bumps add up, so hits that arrive together give one big one.
      seat.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(1)' }], options);
      marks[i].animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], options);
    },
  };
  const waves = still ? null : createWaves(root.querySelector('.waves'), scene);
  let synced = still;

  function update() {
    const positions = speakers.map(s => s.position);
    const waiting = synced ? waits(positions) : positions.map(() => 0);
    const early = earliness(positions, waiting);
    speakers.forEach((s, i) => {
      const { element, tag, low, position, moved } = s;
      if (moved) {
        element.style.setProperty('--x', position[0]);
        element.style.setProperty('--y', position[1]);
        // Closer ones in front, but the small one could disappear behind the others.
        element.style.zIndex = low ? SEAT_LAYER + 40 : Math.round(SEAT_LAYER - 10 * position[1]);
      }
      const metres = `${distance(position).toFixed(1)} m`;
      const timing = synced ? inWords(waiting[i], 'no wait', t => `waits ${t}`) : inWords(early[i], 'last', t => `${t} early`);
      tag.textContent = `${metres}, ${timing}`;
      element.ariaLabel = `${names[i]}, ${metres} away, ${timing}. Move it with the arrow keys.`;
      s.wait = waiting[i] * SLOWDOWN / 1000;
      scene.speakers.set(position, i * NUMBERS);
      scene.speakers[i * NUMBERS + 3] = Number(low);
      marks[i].style.setProperty('--at', Math.max(0, 1 - early[i] / TRACK_MS));
    });
    verdict.textContent = describe(early, names);
    for (const c of choices) c.ariaPressed = String((c.dataset.synced === 'true') === synced);
  }

  /** Where a speaker can stand without getting under the text or the controls. */
  function boundsOf({ element }) {
    const stage = root.getBoundingClientRect();
    const pitch = root.querySelector('.pitch').getBoundingClientRect();
    const beside = pitch.right < stage.left + stage.width * .6; // or else below the text
    const halfWidth = Math.max(element.offsetWidth, element.querySelector('.tag').offsetWidth) / 2 + MARGIN;
    const above = element.offsetHeight * STANDS_AT + MARGIN;
    const below = element.offsetHeight * (1 - STANDS_AT) + element.querySelector('.tag').offsetHeight + MARGIN;
    const x = px => (px - scene.seat[0]) / scene.metre;
    const y = px => (scene.seat[1] - px) / (scene.metre * scene.tilt);
    return {
      left: x((beside ? pitch.right - stage.left : 0) + halfWidth),
      right: x(stage.width - halfWidth),
      front: Math.min(FARTHEST, y((beside ? header.offsetHeight : pitch.bottom - stage.top) + above)),
      back: y((beside ? stage.height : controls.getBoundingClientRect().top - stage.top) - below),
    };
  }

  function measure() {
    const style = getComputedStyle(root);
    scene.metre = number(style, '--m');
    scene.tilt = number(style, '--tilt');
    scene.seat = [
      root.clientWidth * number(style, '--seat-x') / 100,
      root.clientHeight * number(style, '--seat-y') / 100,
    ];
    for (const s of speakers) {
      if (s.moved) {
        s.position = keepInRoom(s.position, boundsOf(s));
      } else {
        const own = getComputedStyle(s.element);
        s.position = [number(own, '--x'), number(own, '--y')];
      }
    }
    waves?.resize();
    update();
  }

  function move(speaker, position) {
    const others = speakers.filter(s => s !== speaker).map(s => s.position);
    speaker.position = moveTo(position, speaker.position, others, boundsOf(speaker));
    speaker.moved = true;
    update();
  }

  // Shows the difference once, as soon as the choice is on screen.
  let demo;
  const demoStart = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    demoStart.disconnect();
    demo = setTimeout(() => choose(true), DEMO_MS);
  }, { threshold: 1 });
  if (!still) demoStart.observe(controls);

  function choose(on) {
    demoStart.disconnect();
    clearTimeout(demo);
    synced = on;
    update();
  }

  for (const speaker of speakers) {
    let grab = null;
    const { element } = speaker;
    const listen = (type, handler) => element.addEventListener(type, handler, { signal });
    listen('pointerdown', event => {
      if (event.button) return;
      element.setPointerCapture(event.pointerId);
      grab = { x: event.clientX, y: event.clientY, from: speaker.position };
    });
    listen('pointermove', event => {
      if (!grab) return;
      move(speaker, [
        grab.from[0] + (event.clientX - grab.x) / scene.metre,
        grab.from[1] - (event.clientY - grab.y) / (scene.metre * scene.tilt),
      ]);
    });
    listen('lostpointercapture', () => { grab = null; });
    listen('keydown', event => {
      const by = KEYS[event.key];
      if (!by) return;
      event.preventDefault();
      move(speaker, [speaker.position[0] + by[0], speaker.position[1] + by[1]]);
    });
  }

  for (const c of choices) c.addEventListener('click', () => choose(c.dataset.synced === 'true'), { signal });

  // Draw only while someone can see it.
  let onScreen = true;
  const run = () => { if (onScreen && !document.hidden) waves?.start(); else waves?.stop(); };
  const visibility = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; run(); });
  const size = new ResizeObserver(measure);
  document.addEventListener('visibilitychange', run, { signal });
  visibility.observe(root);
  size.observe(root);
  measure();

  return {
    scene,
    destroy() {
      demoStart.disconnect();
      clearTimeout(demo);
      listeners.abort();
      visibility.disconnect();
      size.disconnect();
      waves?.destroy();
    },
  };
}
