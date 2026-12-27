// Scrolling and scroll-driven animation. Not used by visitors who prefer reduced motion.
const { gsap, ScrollTrigger, Lenis } = window;

/** Wraps each word for animation. Screen readers get the whole sentence. */
function splitWords(heading) {
  const text = heading.textContent;
  const whole = document.createElement('span');
  whole.className = 'reads';
  whole.textContent = text;
  const shown = document.createElement('span');
  shown.ariaHidden = 'true';
  const words = text.split(' ').map(word => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = word;
    return span;
  });
  shown.append(...words.flatMap((word, i) => i ? [' ', word] : [word]));
  heading.replaceChildren(whole, shown);
  return words;
}

function smoothScroll() {
  const lenis = new Lenis({ anchors: true });
  const tick = seconds => lenis.raf(seconds * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

/** The speakers land, then the first sound sets off. The text is readable all along. */
function intro(scene) {
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from(splitWords(document.querySelector('.stage h1')), { yPercent: 35, duration: 1, stagger: .05 })
    .from('.speaker img', { yPercent: -28, autoAlpha: 0, duration: .9, stagger: .12 }, .1)
    .from('.tag', { autoAlpha: 0, duration: .6, stagger: .12 }, .6)
    .fromTo(scene, { strength: 0 }, { strength: 1, duration: 1.8, ease: 'power2.out' }, .5);
}

function headings() {
  for (const heading of document.querySelectorAll('h2[data-words]')) {
    gsap.from(splitWords(heading), {
      opacity: .12, yPercent: 30, duration: .9, stagger: .045, ease: 'expo.out',
      scrollTrigger: { trigger: heading, start: 'top 82%', once: true },
    });
  }
}

/** Traces are drawn, and the late hit is pulled into place, as fast as one scrolls. */
function traces() {
  for (const trace of document.querySelectorAll('[data-draw]')) {
    gsap.fromTo(trace, { clipPath: 'inset(0 100% 0 0)' }, {
      clipPath: 'inset(0 0% 0 0)', ease: 'none',
      scrollTrigger: { trigger: trace, start: 'top 88%', end: 'top 30%', scrub: .5 },
    });
  }
  const late = document.querySelector('[data-align]');
  gsap.fromTo(late, { xPercent: 26 }, {
    xPercent: 0, ease: 'power2.inOut',
    scrollTrigger: { trigger: late.parentElement, start: 'top 75%', end: 'top 30%', scrub: .5 },
  });
}

/** Starts all motion. Returns a function that ends it and leaves everything in its final state. */
export function startMotion(scene) {
  gsap.registerPlugin(ScrollTrigger);
  const stopScrolling = smoothScroll();
  const context = gsap.context(() => {
    intro(scene);
    headings();
    traces();
  });
  const refresh = () => ScrollTrigger.refresh();
  document.fonts.ready.then(refresh);
  addEventListener('load', refresh, { once: true });
  return () => {
    removeEventListener('load', refresh);
    context.revert();
    scene.strength = 1;
    stopScrolling();
  };
}
