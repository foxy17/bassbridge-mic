// What the microphone page shows.

const $ = id => document.getElementById(id);
const REPORTED = { true: 'On', false: 'Off', undefined: 'Not reported' };

export const button = $('start');

export function showMode(mode) {
  for (const part of document.querySelectorAll('[data-mode]')) part.hidden = part.dataset.mode !== mode;
}

export function say(word, status) {
  $('word').textContent = word;
  $('status').textContent = status;
}

export function showStatus(text) { $('status').textContent = text; }

function moveCap(level) { $('cap').style.transform = `scale(${.88 + .55 * level})`; }

/** Moves the cap with the loudness until the returned function is called. */
export function followLevel(microphone) {
  let frame;
  const draw = () => {
    moveCap(microphone.level());
    frame = requestAnimationFrame(draw);
  };
  draw();
  return () => {
    cancelAnimationFrame(frame);
    moveCap(0);
  };
}

export function showProcessing(processing) {
  for (const [name, on] of Object.entries(processing)) {
    $(name).textContent = REPORTED[on];
    $(name).dataset.on = on;
  }
  $('processing').hidden = false;
}

export function explain(problem) {
  switch (problem.name) {
    case 'NotAllowedError': return 'The microphone was not allowed. Reload this page and tap Allow.';
    case 'NotFoundError': return 'This device has no microphone. Connect one, or open this page on your phone.';
    default: return problem.message;
  }
}
