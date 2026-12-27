// The phone as the PC's microphone, after scanning the code.
import { connect, untilOver } from './link.js';
import { withMicrophone } from './microphone.js';
import { button, explain, followLevel, say, showStatus } from './view.js';

const MESSAGE_SAMPLES = 4000; // every browser can send 16 KB at once
const MOST_BUFFERED = 4e6;
const LOST = 'Lost the PC. If it shows a new code, scan that one.';
const UNREACHABLE = 'Is this phone on the same Wi-Fi? On the PC, keep the code on screen and click “Allow in firewall”.';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

let link = null; // while connected
let listening = false;
let finished = false; // the PC said goodbye

/** Keeps a connection to the PC until it says goodbye. */
async function stayConnected(invitation) {
  let failures = 0;
  while (!finished) {
    try {
      link = await connect(invitation);
    } catch {
      if (++failures > 1) say('Cannot reach the PC', UNREACHABLE);
      await pause(1000);
      continue;
    }
    failures = 0;
    if (!listening) say('Ready', '');
    button.disabled = listening;
    finished = await untilOver(link, showStatus);
    link.peer.close();
    link = null;
    button.disabled = true;
    if (finished) break;
    say('Connecting', listening ? '' : LOST);
    await pause(500);
  }
  say('Finished', 'You can close this page. To measure again, scan the new code.');
}

function introduce(microphone) {
  const { echoCancellation, noiseSuppression, autoGainControl } = microphone.processing;
  return JSON.stringify({
    rate: microphone.rate,
    ec: !!echoCancellation,
    ns: !!noiseSuppression,
    agc: !!autoGainControl,
    device: navigator.userAgent.match(/iPhone|iPad|Android/)?.[0] ?? '',
  });
}

/** Sends sound until something goes wrong, which it throws. */
async function stream(microphone) {
  if (!link) throw new Error(LOST);
  const { channel } = link;
  channel.send(introduce(microphone));
  for (;;) {
    const pieces = microphone.take();
    if (channel.readyState !== 'open' || channel.bufferedAmount > MOST_BUFFERED) throw new Error(LOST);
    for (const piece of pieces) {
      for (let i = 0; i < piece.length; i += MESSAGE_SAMPLES) channel.send(piece.slice(i, i + MESSAGE_SAMPLES));
    }
    await pause(20);
  }
}

async function start() {
  listening = true;
  button.hidden = true;
  say('Starting', '');
  let problem;
  try {
    await withMicrophone(async microphone => {
      say('Listening', '');
      const stopFollowing = followLevel(microphone);
      try { await stream(microphone); } finally { stopFollowing(); }
    });
  } catch (e) {
    problem = e;
  }
  listening = false;
  if (finished) return;
  button.hidden = false;
  button.disabled = !link;
  say(link ? 'Stopped' : 'Connecting', explain(problem));
}

export function calibrate(invitation) {
  say('Connecting', '');
  button.onclick = start;
  stayConnected(invitation);
}
