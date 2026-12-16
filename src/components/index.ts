import { experience, facts, milestones, moreProjects, pillars, profile, skillGroups } from '../data/index.ts';
import { fdw } from '../demos/index.ts';
import type { Category, MoreProject } from '../data/types.ts';
import { h, s } from './dom.ts';
import { systems } from './systems.ts';

const NAV = [['About', '#about'], ['Work', '#experience'], ['Systems', '#systems'], ['Stack', '#stack'], ['Journey', '#journey'], ['Contact', '#contact']] as const;

const label = (text: string) => h('p', { class: 'label' }, text);
const ext = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

function header() {
  return h('header', { class: 'top' },
    h('a', { class: 'wordmark', href: '#hero' }, 'ananya', h('i', {}, '.')),
    h('nav', { 'aria-label': 'Sections' }, ...NAV.map(([t, href]) => h('a', { href }, t))));
}

function hero() {
  return h('section', { id: 'hero', 'aria-labelledby': 'hero-h' },
    h('canvas', { id: 'hero-canvas', 'aria-hidden': 'true' }),
    h('div', { class: 'hero-copy' },
      h('p', { class: 'label hero-fade' }, profile.name),
      h('h1', { id: 'hero-h' },
        h('span', { class: 'mask' }, h('span', { class: 'hero-line' }, 'Backend & AI systems')), ' ',
        h('span', { class: 'mask' }, h('span', { class: 'hero-line' }, h('em', {}, 'that fail safely.')))),
      h('p', { class: 'sub hero-fade' }, 'B.Tech CSE, IIT Bombay ’27 · two Google internships · Judges’ Choice Award.'),
      h('a', { class: 'btn hero-fade', href: '#systems' }, 'See the systems')));
}

/** A figure whose digits sit on reels. The first item of each reel is the real digit, so static is correct. */
function figure(prefix: string, big: string) {
  const chars = [...big].map((c) => /\d/.test(c)
    ? h('span', { class: 'reel' }, h('span', { class: 'strip' }, ...Array.from({ length: 10 }, (_, k) => h('span', {}, String((Number(c) + k) % 10)))))
    : h('span', {}, c));
  return h('p', { class: 'figure' },
    h('span', { class: 'sr-only' }, `${prefix} ${big}`),
    h('span', { 'aria-hidden': 'true' }, prefix ? h('small', {}, prefix) : null, h('span', { class: 'digits' }, ...chars)));
}

function why() {
  return h('section', { id: 'why', 'aria-labelledby': 'why-h' },
    h('h2', { id: 'why-h' }, 'Why me'),
    h('ul', { class: 'pillars' }, ...pillars.map((p, i) =>
      h('li', { class: 'pillar', 'data-step': `${i + 1} / ${pillars.length}` },
        h('div', { class: 'pillar-body' },
          p.big ? figure(p.prefix ?? '', p.big) : null,
          h('h3', {}, p.title),
          h('p', {}, p.detail))))));
}

function about() {
  return h('section', { id: 'about', 'aria-labelledby': 'about-h' },
    label('About'),
    h('h2', { id: 'about-h', class: 'reveal' }, 'I break my own systems ', h('em', {}, 'to see what survives.')),
    h('dl', { class: 'facts' }, ...facts.map(([k, v]) => h('div', { class: 'reveal' }, h('dt', {}, k), h('dd', {}, v)))));
}

function work() {
  return h('section', { id: 'experience', 'aria-labelledby': 'exp-h' },
    label('Experience'),
    h('h2', { id: 'exp-h' }, 'Two summers ', h('em', {}, 'at Google.')),
    ...experience.map((x) =>
      h('article', { class: 'job reveal' },
        h('div', {}, h('p', { class: 'kind' }, x.period), h('h3', {}, x.role), h('p', {}, x.org), h('p', { class: 'hook' }, x.project)),
        h('div', {},
          h('ul', {}, ...x.bullets.map((b) => h('li', {}, b))),
          x.award && h('div', { class: 'award' },
            h('p', { class: 'kind' }, x.award.note),
            h('h4', {}, x.award.title),
            h('ul', {}, ...x.award.bullets.map((b) => h('li', {}, b))),
            h('p', { class: 'caveat' }, x.award.caveat))))));
}

const FILTERS: [Category | 'all', string][] = [['all', 'All'], ['systems', 'Systems & DB'], ['ml', 'ML & AI'], ['course', 'Coursework']];

/** One project card. Collapsed it is a summary; open it shows problem, build and result. */
function card(p: MoreProject, onToggle: (open: boolean) => void) {
  const viz = p.id === 'fdw' ? h('div') : null;
  if (viz) fdw(viz);
  const beat = (name: string, text?: string) => text ? [h('dt', {}, name), h('dd', {}, text)] : [];
  const toggle = h('button', { type: 'button', class: 'toggle', 'aria-expanded': 'false', 'aria-controls': `more-${p.id}`, 'aria-label': `Details: ${p.title}` }, 'Details');
  const el = h('article', { class: 'card' },
    h('p', { class: 'kind' }, p.kind), h('h3', {}, p.title), h('p', {}, p.line),
    h('p', { class: 'tech' }, p.stack.join(' · ')),
    h('div', { class: 'card-actions' }, toggle, p.repo ? ext(p.repo, 'Code ↗') : null),
    h('div', { class: 'card-more', id: `more-${p.id}` },
      h('div', {}, h('dl', {}, ...beat('Problem', p.problem), ...beat('Built', p.built), ...beat('Result', p.result)), viz)));
  const set = (open: boolean) => {
    el.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  // the whole card is a pointer target; links, the toggle and the open panel keep their own clicks
  el.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (target.closest('a, .card-more') || String(getSelection())) return;
    onToggle(!el.classList.contains('is-open'));
  });
  return { el, tags: p.tags, set };
}

