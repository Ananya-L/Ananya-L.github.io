// Self-check, mirrors gate_test.go. Run: node src/demos/canary.check.ts
import { decide, gateCfg, zCrit, type Stats, type Verdict } from './decide.ts';

const st = (requests: number, errors = 0, p95 = 0, dupes = 0): Stats => ({ requests, errors, p95, dupes });
const healthy = st(200, 1, 10);
const cases: [string, Stats, Stats, number, Verdict][] = [
  ['any duplicate rolls back', healthy, st(200, 0, 10, 1), 1, 'rollback'],
  ['healthy continues early', healthy, healthy, 1, 'continue'],
  ['healthy promotes at last look', healthy, healthy, 5, 'promote'],
  ['5% errors vs 0% rolls back', st(3800), st(200, 10), 1, 'rollback'],
  ['p95 3x rolls back', healthy, st(200, 0, 30), 1, 'rollback'],
  ['low samples continue', st(50), st(50), 1, 'continue'],
  ['low samples fail closed at last look', st(50), st(50), 5, 'rollback'],
];
for (const [name, ctrl, can, look, want] of cases) {
  const [got, why] = decide(ctrl, can, gateCfg, look);
  if (got !== want) throw new Error(`${name}: got ${got} (${why}), want ${want}`);
}
if (Math.abs(zCrit(0.01) - 2.326) > 0.01) throw new Error(`zCrit(0.01)=${zCrit(0.01)}`);
console.log(`canary.check: ${cases.length + 1} cases ok`);
