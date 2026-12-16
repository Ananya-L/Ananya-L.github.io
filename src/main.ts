import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/inter-tight';
import '@fontsource-variable/jetbrains-mono';
import './styles/tokens.css';
import './styles/site.css';
import { renderSite } from './components/index.ts';
import { initMotion } from './motion/index.ts';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  renderSite(app);
  const canvas = document.querySelector<HTMLCanvasElement>('#hero-canvas');
  // three.js and motion setup wait until the text has painted
  const hero = () => canvas && void import('./three/hero.ts').then((m) => m.initHero(canvas));
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(hero, { timeout: 2000 }) : setTimeout(hero, 200));
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
  requestAnimationFrame(() => setTimeout(initMotion));
}
