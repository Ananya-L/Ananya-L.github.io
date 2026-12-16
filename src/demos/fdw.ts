import { h } from '../components/dom.ts';

export function fdw(root: HTMLElement) {
  const rows = h('span');
  const ms = h('span');
  const rowBar = h('i');
  const msBar = h('i');
  const sql = h('code');
  const toggle = h('input', { type: 'checkbox', onchange: () => paint() });
  function paint() {
    const on = toggle.checked;
    sql.textContent = on ? 'remote: SELECT … FROM orders WHERE customer_id < 1000' : 'remote: SELECT … FROM orders';
    rows.textContent = `${on ? '10,000' : '100,000'} rows over the wire`;
    ms.textContent = `${on ? '25.2' : '131.7'} ms`;
    rowBar.style.width = on ? '10%' : '100%';
    msBar.style.width = on ? `${(25.2 / 131.7) * 100}%` : '100%';
  }
  root.classList.add('fdw');
  root.append(
    h('label', { class: 'check' }, toggle, 'Push the filter to the remote side'),
    sql,
    h('div', { 'aria-live': 'polite' }, rows, rowBar, ms, msBar),
  );
  paint();
}
