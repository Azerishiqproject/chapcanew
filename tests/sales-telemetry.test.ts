import { salesActions, numbered, distributedSalesActions } from './helpers/sales';
import { captchaPlan, captchaStage, SALES_CHECKPOINTS, type CaptchaChallenge } from '../src/lib/sales-flow';
import test from 'node:test';
import assert from 'node:assert/strict';
import { applySalesEvents, initialSalesRuntime, salesSummary, validateSalesPlan, type SalesAction } from '../src/lib/sales-telemetry';
import { summarizeSalesSessions } from '../src/lib/sales-analytics';
import { SalesRecorder, type SalesBatch } from '../src/lib/sales-recorder';
import { matchesTargetHome } from '../src/lib/sales-target';
test('Sales events reconstruct selections, back/reset/search actions and every phase duration', () => {
  const events = numbered(salesActions());
  const first = applySalesEvents(initialSalesRuntime(), events.slice(0, 12), 9000, []);
  const final = applySalesEvents(first.state, events.slice(12), 18000, []);
  const summary = salesSummary(final.state);
  assert.equal(summary.status, 'completed'); assert.equal(summary.totalDuration, 18000); assert.equal(summary.step1Duration, 5); assert.equal(summary.step2Duration, 13);
  assert.deepEqual(summary.phaseDurations, { project: 2, payment: 1, method: 2, search: 13 });
  assert.equal(summary.searches, 2); assert.equal(summary.resets, 1); assert.equal(summary.backCount, 1); assert.equal(summary.focusCount, 1);
  assert.equal(summary.selection?.entrance, '307'); assert.equal(summary.selection?.rooms, 4); assert.equal(summary.eventCount, events.length);
  assert.equal(final.events.at(-1)?.stage, 'search');
});
test('Telemetry rejects impossible transitions, malformed order, nonexistent units and premature completion', () => {
  assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered([[1, { type: 'phase', phase: 'search' }]]), 1, []));
  assert.throws(() => applySalesEvents(initialSalesRuntime(), [{ seq: 1, atMs: 0, type: 'focus', field: 'projectId' }], 0, []));
  const actions = salesActions(); actions[8] = [6000, { type: 'select', field: 'entrance', value: '9999' }];
  assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered(actions), 18000, []));
  const early = salesActions().slice(0, 11); early.push([8500, { type: 'finish', reason: 'selected' }]);
  assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered(early), 8500, []));
  assert.throws(() => validateSalesPlan(true, 3, ['number'], [{ type: 'number', step: 1 }]));
});
test('A wrong target search ends the run immediately, cannot continue and contributes a fixed 50-second total-duration penalty', () => {
  const actual = { projectId: '300016', building: '2', entrance: '307', floor: '5', apartment: '3' };
  const target = { ...actual, apartment: '2' };
  const plan: CaptchaChallenge[] = [{ type: 'number', step: 2, stage: 'search' }];
  const actions = numbered(salesActions().slice(0, 12));
  const failed = applySalesEvents(initialSalesRuntime(target), actions, 9000, plan);
  const summary = salesSummary(failed.state);
  assert.equal(summary.status, 'aborted'); assert.equal(summary.endReason, 'wrong-apartment');
  assert.equal(summary.selection, null); assert.equal(summary.searches, 1);
  assert.deepEqual(summary.address, actual); assert.deepEqual(summary.targetHome, target);
  assert.equal(failed.events.at(-1)?.eliminated, true);
  for (const action of [{ type: 'reset' }, { type: 'finish', reason: 'selected' }] as SalesAction[]) {
    assert.throws(() => applySalesEvents(failed.state, [{ ...action, seq: actions.length, atMs: 9001 }], 9001, plan));
  }
  assert.throws(() => applySalesEvents(initialSalesRuntime(actual), actions, 9000, plan), 'A correct search still requires its CAPTCHA');
  const correct = salesSummary(applySalesEvents(initialSalesRuntime(actual), numbered(salesActions()), 18000, []).state);
  assert.equal(correct.status, 'completed'); assert.equal(correct.endReason, 'selected');
  const overview = summarizeSalesSessions([summary, correct]);
  assert.equal(overview.completedPlays, 1); assert.equal(overview.abortedPlays, 1); assert.equal(overview.averageDurationMs, 34000); assert.equal(overview.penalizedDurationSamples, 1);
  for (const field of ['projectId', 'building', 'entrance', 'floor', 'apartment'] as const) assert.equal(matchesTargetHome(actual, { ...actual, [field]: '999' }), false);
  assert.equal(matchesTargetHome(actual, { ...actual, building: '002', apartment: '03' }), true);
  assert.equal(matchesTargetHome(actual, null), true);
});
test('Random screen checkpoints validate, cannot be skipped, and record the correct stage throughout complete flows', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 100; seed++) for (let count = 1; count <= 5; count++) {
    let value = seed * 1234567; const random = () => ((value = value * 16807 % 2147483647) - 1) / 2147483646;
    const plan = captchaPlan(true, count, ['number', 'text'], random);
    validateSalesPlan(true, count, ['number', 'text'], plan);
    const actions = distributedSalesActions(plan), throughMs = actions.at(-1)![0];
    const { state, events } = applySalesEvents(initialSalesRuntime(), numbered(actions), throughMs, plan);
    assert.equal(state.ended, 'selected'); assert.equal(state.correct, count); assert.equal(state.progress, count);
    assert.deepEqual(state.captchaQuestions?.map(q => q.stage), plan.map(captchaStage));
    assert.deepEqual(events.filter(e => e.type === 'captcha-open').map(e => e.stage), plan.map(captchaStage));
    plan.forEach(item => seen.add(captchaStage(item)));
    const skipped = actions.filter(([, action]) => !action.type.startsWith('captcha-'));
    assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered(skipped), throughMs, plan));
  }
  assert.deepEqual([...seen].sort(), [...SALES_CHECKPOINTS].sort());
  const early: CaptchaChallenge[] = [{ type: 'number', step: 1, stage: 'project' }];
  assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered([[0, { type: 'captcha-open', index: 0 }]]), 0, [{ ...early[0], stage: 'payment' }]));
  const invalid: CaptchaChallenge[][] = [
    [{ type: 'number', step: 2, stage: 'project' }],
    [{ type: 'number', step: 1, stage: 'payment' }, { type: 'number', step: 1, stage: 'project' }],
    [{ ...early[0] }, { ...early[0] }],
    [{ ...early[0] }, { type: 'number', step: 2 }],
  ];
  for (const plan of invalid) assert.throws(() => validateSalesPlan(true, plan.length, ['number'], plan));
});
test('CAPTCHA results are counted once and active solve time excludes closed windows and feedback waits', () => {
  const plan = [{ type: 'number', step: 1 }, { type: 'puzzle', step: 1 }, { type: 'date', step: 2 }] as const;
  const actions: [number, SalesAction][] = [...salesActions().slice(0, 5),
    [4000, { type: 'captcha-open', index: 0 }], [4500, { type: 'captcha-result', index: 0, correct: false }], [6000, { type: 'captcha-retry', index: 0 }], [7000, { type: 'captcha-result', index: 0, correct: true }],
    [8000, { type: 'captcha-open', index: 1 }], [8500, { type: 'captcha-close', index: 1 }], [10000, { type: 'captcha-open', index: 1 }], [11000, { type: 'captcha-result', index: 1, correct: true }],
    [12000, { type: 'phase', phase: 'search' }], [13000, { type: 'select', field: 'building', value: '2' }], [14000, { type: 'select', field: 'entrance', value: '307' }], [15000, { type: 'select', field: 'floor', value: '5' }], [16000, { type: 'select', field: 'apartment', value: '3' }],
    [17000, { type: 'captcha-open', index: 2 }], [19000, { type: 'captcha-result', index: 2, correct: true }], [20000, { type: 'search', found: true }], [21000, { type: 'finish', reason: 'selected' }]];
  const result = applySalesEvents(initialSalesRuntime(), numbered(actions), 21000, [...plan]), summary = salesSummary(result.state);
  assert.equal(summary.captchaDuration, 5); assert.equal(summary.correctCaptchas, 3); assert.equal(summary.incorrectCaptchas, 1);
  assert.deepEqual(summary.captchaTypes.number, { correct: 1, incorrect: 1, solveMs: 1500 }); assert.equal(summary.captchaTypes.puzzle?.solveMs, 1500); assert.equal(summary.captchaTypes.date?.solveMs, 2000);
  const wrong = actions.slice(0, 7); wrong.push([4600, { type: 'captcha-result', index: 0, correct: false }]);
  assert.throws(() => applySalesEvents(initialSalesRuntime(), numbered(wrong), 4600, [...plan]));
});
test('All-history averages include legacy completions, include fixed abandonment penalties, exclude open runs and weight type samples', () => {
  const complete = salesSummary(applySalesEvents(initialSalesRuntime(), numbered(salesActions()), 18000, []).state);
  const rows = [complete, { ...complete, totalDuration: 40000, phaseDurations: undefined, status: undefined }, ...Array.from({ length: 25 }, () => ({ status: 'playing', schemaVersion: 2, totalDuration: 1000 })), { status: 'aborted', schemaVersion: 2, totalDuration: 2000 }];
  const stats = summarizeSalesSessions(rows);
  assert.equal(stats.totalPlays, 28); assert.equal(stats.completedPlays, 2); assert.equal(stats.averageDurationMs, 34000); assert.equal(stats.averageDurationSamples, 2); assert.equal(stats.excludedDurationSamples, 1); assert.equal(stats.penalizedDurationSamples, 1); assert.equal(stats.bestDurationMs, 18000); assert.equal(stats.phaseAverages.project, 2000);
  const weighted = summarizeSalesSessions([{ status: 'completed', captchaTypes: { date: { correct: 1, incorrect: 0, solveMs: 1000 } } }, { status: 'completed', captchaTypes: { date: { correct: 3, incorrect: 1, solveMs: 15000 } } }]);
  assert.equal(weighted.captchaTypes.date?.averageSolveMs, 1000);
});
class MemoryStorage implements Storage {
  data = new Map<string, string>(); get length() { return this.data.size; } clear() { this.data.clear(); } key(i: number) { return [...this.data.keys()][i] ?? null; } getItem(k: string) { return this.data.get(k) ?? null; } setItem(k: string, v: string) { this.data.set(k, v); } removeItem(k: string) { this.data.delete(k); }
}
test('Recorder persists events, retries identical batches, seals final state once and restores same-tab interruptions', async () => {
  const storage = new MemoryStorage(), id = 'a'.repeat(64); let now = 0, fail = true; const sent: SalesBatch[] = [];
  const send = async (_path: string, body: SalesBatch) => { sent.push(structuredClone(body)); if (fail) throw new Error('offline'); };
  const recorder = new SalesRecorder(id, 'owner', 'tab-a', storage, send, () => now);
  now = 1000; recorder.record({ type: 'focus', field: 'projectId' });
  await assert.rejects(recorder.flush()); assert.equal(storage.length, 1);
  fail = false; await recorder.flush(); assert.deepEqual(sent[0], sent[1]);
  now = 1500; recorder.record({ type: 'select', field: 'projectId', value: '300016' });
  await SalesRecorder.recover('owner', 'tab-b', storage, send); assert.equal(sent.length, 2, 'another active tab must not be closed');
  await SalesRecorder.recover('owner', 'tab-a', storage, send); assert.equal(sent.at(-1)?.events.at(-1)?.type, 'finish'); assert.equal(sent.at(-1)?.throughMs, 1500); assert.equal(storage.length, 0);
});
test('Recorder partitions more than 50 actions and prevents duplicate finish events', async () => {
  const storage = new MemoryStorage(), batches: SalesBatch[] = []; let now = 0;
  const recorder = new SalesRecorder('b'.repeat(64), 'owner', 'tab', storage, async (_path, body) => { batches.push(structuredClone(body)); }, () => now);
  for (let i = 0; i < 121; i++) { now++; recorder.record({ type: 'focus', field: 'projectId' }); }
  await recorder.finish('navigation'); await recorder.finish('navigation');
  assert.deepEqual(batches.map(b => b.events.length), [50, 50, 22]); assert.deepEqual(batches.map(b => b.batchIndex), [0, 1, 2]);
  assert.equal(batches.flatMap(b => b.events).filter(e => e.type === 'finish').length, 1); assert.equal(storage.length, 0);
});
test('Rejected searches seal the recorder at the search time and recover without appending navigation events', async () => {
  let now = 1000, fail = true; const storage = new MemoryStorage(), batches: SalesBatch[] = [];
  const send = async (_path: string, body: SalesBatch) => { batches.push(structuredClone(body)); if (fail) throw new Error('offline'); };
  const recorder = new SalesRecorder('e'.repeat(64), 'owner', 'tab', storage, send, () => now);
  now = 2000; recorder.rejectSearch(); now = 7000;
  recorder.record({ type: 'reset' });
  await assert.rejects(recorder.finish('navigation'));
  assert.equal(batches[0].throughMs, 1000);
  assert.deepEqual(batches[0].events.map(event => event.type), ['search']);
  fail = false; await SalesRecorder.recover('owner', 'tab', storage, send);
  assert.deepEqual(batches[1], batches[0]); assert.equal(storage.length, 0);
});

