// The phone's microphone, as unprocessed as the browser allows.

const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

function whenVisible(cleanup, action) {
  const changed = () => { if (!document.hidden) action(); };
  document.addEventListener('visibilitychange', changed);
  cleanup.push(() => document.removeEventListener('visibilitychange', changed));
}

function keepScreenOn(cleanup) {
  let lock;
  let over = false;
  const request = async () => {
    try {
      lock = await navigator.wakeLock.request('screen');
      if (over) await lock.release();
    } catch { /* The screen may turn off then. */ }
  };
  cleanup.push(() => { over = true; return lock?.release(); });
  whenVisible(cleanup, request); // hiding the page ends the lock
  request();
}

/** Straight from the microphone. Web Audio runs on the speaker's clock and skips to keep up. */
async function readTrack(track, microphone, cleanup) {
  const reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 200 }).readable.getReader();
  cleanup.push(() => reader.cancel());
  const next = async () => {
    const { value: sound, done } = await reader.read();
    if (done) return false;
    try {
      const samples = new Float32Array(sound.numberOfFrames);
      sound.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
      microphone.rate = sound.sampleRate;
      microphone.hear(samples);
    } finally {
      sound.close();
    }
    return true;
  };
  if (!await next()) throw new Error('The microphone sent nothing. Start it again.');
  (async () => { while (await next()); })().catch(e => { microphone.problem = e; });
}

/** For browsers without MediaStreamTrackProcessor, such as Safari. */
async function tapAudio(track, microphone, cleanup) {
  const context = new AudioContext();
  cleanup.push(() => context.close());
  await context.resume();
  await context.audioWorklet.addModule(new URL('tap.js', import.meta.url));
  const tap = new AudioWorkletNode(context, 'tap', { channelCount: 1, channelCountMode: 'explicit' });
  tap.port.onmessage = ({ data }) => microphone.hear(data);
  // The tap outputs silence, but only runs when connected to something.
  context.createMediaStreamSource(new MediaStream([track])).connect(tap).connect(context.destination);
  whenVisible(cleanup, () => context.resume().catch(() => {}));
  microphone.rate = context.sampleRate;
}

class Microphone {
  rate = 0;
  problem = null;
  #waiting = [];
  #peak = 0;

  constructor(track) { this.track = track; }

  hear(samples) {
    this.#waiting.push(samples);
    for (const sample of samples) this.#peak = Math.max(this.#peak, Math.abs(sample));
  }

  /** The sound since the last call. Throws if the microphone stopped working. */
  take() {
    if (this.problem) throw this.problem;
    if (this.track.readyState !== 'live') throw new Error('The microphone was taken away. Start it again.');
    return this.#waiting.splice(0);
  }

  /** Loudness from 0 to 1 that falls off slowly. Call it once per frame. */
  level() {
    const db = 20 * Math.log10(this.#peak + 1e-5);
    this.#peak *= .85;
    return Math.min(1, Math.max(0, (db + 70) / 70));
  }

  /** Processing the browser admits to. Undefined where it does not say. */
  get processing() {
    const { echoCancellation, noiseSuppression, autoGainControl } = this.track.getSettings();
    return { echoCancellation, noiseSuppression, autoGainControl };
  }
}

/** Opens the microphone while `use` runs, and lets go of everything however that ends. */
export async function withMicrophone(use) {
  const cleanup = [];
  try {
    const media = await navigator.mediaDevices.getUserMedia({ audio: RAW });
    const [track] = media.getAudioTracks();
    cleanup.push(() => track.stop());
    const microphone = new Microphone(track);
    await (window.MediaStreamTrackProcessor ? readTrack : tapAudio)(track, microphone, cleanup);
    keepScreenOn(cleanup);
    return await use(microphone);
  } finally {
    await Promise.allSettled(cleanup.reverse().map(async undo => undo()));
  }
}
