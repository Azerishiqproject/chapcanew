import test from 'node:test';
import assert from 'node:assert/strict';
import { aimRankings, salesRankings, salesCountSummary, type AimRankingRun } from '../src/lib/coach-rankings';
import { normalizeCaptchaRun } from '../src/lib/captcha-analytics';
const filters = { from: '', to: '', minRuns: 3, search: '' };
function aim(email: string, hits: number[], group = 'same'): AimRankingRun[] { return hits.map((n, i) => ({ id: `${email}-${i}`, email, name: email, hits: n, misses: 2, status: 'completed', eligible: true, startMs: Date.UTC(2026, 10, 28, 8), durationMs: 10000, group, groupLabel: group })); }
function sale(email: string, count: number, duration: number, n = 3, type = 'number') { return Array.from({ length: n }, (_, i) => normalizeCaptchaRun(`${email}-${count}-${i}`, 'sales', { email, project: 'Lənkəran', startTime: Date.UTC(2026, 10, 28, 8), status: 'completed', metricsVersion: 2, totalDuration: duration, captchaConfig: { plan: Array.from({ length: count }, () => ({ type, step: 1 })) }, captchaQuestions: Array.from({ length: count }, (_, index) => ({ index, stage: 'method', type, completed: true, attempts: 1, incorrect: 0, activeMs: 1000, conditions: [type === 'number' ? 'standard:6' : 'standard:5'] })) }, email)); }
test('AIM average and peak hits produce separate rankings using every eligible completed run', () => {
  const rows = [...aim('a', [100, 100, 100]), ...aim('b', [60, 60, 160])];
  assert.equal(aimRankings(rows, filters).rows[0].email, 'a');
  const peak = aimRankings(rows, filters, 'auto', 'best'); assert.equal(peak.rows[0].email, 'b');
  assert.equal(peak.rows[0].bestHits, 160); assert.equal(peak.rows[0].excludedAverageRuns, 1); assert.equal(peak.rows[0].averageHits, 60);
  const aborted = { ...rows[0], id: 'abort', status: 'aborted', hits: 999 };
  const ineligible = { ...rows[0], id: 'mismatch', eligible: false, hits: 1000 };
  const result = aimRankings([...rows, aborted, ineligible, ...aim('old-protocol', [2000, 2000, 2000], 'old')], filters);
  assert.equal(result.rows.length, 2); assert.equal(result.rows[0].bestHits, 100); assert.equal(result.rows[0].aborted, 1); assert.equal(result.excluded, 2);
});
test('Ties share rank, low samples get no rank, searching never changes global position and Baku dates are respected', () => {
  const rows = [...aim('a', [100, 100, 100]), ...aim('b', [100, 100, 100]), ...aim('c', [80, 80, 80]), ...aim('one-game', [999])];
  assert.deepEqual(aimRankings(rows, filters).rows.map(r => r.rank), [1, 1, 3, null]);
  assert.equal(aimRankings(rows, { ...filters, search: 'c' }).rows[0].rank, 3);
  assert.equal(aimRankings(rows, { ...filters, from: '2026-11-29' }).rows.length, 0);
});
test('Sales ranks 2/3/4 tasks separately with same type, conditions and project, and exposes active time and abandonment', () => {
  const all = [...sale('a', 2, 20000), ...sale('b', 2, 30000), ...sale('a', 3, 50000), ...sale('b', 3, 40000), ...sale('a', 4, 60000), ...sale('b', 4, 70000), ...sale('different-task', 2, 1000, 3, 'text')];
  const aborted = { ...all[0], id: 'abort', status: 'aborted' as const, durationMs: 500, questions: [] };
  const result = salesRankings([...all, aborted], filters, 2);
  assert.equal(result.rows[0].email, 'a'); assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].meanMs, 27500); assert.equal(result.rows[0].meanRuns, 4); assert.equal(result.rows[0].captchaMs, 1000); assert.equal(result.rows[0].completionRate, 75);
  assert.equal(salesRankings(all, filters, 3).rows[0].email, 'b'); assert.equal(salesRankings(all, filters, 4).rows[0].email, 'a');
  const unknown = sale('unknown', 2, 1); unknown.forEach(r => r.questions[0].conditions = ['unknown']);
  assert.equal(salesRankings(unknown, filters, 2).rows.length, 0);
  const otherProject = sale('elsewhere', 2, 10).map(r => ({ ...r, project: 'Başqa layihə' }));
  assert.equal(salesRankings([...all, ...otherProject], filters, 2).rows.some(r => r.email === 'elsewhere'), false);
});
test('Overview preserves random four-CAPTCHA runs, retry conditions and partial-only players without inventing a ranking', () => {
  const rows = [...sale('a', 4, 20000, 6), ...sale('b', 4, 40000, 5)];
  rows.forEach((r, i) => { r.scenario += `-random-${i}`; });
  rows[0].questions[0].conditions = ['full:8', 'year:4'];
  rows[0].questions[0].incorrect = 1; rows[0].questions[0].attempts = 2;
  const partial = { ...rows[0], id: 'partial', email: 'partial-only', name: 'partial-only', status: 'aborted' as const, questions: [], durationMs: 500 };
  const old = { ...rows[0], id: 'old', email: 'legacy-only', name: 'legacy-only', protocol: 'legacy' as const, questions: [] };
  const data = [...rows, partial, old];
  const overview = salesRankings(data, filters, 4, 'all');
  assert.equal(overview.rows.length, 4); assert.equal(overview.totals.runs, 13); assert.equal(overview.totals.completed, 12); assert.equal(overview.totals.measured, 11); assert.equal(overview.totals.aborted, 1);
  assert.equal(overview.rows.find(r => r.email === 'a')?.runs, 6); assert.equal(overview.rows.find(r => r.email === 'a')?.incorrect, 1);
  assert.equal(overview.rows.find(r => r.email === 'partial-only')?.meanMs, 50000); assert.equal(overview.rows.find(r => r.email === 'legacy-only')?.unmeasured, 1);
  assert.ok(overview.rows.every(r => r.rank === null));
  const strict = salesRankings(data, filters, 4, 'auto');
  assert.equal(strict.selectedRuns, 1); assert.equal(strict.rows.length, 1); assert.equal(strict.rows[0].rank, null);
  assert.equal(strict.totals.runs, 13, 'the total activity count is not narrowed to one exact scenario');
  assert.deepEqual(salesCountSummary([...data, ...sale('a', 2, 1000, 1)], filters).map(c => [c.count, c.runs]), [[2, 1], [4, 13]]);
});

