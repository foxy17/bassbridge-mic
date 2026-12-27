// The floor of the stage: a woven speaker cone that sound travels across. One shader, no library.

export const SLOWDOWN = 400;
const SPEED = 343 / SLOWDOWN; // metres per second on screen
const PERIOD = 3.2; // seconds between two hits
const GAP = SPEED * PERIOD;
const LEAD = .4; // metres a hit is behind its speaker's own beat, so that it starts out of sight
const MAX_PIXEL_RATIO = 1.5;

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 seat;        // in CSS pixels from the top left
uniform float height;     // of the stage in CSS pixels
uniform float ratio;      // device pixels per CSS pixel
uniform float metre;      // in CSS pixels
uniform float tilt;
uniform float time;
uniform float strength;
uniform vec4 speakers[3]; // x and y in metres, wait in seconds, 1 for bass

const float SPEED = ${SPEED.toFixed(5)};
const float GAP = ${GAP.toFixed(5)};
const float LEAD = ${LEAD.toFixed(5)};
const float WEAVE = 4.;   // CSS pixels per thread

// The ring that a speaker sent out: its slope in xy, how much of its colour shows in z.
vec3 ring(vec2 at, vec4 speaker) {
  vec2 away = at - speaker.xy;
  float d = length(away) + .001;
  float width = mix(.045, .1, speaker.w);
  float behind = (mod(SPEED * (time - speaker.z) - d - LEAD + .5 * GAP, GAP) - .5 * GAP) / width;
  float level = exp(-.5 * d) * smoothstep(.0, .3, d);
  float crest = exp(-behind * behind);
  return vec3(away / d * behind * crest, crest) * level;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, height * ratio - gl_FragCoord.y) / ratio;
  vec2 at = vec2(px.x - seat.x, (seat.y - px.y) / tilt) / metre;
  vec3 left = ring(at, speakers[0]), right = ring(at, speakers[1]), low = ring(at, speakers[2]);
  vec2 s = strength * (left.xy + right.xy + low.xy);

  // Twill: each thread passes over two and under two.
  vec2 cloth = (px + 2.5 * s) / WEAVE;
  vec2 cell = floor(cloth), thread = fract(cloth) - .5;
  bool over = mod(cell.x + cell.y, 4.) < 2.;
  float round_ = over ? thread.y : thread.x;
  float weave = (over ? .012 : -.012) - .1 * round_ * round_;

  float light = dot(s, normalize(vec2(-.55, .83)));
  vec3 color = vec3(.949, .737, .106) * (1.01 + weave);
  color = mix(color, vec3(.70, .44, .0), clamp(-light, 0., .7));
  color = mix(color, vec3(.48, .23, .0), clamp(strength * low.z * 1.4, 0., .85));
  color = mix(color, vec3(1., .965, .85), clamp(strength * (left.z + right.z) * 1.9, 0., .95));
  gl_FragColor = vec4(color, 1.);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/**
 * Draws waves on `canvas`. Null without WebGL, which leaves the still image behind it.
 * `scene.speakers` holds four numbers for each speaker, `scene.strength` fades all waves.
 * `scene.beforeFrame` gets the seconds since the last frame, `scene.arrived` the number of a
 * speaker whose hit just reached the seat.
 */
export function createWaves(canvas, scene) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const locations = {};
  let program;
  let corners;
  let frame = 0;
  let last = 0;
  let clock = 0;
  const beats = Array(scene.speakers.length / 4).fill(0);

  function prepare() {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['seat', 'height', 'ratio', 'metre', 'tilt', 'time', 'strength', 'speakers']) {
      locations[name] = gl.getUniformLocation(program, name);
    }
    return true;
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    const { clientWidth, clientHeight } = canvas;
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(locations.ratio, ratio);
    gl.uniform1f(locations.height, clientHeight);
    gl.uniform2f(locations.seat, scene.seat[0], scene.seat[1]);
    gl.uniform1f(locations.metre, scene.metre);
    gl.uniform1f(locations.tilt, scene.tilt);
  }

  /** Tells of hits that reached the seat. */
  function listen() {
    beats.forEach((before, i) => {
      const [x, y, wait] = scene.speakers.subarray(i * 4);
      beats[i] = Math.floor((SPEED * (clock - wait) - Math.hypot(x, y) - LEAD) / GAP);
      if (beats[i] > before) scene.arrived(i);
    });
  }

  function draw(now) {
    const seconds = Math.min(now - last, 100) / 1000;
    clock += seconds;
    last = now;
    scene.beforeFrame(seconds);
    listen();
    gl.uniform1f(locations.time, clock);
    gl.uniform1f(locations.strength, scene.strength);
    gl.uniform4fv(locations.speakers, scene.speakers);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function start() {
    if (frame || gl.isContextLost()) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function lost(event) {
    event.preventDefault(); // allows it to come back
    stop();
    canvas.hidden = true;
  }

  function restored() {
    if (!prepare()) return;
    canvas.hidden = false;
    resize();
    start();
  }

  if (!prepare()) return null;
  canvas.hidden = false;
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  return {
    start, stop, resize,
    destroy() {
      stop();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      gl.deleteProgram(program);
      gl.deleteBuffer(corners);
      canvas.hidden = true;
    },
  };
}