function more() {
  const cards = moreProjects.map((p, i) => card(p, (open) => cards.forEach((c, j) => c.set(open && i === j))));
  const count = h('p', { class: 'sr-only', role: 'status' });
  const FEATURED = 6; // the data lists the strongest first
  let filter: Category | 'all' = 'all';
  let expanded = false;
  const showAll = h('button', { type: 'button', class: 'btn ghost show-all', 'aria-expanded': 'false', onclick: () => { expanded = !expanded; apply(); } });
  const buttons = FILTERS.map(([key, text]) =>
    h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { filter = key; apply(); } }, text));
  // a chosen filter shows every match; the six-card limit applies to "All" only
  function apply() {
    let shown = 0;
    cards.forEach((c, i) => {
      c.el.hidden = filter === 'all' ? !expanded && i >= FEATURED : !c.tags.includes(filter);
      if (c.el.hidden) c.set(false);
      else shown++;
    });
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i]![0] === filter)));
    showAll.hidden = filter !== 'all';
    showAll.textContent = expanded ? 'Show fewer' : `Show all ${cards.length}`;
    showAll.setAttribute('aria-expanded', String(expanded));
    count.textContent = `${shown} projects shown`;
  }
  apply();
  return h('section', { id: 'more', 'aria-labelledby': 'more-h' },
    label('More work'),
    h('h2', { id: 'more-h' }, 'Course and ', h('em', {}, 'side builds.')),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter projects' }, ...buttons),
    count,
    h('div', { class: 'grid' }, ...cards.map((c) => c.el)),
    showAll);
}

function stack() {
  return h('section', { id: 'stack', 'aria-labelledby': 'stack-h' },
    label('Stack'),
    h('h2', { id: 'stack-h' }, 'What I build with'),
    h('dl', { class: 'skills' }, ...skillGroups.map((g, i) => h('div', { class: `cat-${i + 1}` }, h('dt', {}, g.label), h('dd', {}, g.skills.join(', '))))),
    h('canvas', { id: 'skill-balls', 'aria-hidden': 'true' }));
}

function dial() {
  const years = [0, 1, 2, 3, 4].map((i) => {
    const a = ((i * 75 - 90) * Math.PI) / 180;
    return s('text', { x: 200 + 190 * Math.cos(a), y: 200 + 190 * Math.sin(a), class: 'dial-tick' }, 2023 + i);
  });
  // Default state is the final one: hand and arc at 2027 (300 of 360 degrees).
  return s('svg', { class: 'dial', viewBox: '-12 -12 424 424', 'aria-hidden': 'true' },
    s('circle', { class: 'dial-ring', cx: 200, cy: 200, r: 160 }),
    s('circle', { id: 'dial-arc', cx: 200, cy: 200, r: 160, pathLength: 100, 'stroke-dasharray': 100, 'stroke-dashoffset': 16.67, transform: 'rotate(-90 200 200)' }),
    s('g', { id: 'dial-hand', transform: 'rotate(300 200 200)' }, s('line', { x1: 200, y1: 200, x2: 200, y2: 56 }), s('circle', { cx: 200, cy: 200, r: 7 })),
    ...years,
    s('text', { id: 'dial-year', x: 200, y: 262 }, '2027'));
}

function journey() {
  return h('section', { id: 'journey', 'aria-labelledby': 'journey-h' },
    label('Journey'),
    h('h2', { id: 'journey-h' }, 'Education and ', h('em', {}, 'experience.')),
    h('div', { class: 'journey-body' }, dial(),
      h('ol', { class: 'milestones' }, ...milestones.map((m) =>
        h('li', { class: 'milestone', 'data-year': m.year },
          h('p', { class: 'kind' }, m.period), h('h3', {}, m.title), h('p', {}, m.place), h('p', {}, m.line))))));
}

function contact() {
  const toast = h('p', { class: 'toast', role: 'status' });
  const clock = h('span');
  const fmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
  const tick = () => (clock.textContent = `${fmt.format(new Date())} IST`);
  tick();
  setInterval(tick, 15_000);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      toast.textContent = 'Email copied.';
    } catch {
      toast.textContent = 'Copy blocked. Opening your mail app.';
      location.href = `mailto:${profile.email}`;
    }
    setTimeout(() => (toast.textContent = ''), 2500);
  };
  return h('section', { id: 'contact', 'aria-labelledby': 'contact-h' },
    label('Contact'),
    h('h2', { id: 'contact-h' }, 'Have a system that has to stay correct? ', h('em', {}, 'Let’s talk.')),
    h('button', { type: 'button', class: 'btn pill', onclick: () => void copy(), 'aria-label': `Copy email ${profile.email}` }, profile.email),
    toast,
    h('p', { class: 'links' }, ext(profile.github, 'GitHub ↗'), ext(profile.linkedin, 'LinkedIn ↗')),
    h('footer', {}, h('span', {}, `© ${new Date().getFullYear()} ${profile.name}`), clock, h('a', { href: '#hero' }, 'Back to top ↑')));
}

export function renderSite(root: HTMLElement) {
  root.append(header(), h('main', { id: 'main' }, hero(), why(), about(), work(), systems(), more(), stack(), journey(), contact()));
}