test('Waiting modes and unknown older runs stay distinct and high averages never delete activity or records', () => {
  const withWait = [...sale('a', 2, 10000), ...sale('a', 2, 100000, 1)].map((run, i) => ({ ...run, id: `wait-${i}`, stepWaitSeconds: 5 as const }));
  const noWait = sale('b', 2, 5000).map(run => ({ ...run, stepWaitSeconds: 0 as const }));
  const old = sale('old', 2, 9000, 1);
  const all = [...withWait, ...noWait, ...old];
  const waited = salesRankings(all, { ...filters, stepWait: '5' }, 2, 'all');
  assert.equal(waited.totals.runs, 4); assert.equal(waited.rows[0].meanMs, 10000); assert.equal(waited.rows[0].meanRuns, 3); assert.equal(waited.rows[0].excludedMeanRuns, 1); assert.equal(waited.rows[0].runs, 4); assert.equal(waited.rows[0].completed, 4);
  assert.equal(salesRankings(all, { ...filters, stepWait: '0' }, 2, 'all').rows[0].email, 'b');
  assert.equal(salesRankings(all, { ...filters, stepWait: 'unknown' }, 2, 'all').rows[0].email, 'old');
  assert.equal(salesCountSummary(all, { ...filters, stepWait: '0' })[0].runs, 3);
  assert.equal(all.length, 8); assert.equal(withWait[3].durationMs, 100000);
});

test('Sales abandonment penalties survive the outlier rule and obey date, wait and workload filters', () => {
  const completed = sale('a', 2, 10000, 3).map(run => ({ ...run, stepWaitSeconds: 5 as const }));
  const high = { ...completed[0], id: 'high', durationMs: 100000 };
  const partial = { ...completed[0], id: 'partial', status: 'aborted' as const, durationMs: 1000, questions: [] };
  const unrelated = [{ ...partial, id: 'old', startMs: Date.UTC(2026, 10, 27, 8) }, { ...partial, id: 'no-wait', stepWaitSeconds: 0 as const }, { ...partial, id: 'other-count', plannedCount: 3, plan: ['number', 'number', 'number'] as typeof partial.plan }, { ...partial, id: 'open', status: 'playing' as const }];
  const data = [...completed, high, partial, ...unrelated];
  for (const group of ['all', 'auto']) {
    const result = salesRankings(data, { ...filters, from: '2026-11-28', to: '2026-11-28', stepWait: '5' }, 2, group);
    assert.equal(result.rows[0].meanMs, 20000);
    assert.equal(result.rows[0].meanRuns, 4); assert.equal(result.rows[0].excludedMeanRuns, 1);
    assert.equal(result.rows[0].bestMs, 10000); assert.equal(result.rows[0].captchaMs, 1000);
    assert.equal(result.rows[0].aborted, 1); assert.equal(result.rows[0].open, 1);
  }
});
