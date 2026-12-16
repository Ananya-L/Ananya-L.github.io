import { h, pause } from '../components/dom.ts';

// Contract names from agenttxn/README.md; row counts in these cases are illustrative inputs.
type Step = [string, ('ok' | 'bad')?];
const CASES: { label: string; steps: Step[] }[] = [
  {
    label: 'UPDATE 40 rows, declared scope of 40',
    steps: [['COMMIT becomes PREPARE TRANSACTION'], ['decoder writes the change set: 40 rows'], ['row budget, table %, scope: pass', 'ok'], ['COMMIT PREPARED', 'ok']],
  },
  {
    label: 'Bad predicate: 900 rows, declared scope of 40',
    steps: [['COMMIT becomes PREPARE TRANSACTION'], ['decoder writes the change set: 900 rows'], ['declared scope: expected 40 rows, got 900', 'bad'], ['ROLLBACK PREPARED, COMMIT returns an error', 'bad']],
  },
  {
    label: 'DELETE that cascades into an undeclared table',
    steps: [['COMMIT becomes PREPARE TRANSACTION'], ['decoder sees rows from the cascaded table'], ['declared scope: undeclared table changed', 'bad'], ['ROLLBACK PREPARED', 'bad']],
  },
  {
    label: 'Injected "COMMIT; DELETE …"',
    steps: [['the injected COMMIT ends the agent’s transaction'], ['DELETE now runs in autocommit'], ['pre-commit hook: agent write outside the gate, aborted', 'bad']],
  },
];
const KILL: Step[] = [['COMMIT becomes PREPARE TRANSACTION'], ['kill -9 on the agent backend', 'bad'], ['reaper finds a prepared txn with no owner'], ['ROLLBACK PREPARED: 0 prepared left, 0 half-applied', 'ok']];

const REPS = [
  { restored: 792, skipped: 108, lost: 25572 },
  { restored: 816, skipped: 84, lost: 20062 },
  { restored: 779, skipped: 121, lost: 27613 },
];

export function agenttxn(root: HTMLElement) {
  let gen = 0;
  const log = h('ol', { class: 'log', 'aria-live': 'polite' });
  async function play(steps: Step[]) {
    const g = ++gen;
    log.replaceChildren();
    for (const [text, state] of steps) {
      await pause(450);
      if (g !== gen) return;
      log.append(h('li', { 'data-state': state }, text));
    }
  }
  const select = h('select', {}, ...CASES.map((c, i) => h('option', { value: i }, c.label)));
  const cols = ['Run', 'Undo: rows fixed', 'Kept (human edits)', 'Human txns lost: undo', 'PITR'];

  root.append(
    h('label', { class: 'ctl' }, h('span', {}, 'Agent statement'), select),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', onclick: () => void play(CASES[Number(select.value)]!.steps) }, 'Run COMMIT'),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => void play(KILL) }, 'kill -9 after PREPARE')),
    log,
    h('table', { class: 'bars' },
      h('caption', {}, 'Measured: undo one agent transaction vs point-in-time recovery, 900 bad rows'),
      h('thead', {}, h('tr', {}, ...cols.map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, ...REPS.map((r, i) =>
        h('tr', {},
          h('th', { scope: 'row' }, i + 1),
          h('td', {}, r.restored),
          h('td', {}, r.skipped),
          h('td', {}, 0),
          h('td', {}, r.lost.toLocaleString('en-US'), h('i', { style: `width:${(r.lost / 27613) * 100}%` })))))),
  );
}
