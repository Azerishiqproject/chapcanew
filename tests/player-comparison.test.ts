import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCaptchaRun, defaultCaptchaFilters, type CaptchaRun } from '../src/lib/captcha-analytics';
import { comparePlayers } from '../src/lib/player-comparison';
function runs(email: string, time: number, count = 3, n = 12, wrong = 0): CaptchaRun[] {
  return Array.from({ length: n }, (_, runIndex) => normalizeCaptchaRun(`${email}-${runIndex}`, 'training', {
    email, startTime: 1795651200000 + runIndex * 100000, metricsVersion: 2, status: 'completed', totalDuration: count * time + 1000, order: 'sequential', plan: Array.from({ length: count }, () => 'number'),
    captchaQuestions: Array.from({ length: count }, (_, index) => ({ index, type: 'number', completed: true, activeMs: time + runIndex * 10, attempts: wrong + 1, incorrect: wrong, conditions: ['standard:6'] })),
  }, email));
}
test('A consistent faster player is recommended only in the same task with non-worse errors and completion', () => {
  const result = comparePlayers([...runs('a', 2000), ...runs('b', 4000)], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.status, 'leader'); assert.equal(result.winner, 'a'); assert.equal(result.a?.solves, 36); assert.equal(result.b?.runs, 12);
});
test('Faster but less accurate means a tradeoff, never an automatic best player', () => {
  const result = comparePlayers([...runs('a', 2000, 3, 12, 1), ...runs('b', 4000)], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.status, 'tradeoff'); assert.equal(result.winner, null);
});
test('Accuracy can identify the observed leader when speed is not worse', () => {
  const result = comparePlayers([...runs('a', 3000), ...runs('b', 3000, 3, 12, 1)], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.status, 'leader'); assert.equal(result.winner, 'a'); assert.match(result.reason, /İlk cəhddə/);
});
test('Small samples, mixed workloads, unknown conditions, legacy records and hidden type differences cannot produce a winner', () => {
  assert.equal(comparePlayers([...runs('a', 1000, 3, 2), ...runs('b', 5000, 3, 2)], defaultCaptchaFilters, 'a', 'b').status, 'insufficient');
  assert.equal(comparePlayers([...runs('a', 1000, 2), ...runs('b', 5000, 5)], defaultCaptchaFilters, 'a', 'b').status, 'no-match');
  const bad = runs('a', 1000); for (const run of bad) run.questions[0].conditions = ['unknown'];
  assert.equal(comparePlayers([...bad, ...runs('b', 4000)], defaultCaptchaFilters, 'a', 'b').winner, null);
  const old = runs('a', 1000).map(run => ({ ...run, protocol: 'legacy' as const }));
  assert.equal(comparePlayers([...old, ...runs('b', 4000)], defaultCaptchaFilters, 'a', 'b').status, 'no-match');
});
test('Incomplete runs cannot be hidden to make a fast player win', () => {
  const a = runs('a', 2000), aborted = runs('a', 2000, 3, 10).map((run, i) => ({ ...run, id: `aborted-${i}`, status: 'aborted' as const, questions: [] }));
  const result = comparePlayers([...a, ...aborted, ...runs('b', 4000)], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.status, 'insufficient'); assert.equal(result.winner, null); assert.equal(result.a?.abortedPlanRuns, 10);
});
test('Overlapping and inconsistent timings are not turned into a precise ranking', () => {
  const a = runs('a', 2000), b = runs('b', 4000);
  for (const run of a.slice(6)) for (const q of run.questions) q.activeMs = 10000;
  const result = comparePlayers([...a, ...b], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.winner, null);
  assert.equal(comparePlayers([...runs('a', 2000), ...runs('b', 2000)], defaultCaptchaFilters, 'a', 'b').status, 'balanced');
});
test('Auto scenario selection is independent of who wins and prefers adequate shared data', () => {
  const fewPerRun = [...runs('a', 1000, 2, 12), ...runs('b', 9000, 2, 12)];
  const enough = [...runs('a', 8000, 5, 11), ...runs('b', 3000, 5, 11)];
  const result = comparePlayers([...fewPerRun, ...enough], defaultCaptchaFilters, 'a', 'b');
  assert.equal(result.a?.solves, 55); assert.equal(result.winner, 'b');
  const explicit = comparePlayers([...fewPerRun, ...enough], defaultCaptchaFilters, 'a', 'b', fewPerRun[0].scenario);
  assert.equal(explicit.status, 'insufficient');
});
