import type { SalesAction, SalesEvent } from '../../src/lib/sales-telemetry';
import { captchaStage, type CaptchaChallenge, type SalesCheckpoint } from '../../src/lib/sales-flow';
export function salesActions(): [number, SalesAction][] { return [
  [1000, { type: 'select', field: 'projectId', value: '300016' }], [2000, { type: 'phase', phase: 'payment' }], [2500, { type: 'select', field: 'payment', value: 'mortgage' }],
  [3000, { type: 'phase', phase: 'method' }], [3500, { type: 'select', field: 'method', value: 'address' }], [4000, { type: 'phase', phase: 'search' }],
  [4500, { type: 'focus', field: 'building' }], [5000, { type: 'select', field: 'building', value: '2' }], [6000, { type: 'select', field: 'entrance', value: '307' }],
  [7000, { type: 'select', field: 'floor', value: '5' }], [8000, { type: 'select', field: 'apartment', value: '3' }], [9000, { type: 'search', found: true }],
  [10000, { type: 'phase', phase: 'method' }], [11000, { type: 'phase', phase: 'search' }], [12000, { type: 'reset' }],
  [13000, { type: 'select', field: 'building', value: '2' }], [14000, { type: 'select', field: 'entrance', value: '307' }], [15000, { type: 'select', field: 'floor', value: '5' }],
  [16000, { type: 'select', field: 'apartment', value: '3' }], [17000, { type: 'search', found: true }], [18000, { type: 'finish', reason: 'selected' }],
]; }
export function numbered(actions: [number, SalesAction][], from = 0): SalesEvent[] { return actions.map(([atMs, action], i) => ({ ...action, atMs, seq: i + from })); }
/** Complete a real address flow, solving each checkpoint before leaving its screen. */
export function distributedSalesActions(plan: CaptchaChallenge[]): [number, SalesAction][] {
  const result: [number, SalesAction][] = [];
  let time = 0, progress = 0, stage: SalesCheckpoint = 'project';
  const push = (action: SalesAction) => { time += 1000; result.push([time, action]); };
  const base: SalesAction[] = [...salesActions().slice(0, 12).map(([, action]) => action), { type: 'finish', reason: 'selected' }];
  for (const action of base) {
    if (action.type === 'phase' || action.type === 'search') {
      while (plan[progress] && captchaStage(plan[progress]) === stage) {
        push({ type: 'captcha-open', index: progress });
        push({ type: 'captcha-condition', index: progress, condition: { variant: 'unknown' } });
        push({ type: 'captcha-result', index: progress, correct: true }); progress++;
      }
    }
    push(action);
    if (action.type === 'phase') stage = action.phase;
  }
  return result;
}
