// The room at the top of the page, whose speakers can be dragged.
import { distance, keepInRoom, spreadMs, waits } from './room.js';
import { SLOWDOWN, createWaves } from './waves.js';

const STEP = .1; // metres per arrow key
const KEYS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
const NUMBERS = 4; // per speaker, for the shader

const number = (style, name) => parseFloat(style.getPropertyValue(name));

/** Sets up the stage. `still` leaves out the moving waves. */
export function createStage(root, { still }) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const toggle = root.querySelector('.switch');
  const apart = root.querySelector('#apart');
  const speakers = Array.from(root.querySelectorAll('.speaker'), element => {
    const style = getComputedStyle(element);
    return {
      element,
      tag: element.querySelector('.tag'),
      crest: Number(element.dataset.crest),
      position: [number(style, '--x'), number(style, '--y')],
      moved: false,
    };
  });
  const scene = { seat: [0, 0], metre: 1, tilt: 1, strength: 1, speakers: new Float32Array(speakers.length * NUMBERS) };
  const waves = still ? null : createWaves(root.querySelector('.waves'), scene);
  let bounds;

  function update() {
    const positions = speakers.map(s => s.position);
    const waiting = toggle.ariaChecked === 'true' ? waits(positions) : positions.map(() => 0);
    speakers.forEach(({ element, tag, crest, position, moved }, i) => {
      if (moved) {
        element.style.setProperty('--x', position[0]);
        element.style.setProperty('--y', position[1]);
      }
      const metres = `${distance(position).toFixed(1)} m`;
      const wait = `waits ${waiting[i].toFixed(1)} ms`;
      tag.textContent = `${metres}, ${wait}`;
      element.ariaLabel = `${element.dataset.name}, ${metres} away, ${wait}. Move it with the arrow keys.`;
      scene.speakers.set([...position, waiting[i] * SLOWDOWN / 1000, crest], i * NUMBERS);
    });
    apart.textContent = `Arriving ${spreadMs(positions, waiting).toFixed(1)} ms apart`;
  }

  function measure() {
    const style = getComputedStyle(root);
    const { clientWidth: width, clientHeight: height } = root;
    scene.metre = number(style, '--m');
    scene.tilt = number(style, '--tilt');
    scene.seat = [width * number(style, '--seat-x') / 100, height * number(style, '--seat-y') / 100];
    const margin = .3;
    const depth = scene.metre * scene.tilt;
    bounds = {
      left: margin - scene.seat[0] / scene.metre,
      right: (width - scene.seat[0]) / scene.metre - margin,
      front: scene.seat[1] / depth - 1.3,
      back: Math.min(0, (scene.seat[1] - height) / depth + .5),
    };
    for (const s of speakers) {
      if (s.moved) {
        s.position = keepInRoom(s.position, bounds);
      } else {
        const own = getComputedStyle(s.element);
        s.position = [number(own, '--x'), number(own, '--y')];
      }
    }
    waves?.resize();
    update();
  }

  function move(speaker, position) {
    speaker.position = keepInRoom(position, bounds);
    speaker.moved = true;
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

  toggle.addEventListener('click', () => {
    toggle.ariaChecked = String(toggle.ariaChecked !== 'true');
    update();
  }, { signal });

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
      listeners.abort();
      visibility.disconnect();
      size.disconnect();
      waves?.destroy();
    },
  };
}
