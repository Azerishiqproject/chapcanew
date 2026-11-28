import { CAPTCHA_TYPES, captchaSettingsErrors, normalizeCaptchaSettings, resolveCaptchaSettings, type CaptchaState, type CaptchaType } from './captcha-config';
import { addQuestionAttempt, type CaptchaQuestion } from './captcha-metrics';
import { quantile } from './captcha-analytics';
import type { ChapcaTracker } from './chapca-tracker';
export type FinishedTrainingRun = NonNullable<ReturnType<ChapcaTracker['finish']>>;
export interface TrainingSetup { selected: CaptchaType[]; counts: Record<CaptchaType, number>; order: 'sequential' | 'random'; answers: CaptchaState }
export function trainingSetup(settings?: Partial<CaptchaState> | null): TrainingSetup {
  const answers = normalizeCaptchaSettings(resolveCaptchaSettings(settings));
  return { selected: [...answers.allowedTypes], counts: Object.fromEntries(CAPTCHA_TYPES.map(type => [type, 1])) as Record<CaptchaType, number>, order: 'sequential', answers };
}
export function trainingErrors(setup: TrainingSetup) {
  const errors = captchaSettingsErrors({ ...setup.answers, enabled: true, requiredCount: 1, allowedTypes: setup.selected });
  if (setup.selected.some(type => !Number.isInteger(setup.counts[type]) || setup.counts[type] < 1 || setup.counts[type] > 10)) errors.push('Hər növ üçün 1–10 təkrar seçin.');
  return errors;
}
export function trainingPlan(setup: TrainingSetup, random = Math.random): CaptchaType[] {
  const errors = trainingErrors(setup); if (errors.length) throw new Error(errors.join(' '));
  const plan = setup.selected.flatMap(type => Array.from({ length: setup.counts[type] }, () => type));
  if (setup.order === 'random') for (let i = plan.length - 1; i > 0; i--) { const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1)))); [plan[i], plan[j]] = [plan[j], plan[i]]; }
  return plan;
}
export function trainingResult(run: FinishedTrainingRun) {
  const questions: CaptchaQuestion[] = [];
  for (const attempt of run.attempts) addQuestionAttempt(questions, attempt.questionIndex, attempt.type, attempt.duration, attempt.isCorrect, attempt.condition);
  const solved = questions.filter(q => q.completed), values = solved.map(q => q.activeMs);
  const activeMs = run.attempts.reduce((sum, attempt) => sum + attempt.duration, 0);
  const incorrect = run.attempts.filter(attempt => !attempt.isCorrect).length;
  return { questions, solved: solved.length, planned: run.plan.length, attempts: run.attempts.length, incorrect, activeMs,
    meanMs: solved.length ? values.reduce((a, b) => a + b, 0) / solved.length : null, medianMs: quantile(values, .5), p90Ms: quantile(values, .9),
    accuracy: run.attempts.length ? solved.length / run.attempts.length * 100 : null, firstTryRate: solved.length ? solved.filter(q => !q.incorrect).length / solved.length * 100 : null,
    types: CAPTCHA_TYPES.flatMap(type => { const rows = questions.filter(q => q.type === type), completed = rows.filter(q => q.completed); return rows.length ? [{ type, solved: completed.length, incorrect: rows.reduce((s, q) => s + q.incorrect, 0), meanMs: completed.length ? completed.reduce((s, q) => s + q.activeMs, 0) / completed.length : null }] : []; }) };
}
export function readPendingTraining(value: string | null): FinishedTrainingRun | null {
  try {
    const run = JSON.parse(value ?? 'null') as FinishedTrainingRun | null;
    if (!run || run.metricsVersion !== 2 || !/^[A-Za-z0-9_-]{8,80}$/.test(run.clientRunId) || !['completed', 'aborted'].includes(run.status) || !['sequential', 'random'].includes(run.order) || !Array.isArray(run.plan) || !run.plan.length || run.plan.length > 80 || run.plan.some(type => !CAPTCHA_TYPES.includes(type)) || !Number.isFinite(run.startMs) || !Number.isFinite(run.endMs) || run.endMs < run.startMs || !Array.isArray(run.attempts) || run.attempts.length > 200) return null;
    for (const a of run.attempts) if (!Number.isInteger(a.questionIndex) || a.questionIndex < 0 || a.questionIndex >= run.plan.length || a.type !== run.plan[a.questionIndex] || !Number.isFinite(a.duration) || a.duration < 0 || !Number.isFinite(a.startMs) || !Number.isFinite(a.endMs) || a.endMs < a.startMs || typeof a.isCorrect !== 'boolean' || !a.condition || typeof a.condition.variant !== 'string') return null;
    trainingResult(run); return run;
  } catch { return null; }
}