test('Idle recorder checkpoints stay local, avoid empty Firestore writes and preserve recovery duration', async () => {
  const storage = new MemoryStorage(), sent: SalesBatch[] = []; let now = 0;
  const send = async (_path: string, batch: SalesBatch) => { sent.push(structuredClone(batch)); };
  const recorder = new SalesRecorder('f'.repeat(64), 'owner', 'idle-tab', storage, send, () => now);
  now = 3000; await recorder.flush(); assert.equal(sent.length, 0);
  now = 4000; recorder.record({ type: 'focus', field: 'projectId' }); await recorder.flush(); assert.equal(sent.length, 1);
  for (now of [7000, 10000, 13000]) await recorder.flush();
  assert.equal(sent.length, 1); assert.equal(JSON.parse(storage.getItem(storage.key(0)!)!).atMs, 13000);
  await SalesRecorder.recover('owner', 'idle-tab', storage, send);
  assert.equal(sent.length, 2); assert.equal(sent[1].batchIndex, 1); assert.equal(sent[1].throughMs, 13000);
  assert.equal(sent[1].events[0].type, 'finish'); assert.equal(storage.length, 0);
});

test('Wrong CAPTCHA resets only its screen on new runs, prevents advancing and permits refilling without losing progress', () => {
  const fullAddress = { projectId: '300016', building: '2', entrance: '307', floor: '5', apartment: '3' };
  for (const phase of SALES_CHECKPOINTS) {
    const plan: CaptchaChallenge[] = [{ type: 'number', step: phase === 'search' ? 2 : 1, stage: phase }];
    const before = { ...initialSalesRuntime(null, true), phase, address: { ...fullAddress }, payment: 'mortgage' as const, method: true };
    const failed = applySalesEvents(before, numbered([[1000, { type: 'captcha-open', index: 0 }], [2000, { type: 'captcha-result', index: 0, correct: false }], [3500, { type: 'captcha-retry', index: 0 }], [3500, { type: 'captcha-close', index: 0 }]]), 3500, plan);
    assert.equal(failed.events[1].selectionsReset, true); assert.equal(failed.state.progress, 0); assert.equal(failed.state.incorrect, 1); assert.equal(failed.state.resets, 1);
    const expectedAddress = phase === 'project' ? { projectId: '', building: '', entrance: '', floor: '', apartment: '' } : phase === 'search' ? { ...fullAddress, building: '', entrance: '', floor: '', apartment: '' } : fullAddress;
    assert.deepEqual(failed.state.address, expectedAddress);
    assert.equal(failed.state.payment, phase === 'payment' ? '' : 'mortgage'); assert.equal(failed.state.method, phase !== 'method');
    const pending: SalesAction = phase === 'search' ? { type: 'search', found: true } : { type: 'phase', phase: SALES_CHECKPOINTS[SALES_CHECKPOINTS.indexOf(phase) + 1] };
    assert.throws(() => applySalesEvents(failed.state, numbered([[4000, pending]], 4), 4000, plan));
    const selections: SalesAction[] = phase === 'project' ? [{ type: 'select', field: 'projectId', value: fullAddress.projectId }] : phase === 'payment' ? [{ type: 'select', field: 'payment', value: 'own' }] : phase === 'method' ? [{ type: 'select', field: 'method', value: 'address' }] : (['building', 'entrance', 'floor', 'apartment'] as const).map(field => ({ type: 'select', field, value: fullAddress[field] }));
    const retryActions: [number, SalesAction][] = [...selections, { type: 'captcha-open', index: 0 } as SalesAction, { type: 'captcha-result', index: 0, correct: true } as SalesAction, pending].map((action, index) => [4000 + index * 1000, action]);
    const final = applySalesEvents(failed.state, numbered(retryActions, 4), retryActions.at(-1)![0], plan);
    assert.equal(final.state.progress, 1); assert.equal(final.state.correct, 1); assert.equal(final.state.incorrect, 1);
    assert.equal(final.state.captchaQuestions?.[0].attempts, 2);
    if (phase === 'search') assert.ok(final.state.result);
    const legacy = applySalesEvents({ ...before, resetOnCaptchaFailure: undefined }, numbered([[1000, { type: 'captcha-open', index: 0 }], [2000, { type: 'captcha-result', index: 0, correct: false }]]), 2000, plan);
    assert.deepEqual(legacy.state.address, fullAddress); assert.equal(legacy.state.payment, 'mortgage'); assert.equal(legacy.state.method, true);
  }
});
