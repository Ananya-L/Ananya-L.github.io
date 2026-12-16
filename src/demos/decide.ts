// TS port of canary-payments-gate/gate/gate.go. No DOM imports: canary.check.ts runs it under node.
export interface Stats {
  requests: number;
  errors: number;
  p95: number; // ms
  dupes: number;
}

export interface Config {
  alpha: number;
  maxLooks: number;
  minRequests: number;
  latencyRatio: number;
}

export type Verdict = 'continue' | 'promote' | 'rollback';

export const gateCfg: Config = { alpha: 0.05, maxLooks: 5, minRequests: 200, latencyRatio: 2.0 };

export function decide(ctrl: Stats, can: Stats, cfg: Config, look: number): [Verdict, string] {
  if (can.dupes > 0) return ['rollback', `${can.dupes} duplicate charge(s) on canary`];
  if (ctrl.requests < cfg.minRequests || can.requests < cfg.minRequests) {
    if (look >= cfg.maxLooks) return ['rollback', 'insufficient samples at last look (fail closed)'];
    return ['continue', ''];
  }
  if (errorZ(ctrl, can) > zCrit(cfg.alpha / cfg.maxLooks)) return ['rollback', 'error rate above control'];
  if (can.p95 > cfg.latencyRatio * ctrl.p95) return ['rollback', 'p95 latency above control'];
  if (look >= cfg.maxLooks) return ['promote', 'passed all looks'];
  return ['continue', ''];
}

/** Pooled two-proportion z statistic, positive when canary errors exceed control. */
function errorZ(ctrl: Stats, can: Stats): number {
  const pool = (ctrl.errors + can.errors) / (ctrl.requests + can.requests);
  const se = Math.sqrt(pool * (1 - pool) * (1 / ctrl.requests + 1 / can.requests));
  return se === 0 ? 0 : (can.errors / can.requests - ctrl.errors / ctrl.requests) / se;
}

// JS has no erfinv, so invert the normal upper tail by bisection.
export function zCrit(a: number): number {
  let lo = -8;
  let hi = 8;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (upperTail(mid) > a) lo = mid;
    else hi = mid;
  }
  return lo;
}

// Numerical Recipes erfc approximation, relative error < 1.2e-7.
function upperTail(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.5 * x);
  const c = [-1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587, -0.82215223, 0.17087277];
  const poly = c.reduceRight((acc, k) => acc * t + k, 0);
  const erfc = t * Math.exp(-x * x + poly);
  return z >= 0 ? erfc / 2 : 1 - erfc / 2;
}
