import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { initBalls } from './balls.ts';

gsap.registerPlugin(ScrollTrigger);

/** DOM renders the final state; everything here only adds starting states, so reduced motion needs nothing. */
export function initMotion(): void {
  initBalls();
  const mm = gsap.matchMedia();
  mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', desktop);
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    hero();
    reveals();
    const restoreDial = journey();
    return () => {
      restoreDial();
    };
  });
  refreshOnResize();
}

function desktop(): () => void {
  const lenis = new Lenis({ anchors: true, allowNestedScroll: true });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  const unstage = pillars(lenis);
  return () => {
    gsap.ticker.remove(raf);
    lenis.destroy();
    unstage();
  };
}

/** Pinned full screen: three claims, each bursting open over the last, then all three settle into one row. */
function pillars(lenis: Lenis): () => void {
  const section = document.querySelector<HTMLElement>('#why');
  const slides = gsap.utils.toArray<HTMLElement>('#why .pillar');
  const bodies = slides.map((slide) => slide.querySelector('.pillar-body'));
  if (!section) return () => {};
  section.classList.add('stage');
  // Rolls run on a clock, never on scroll position: stopping mid-scroll must not leave a wrong figure on screen.
  const rolls = slides.map((slide) => {
    const strips = slide.querySelectorAll('.strip');
    return strips.length ? gsap.fromTo(strips, { yPercent: -90 }, { yPercent: 0, duration: 1.4, ease: 'power3.out', stagger: 0.08, paused: true, immediateRender: false }) : null;
  });
  gsap.from(bodies[0]!, { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: section, start: 'top 75%', once: true } });

  // A hard flick from the hero would fly past the first claim: park it there once. In-page links pass through.
  let linkUntil = 0;
  const onLink = (e: Event) => { if ((e.target as Element).closest('a[href^="#"]')) linkUntil = performance.now() + 2500; };
  document.addEventListener('click', onLink, true);

  // refreshPriority: the pin adds height, so it must be measured before the triggers further down
  const show = gsap.timeline({ scrollTrigger: {
    trigger: section, start: 'top top', end: '+=300%', pin: true, scrub: 0.5, refreshPriority: 1, invalidateOnRefresh: true,
    onEnter: (self) => {
      if (lenis.isScrolling === 'smooth' && performance.now() > linkUntil) lenis.scrollTo(self.start + 1, { duration: 0.5, lock: true, force: true });
    },
  } });
  [1, 2].forEach((i) => {
    const at = i; // one full unit of dwell before each burst
    show.fromTo(slides[i]!, { clipPath: 'circle(0% at 50% 45%)' }, { clipPath: 'circle(100% at 50% 45%)', duration: 0.6, ease: 'power2.inOut' }, at)
      .to(bodies[i - 1]!, { scale: 0.7, opacity: 0, duration: 0.45 }, at)
      .from(bodies[i]!, { scale: 1.35, duration: 0.7, ease: 'power3.out' }, at)
      .call(() => { rolls[i]?.restart(); }, [], at + 0.05);
  });
  // final beat: each full-screen slide closes down to its own column
  slides.forEach((slide, i) => {
    show.fromTo(slide, { clipPath: 'inset(0% 0% 0% 0% round 0px)' },
      { clipPath: 'inset(20% 34.5% 16% 34.5% round 12px)', duration: 0.45, ease: 'power2.inOut', immediateRender: false }, 3)
      .fromTo(bodies[i]!, { scale: i < 2 ? 0.7 : 1, opacity: i < 2 ? 0 : 1 }, { scale: 0.8, opacity: 1, duration: 0.45, ease: 'power2.inOut', immediateRender: false }, 3)
      .fromTo(slide, { x: 0 }, { x: () => (i - 1) * section.offsetWidth * 0.322, duration: 0.45, ease: 'power3.inOut', immediateRender: false }, 3.45);
  });
  show.to({}, { duration: 0.3 }, 3.9); // hold the row before About
  return () => {
    document.removeEventListener('click', onLink, true);
    section.classList.remove('stage');
  };
}

function hero(): void {
  // phones: no entrance, so the largest text paints at once
  if (innerWidth < 768) return;
  gsap.from('.hero-line', { yPercent: 110, duration: 0.9, stagger: 0.09, ease: 'power4.out' });
  // opacity, not autoAlpha: the links stay focusable while they fade in
  gsap.from('.hero-fade', { opacity: 0, y: 12, duration: 0.6, delay: 0.35, stagger: 0.08, ease: 'power3.out' });
}

function reveals(): void {
  gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: 24,
      duration: 0.6,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });
}

function journey(): () => void {
  const items = gsap.utils.toArray<HTMLElement>('#journey .milestone');
  const hand = document.querySelector('#dial-hand');
  const arc = document.querySelector<SVGCircleElement>('#dial-arc');
  const label = document.querySelector('#dial-year');
  if (!items.length || !hand || !arc || !label) return () => {};
  const finalYear = label.textContent;
  arc.setAttribute('transform', 'rotate(-90 200 200)'); // a circle's dash starts at 3 o'clock

  const show = (index: number) => {
    const item = items[Math.max(0, index)]!;
    const year = Number(item.dataset.year);
    const angle = ((year - 2023) / 4) * 300;
    items.forEach((el) => el.classList.toggle('is-active', el === item));
    label.textContent = String(year);
    gsap.to(hand, { rotation: angle, svgOrigin: '200 200', duration: 0.6, ease: 'power3.inOut', overwrite: true });
    gsap.to(arc, { strokeDasharray: `${(angle / 360) * 100} 100`, duration: 0.6, ease: 'power3.inOut', overwrite: true });
  };
  show(0);
  items.forEach((item, i) => {
    ScrollTrigger.create({
      trigger: item,
      start: 'top 60%',
      onEnter: () => show(i),
      onLeaveBack: () => show(i - 1),
    });
  });
  return () => {
    label.textContent = finalYear;
    items.forEach((el) => el.classList.remove('is-active'));
  };
}

/** Project tabs and fonts change page height; stale trigger offsets would fire at the wrong scroll. */
function refreshOnResize(): void {
  const main = document.querySelector<HTMLElement>('#main');
  if (!main) return;
  let height = main.offsetHeight;
  let timer = 0;
  new ResizeObserver(() => {
    if (main.offsetHeight === height) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
      height = main.offsetHeight;
    }, 200);
  }).observe(main);
}
