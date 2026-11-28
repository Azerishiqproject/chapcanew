import test from 'node:test';
import assert from 'node:assert/strict';
import { aimRankings, salesRankings, type AimRankingRun } from '../src/lib/coach-rankings';
import { normalizeCaptchaRun } from '../src/lib/captcha-analytics';
const filters = { from: '', to: '', minRuns: 3, search: '' };
function aim(email: string, hits: number[], group = 'same'): AimRankingRun[] { return hits.map((n, i) => ({ id: `${email}-${i}`, email, name: email, hits: n, misses: 2, status: 'completed', eligible: true, startMs: Date.UTC(2026, 10, 28, 8), durationMs: 10000, group, groupLabel: group })); }
function sale(email: string, count: number, duration: number, n = 3, type = 'number') { return Array.from({ length: n }, (_, i) => normalizeCaptchaRun(`${email}-${count}-${i}`, 'sales', { email, project: 'Lənkəran', startTime: Date.UTC(2026, 10, 28, 8), status: 'completed', metricsVersion: 2, totalDuration: duration, captchaConfig: { plan: Array.from({ length: count }, () => ({ type, step: 1 })) }, captchaQuestions: Array.from({ length: count }, (_, index) => ({ index, stage: 'method', type, completed: true, attempts: 1, incorrect: 0, activeMs: 1000, conditions: [type === 'number' ? 'standard:6' : 'standard:5'] })) }, email)); }
test('AIM average and peak hits produce separate rankings using every eligible completed run', () => {
  const rows = [...aim('a', [100, 100, 100]), ...aim('b', [60, 60, 160])];
  assert.equal(aimRankings(rows, filters).rows[0].email, 'a');
  const peak = aimRankings(rows, filters, 'auto', 'best'); assert.equal(peak.rows[0].email, 'b');
  assert.equal(peak.rows[0].bestHits, 160); assert.equal(peak.rows[0].averageHits, 280 / 3);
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
  assert.equal(result.rows[0].meanMs, 20000); assert.equal(result.rows[0].captchaMs, 1000); assert.equal(result.rows[0].completionRate, 75);
  assert.equal(salesRankings(all, filters, 3).rows[0].email, 'b'); assert.equal(salesRankings(all, filters, 4).rows[0].email, 'a');
  const unknown = sale('unknown', 2, 1); unknown.forEach(r => r.questions[0].conditions = ['unknown']);
  assert.equal(salesRankings(unknown, filters, 2).rows.length, 0);
  const otherProject = sale('elsewhere', 2, 10).map(r => ({ ...r, project: 'Başqa layihə' }));
  assert.equal(salesRankings([...all, ...otherProject], filters, 2).rows.some(r => r.email === 'elsewhere'), false);
});
