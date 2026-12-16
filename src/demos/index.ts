import type { DemoId } from '../data/types.ts';
import { agenttxn } from './agenttxn.ts';
import { canary } from './canary.ts';
import { payments } from './payments.ts';
import { regression } from './regression.ts';

export { fdw } from './fdw.ts';
export const demos: Record<DemoId, (root: HTMLElement) => void> = { payments, canary, agenttxn, regression };
