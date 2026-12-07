import { dailySalesWindow } from '../src/lib/daily-sales';
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyticsPreset, inAnalyticsPeriod, validAnalyticsPeriod } from '../src/lib/analytics-period';
import { captchaReport, defaultCaptchaFilters, normalizeCaptchaRun } from '../src/lib/captcha-analytics';
import { aimRankings, salesCountSummary } from '../src/lib/coach-rankings';

test('Baku ranges include complete end days/minutes and handle local midnight independently of host timezone', () => {
  const minute = { from: '2026-12-01T00:00', to: '2026-12-01T00:00' };
  assert.equal(inAnalyticsPeriod(Date.parse('2026-11-30T19:59:59.999Z'), minute), false);
  assert.equal(inAnalyticsPeriod(Date.parse('2026-11-30T20:00:00Z'), minute), true);
  assert.equal(inAnalyticsPeriod(Date.parse('2026-11-30T20:00:59.999Z'), minute), true);
  assert.equal(inAnalyticsPeriod(Date.parse('2026-11-30T20:01:00Z'), minute), false);
  const day = { from: '2026-12-01', to: '2026-12-01' };
  assert.equal(inAnalyticsPeriod(Date.parse('2026-12-01T19:59:59.999Z'), day), true);
  assert.equal(inAnalyticsPeriod(Date.parse('2026-12-01T20:00:00Z'), day), false);
  assert.equal(inAnalyticsPeriod(Date.parse('2025-12-01T20:00:00Z'), { from: '', to: '' }), true);
  assert.equal(validAnalyticsPeriod({ from: '2026-12-02', to: '2026-12-01' }), false);
  assert.equal(validAnalyticsPeriod({ from: '2026-02-30', to: '' }), false);
  assert.equal(validAnalyticsPeriod({ from: 'garbage', to: '' }), false);
  assert.equal(validAnalyticsPeriod({ from: '', to: '2026-12-01T24:00' }), false);
  assert.equal(validAnalyticsPeriod({ from: '2026-12-01T10:00', to: '' }), true);
  assert.deepEqual(analyticsPreset(7, Date.parse('2026-11-30T21:00:00Z')), { from: '2026-11-25T00:00', to: '2026-12-01T23:59' });
  assert.deepEqual(analyticsPreset(null), { from: '', to: '' });
});

test('Filtered means, counts, trends, legacy counts and AIM rankings use all and only the matching runs', () => {
  const from = '2026-12-01T09:00', to = '2026-12-01T10:00';
  const runs = [Date.parse('2026-12-01T08:59:59+04:00'), Date.parse('2026-12-01T09:00:00+04:00'), Date.parse('2026-12-01T10:00:59.999+04:00'), Date.parse('2026-12-01T10:01:00+04:00')].map((startTime, i) => normalizeCaptchaRun(String(i), 'sales', { startTime, email: 'ali@example.com', status: 'completed', metricsVersion: 2, totalDuration: 10000, captchaConfig: { plan: [{ type: 'number' }] }, captchaQuestions: [{ index: 0, type: 'number', activeMs: (i + 1) * 1000, attempts: 1, incorrect: 0, completed: true, conditions: ['standard:6'] }] }, 'Ali'));
  const legacy = { ...runs[0], id: 'old', protocol: 'legacy' as const };
  const result = captchaReport([...runs, legacy], { ...defaultCaptchaFilters, from, to });
  assert.deepEqual(result.runs.map(run => run.id), ['2', '1']);
  assert.equal(result.summary.meanMs, 2500); assert.equal(result.summary.solved, 2); assert.equal(result.legacyCount, 0); assert.equal(result.trend[0].solved, 2);
  assert.equal(salesCountSummary(runs, { from, to, minRuns: 1, search: '' })[0].runs, 2);
  const aim = runs.map(run => ({ id: run.id, startMs: run.startMs, email: run.email, name: run.name, hits: (Number(run.id) + 1) * 10, misses: 0, durationMs: 10000, status: 'completed', eligible: true, group: 'same', groupLabel: 'Same' }));
  const ranking = aimRankings(aim, { from, to, minRuns: 1, search: '' });
  assert.equal(ranking.rows[0].runs, 2); assert.equal(ranking.rows[0].averageHits, 25);
});

test('Daily demo windows reset at Baku midnight rather than the host or browser midnight', () => {
  const before = dailySalesWindow(Date.parse('2026-12-06T19:59:59.999Z'));
  assert.equal(before.day, '2026-12-06'); assert.equal(before.start, Date.parse('2026-12-05T20:00:00Z')); assert.equal(before.end, Date.parse('2026-12-06T20:00:00Z'));
  const after = dailySalesWindow(before.end);
  assert.equal(after.day, '2026-12-07'); assert.equal(after.start, before.end); assert.equal(after.end - after.start, 86400000);
});
