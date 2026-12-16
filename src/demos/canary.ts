import { h, pause, rng } from '../components/dom.ts';
import { decide, gateCfg, type Stats } from './decide.ts';

const STAGES = [0.05, 0.5];
const WINDOW = 200;
const RETRY_PROB = 0.3;
const BASE_MS = 5;

export function canary(root: HTMLElement) {
  let runId = 0;
  const slider = (label: string, min: number, max: number, step: number, value: number, unit: string) => {
    const out = h('output', {}, `${value}${unit}`);
    const input = h('input', { type: 'range', min, max, step, value, oninput: () => (out.textContent = `${input.value}${unit}`) });
    return { input, el: h('label', { class: 'ctl' }, h('span', {}, label, ' ', out), input) };
  };
  const errors = slider('Canary error rate', 0, 10, 0.5, 5, '%');
  const latency = slider('Canary latency', 1, 4, 0.25, 1, '×');
  const dup = h('input', { type: 'checkbox' });
  const body = h('tbody');
  const verdict = h('p', { class: 'verdict', 'aria-live': 'polite' }, 'Set the faults, then run the rollout.');

  async function run() {
    const id = ++runId;
    const rand = rng(7);
    const count = (n: number, p: number) => {
      let k = 0;
      for (let i = 0; i < n; i++) if (rand() < p) k++;
      return k;
    };
    const p95 = (mult: number) => BASE_MS * mult * (0.95 + rand() * 0.1); // synthetic jitter
    body.replaceChildren();
    verdict.removeAttribute('data-state');
    verdict.textContent = 'Running…';
    for (const [i, weight] of STAGES.entries()) {
      for (let look = 1; look <= gateCfg.maxLooks; look++) {
        const ctrl: Stats = { requests: Math.round((WINDOW / weight) * (1 - weight)), errors: 0, p95: p95(1), dupes: 0 };
        const can: Stats = {
          requests: WINDOW,
          errors: count(WINDOW, Number(errors.input.value) / 100),
          p95: p95(Number(latency.input.value)),
          dupes: dup.checked ? count(Math.round(WINDOW * RETRY_PROB), 0.5) : 0,
        };
        const [v, why] = decide(ctrl, can, gateCfg, look);
        await pause(220);
        if (id !== runId) return;
        body.prepend(
          h('tr', {},
            h('td', {}, `${weight * 100}% · ${look}`),
            h('td', {}, can.errors),
            h('td', {}, `${can.p95.toFixed(1)} / ${ctrl.p95.toFixed(1)}`),
            h('td', {}, can.dupes),
            h('td', {}, v)),
        );
        if (v === 'rollback') {
          verdict.dataset.state = 'bad';
          verdict.textContent = `ROLLBACK to 0% at stage ${i + 1}, window ${look}: ${why}`;
          return;
        }
        if (v === 'promote') break;
      }
    }
    verdict.dataset.state = 'ok';
    verdict.textContent = 'PROMOTE to 100%: passed both stages';
  }

  const cols = ['Stage · window', 'Errors /200', 'p95 canary / control ms', 'Dupes', 'Verdict'];
  root.append(
    h('div', { class: 'controls' }, errors.el, latency.el, h('label', { class: 'check' }, dup, 'Canary double-applies retries')),
    h('button', { type: 'button', class: 'btn', onclick: () => void run() }, 'Run rollout'),
    verdict,
    h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': 'Window log, newest first' },
      h('table', {}, h('thead', {}, h('tr', {}, ...cols.map((t) => h('th', { scope: 'col' }, t)))), body)),
  );
}
