// A look at this device's own microphone, for visitors without a code.
import { withMicrophone } from './microphone.js';
import { button, explain, followLevel, say, showProcessing } from './view.js';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const verdict = processing => Object.values(processing).some(Boolean)
  ? 'This browser still changes the sound. Another browser or microphone will measure better.'
  : 'Speak or clap. The cone should move with you.';

let running = false;

async function listen(microphone) {
  say('Listening', verdict(microphone.processing));
  showProcessing(microphone.processing);
  button.textContent = 'Stop';
  button.disabled = false;
  const stopFollowing = followLevel(microphone);
  try {
    while (running) {
      microphone.take(); // nothing is kept
      await pause(50);
    }
  } finally {
    stopFollowing();
  }
}

async function toggle() {
  if (running) {
    running = false;
    return;
  }
  running = true;
  button.disabled = true;
  say('Starting', '');
  try {
    await withMicrophone(listen);
    say('Stopped', '');
  } catch (e) {
    say('Stopped', explain(e));
  }
  running = false;
  button.textContent = 'Start microphone';
  button.disabled = false;
}

export function check() {
  say('Off', '');
  button.disabled = false;
  button.onclick = toggle;
}
