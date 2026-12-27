import { startMotion } from './motion.js';
import { createStage } from './stage.js';

const root = document.querySelector('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let stop = () => {};

function start() {
  stop();
  const stage = createStage(root, { still: reduced.matches });
  const stopMotion = reduced.matches ? () => {} : startMotion(stage.scene);
  stop = () => { stopMotion(); stage.destroy(); };
}

document.documentElement.classList.add('js');
start();
reduced.addEventListener('change', start);
