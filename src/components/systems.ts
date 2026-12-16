import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { coreProjects } from '../data/index.ts';
import { demos } from '../demos/index.ts';
import { h } from './dom.ts';

export function systems() {
  const panels = coreProjects.map((p, i) => {
    const sandbox = h('div', { class: 'demo' });
    demos[p.id](sandbox);
    const beats = [['The problem', p.problem], ['What I built', p.built], ['The result', p.result]] as const;
    return h('div', { class: 'panel', role: 'tabpanel', id: `panel-${p.id}`, 'aria-labelledby': `tab-${p.id}`, hidden: i !== 0 },
      h('div', { class: 'story' },
        h('p', { class: 'kind' }, p.kind),
        h('h3', {}, p.title),
        h('p', { class: 'hook' }, p.hook),
        h('dl', {}, ...beats.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
        h('p', { class: 'caveat' }, p.caveat),
        h('p', { class: 'tech' }, p.stack.join(' · ')),
        h('a', { class: 'btn ghost', href: p.repo, target: '_blank', rel: 'noopener' }, 'View on GitHub ↗')),
      h('div', { class: 'window' },
        h('p', { class: 'window-bar' }, 'Simulation of the repo’s logic. Figures marked measured come from real runs.'),
        sandbox));
  });

  const tabs = coreProjects.map((p, i) =>
    h('button', { type: 'button', role: 'tab', id: `tab-${p.id}`, 'aria-controls': `panel-${p.id}`, 'aria-selected': String(i === 0), tabindex: i === 0 ? 0 : -1, onclick: () => select(i) }, p.tab));

  function select(i: number) {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
      panels[j]!.hidden = j !== i;
    });
    ScrollTrigger.refresh(); // panel heights differ, so later triggers move
  }

  function onKey(e: Event) {
    const { key } = e as KeyboardEvent;
    const at = tabs.indexOf(document.activeElement as HTMLButtonElement);
    const n = tabs.length;
    const next = key === 'ArrowRight' ? (at + 1) % n : key === 'ArrowLeft' ? (at + n - 1) % n : key === 'Home' ? 0 : key === 'End' ? n - 1 : -1;
    if (at < 0 || next < 0) return;
    e.preventDefault();
    select(next);
    tabs[next]!.focus();
  }

  return h('section', { id: 'systems', 'aria-labelledby': 'systems-h' },
    h('p', { class: 'label' }, 'Core systems'),
    h('h2', { id: 'systems-h' }, 'Break them ', h('em', {}, 'yourself.')),
    h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Project', onkeydown: onKey }, ...tabs),
    ...panels);
}
