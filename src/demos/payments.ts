import { h, pause } from '../components/dom.ts';

// Mirrors process()/begin()/finish() in idempotent-payments/app.go.
type Row = { key: string; state: 'pending' | 'captured' };

export function payments(root: HTMLElement) {
  let rows: Row[] = [];
  let charges = 0;
  let gen = 0;
  let naive = false;
  const log = h('ol', { class: 'log scroll', tabindex: 0, 'aria-label': 'Request log, newest first' });
  const body = h('tbody');
  const totals = h('p', { class: 'verdict', 'aria-live': 'polite' });
  const retryOut = h('output', {}, '2');
  const retries = h('input', { type: 'range', min: 1, max: 3, value: 2, oninput: () => (retryOut.textContent = retries.value) });

  const guardBtn = h('button', { type: 'button', 'aria-pressed': 'true', onclick: () => setMode(false) }, 'Guarded');
  const naiveBtn = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => setMode(true) }, 'Naive');
  const send = h('button', { type: 'button', class: 'btn', onclick: () => void charge(false) }, 'Send charge');
  const crash = h('button', { type: 'button', class: 'btn ghost', onclick: () => void charge(true) }, 'Crash server mid-request');
  const busy = (b: boolean) => (send.disabled = crash.disabled = b);

  function setMode(next: boolean) {
    naive = next;
    guardBtn.setAttribute('aria-pressed', String(!next));
    naiveBtn.setAttribute('aria-pressed', String(next));
    gen++;
    rows = [];
    charges = 0;
    log.replaceChildren();
    busy(false);
    paint();
  }

  function paint() {
    body.replaceChildren(
      ...rows.slice(-8).map((r) => h('tr', {}, h('td', {}, r.key), h('td', {}, '500'), h('td', {}, r.state))),
    );
    const extra = rows.length - charges;
    totals.dataset.state = extra > 0 ? 'bad' : 'ok';
    totals.textContent = `${charges} charge(s) · ${rows.length} ledger row(s) · ${extra} double-applied`;
  }

  async function charge(crashFirst: boolean) {
    const g = ++gen;
    busy(true);
    const key = `key-${++charges}`;
    const attempts = 1 + Number(retries.value);
    const say = async (text: string) => {
      await pause(380);
      if (g !== gen) return;
      log.prepend(h('li', {}, `${key} ${text}`));
      paint();
    };
    let row: Row = { key, state: 'pending' };
    for (let a = 1; a <= attempts && g === gen; a++) {
      const crashed = crashFirst && a === 1;
      if (naive) {
        row = { key, state: 'pending' };
        rows.push(row);
        await say(`attempt ${a}: insert ledger row, call processor`);
        if (crashed) await say('server exits before commit; row stays pending');
        else {
          row.state = 'captured';
          await say(`attempt ${a}: 201 captured`);
        }
      } else if (a === 1) {
        rows.push(row);
        await say('attempt 1: lease + pending row in one tx, call processor');
        if (crashed) await say('server exits before commit; lease held, row pending');
        else {
          row.state = 'captured';
          await say('attempt 1: 201 captured, response stored');
        }
      } else if (row.state === 'captured') await say(`attempt ${a}: 201 replayed stored response`);
      else if (a < attempts) {
        await say(`attempt ${a}: 409 in flight, lease not expired`);
        await say('lease expires');
      } else {
        row.state = 'captured';
        await say(`attempt ${a}: takes over expired lease, 201 captured, no new row`);
      }
    }
    if (g === gen) busy(false);
  }

  root.append(
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Server mode' }, guardBtn, naiveBtn),
    h('label', { class: 'ctl' }, h('span', {}, 'Retries per charge ', retryOut), retries),
    h('div', { class: 'row' }, send, crash),
    totals,
    h('table', {}, h('thead', {}, h('tr', {}, ...['ledger key', 'amount', 'state'].map((t) => h('th', { scope: 'col' }, t)))), body),
    log,
  );
  paint();
}
