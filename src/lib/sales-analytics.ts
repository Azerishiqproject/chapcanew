import { analyticsAverage, type AverageSample } from './analytics-average';
import { salesDurationAverage } from './sales-duration';
import { CAPTCHA_TYPES, type CaptchaType } from './captcha-config';
import { SALES_PHASES, type SalesStage } from './sales-telemetry';
export interface SalesOverview {
  totalPlays: number; completedPlays: number; abortedPlays: number; unfinishedPlays: number; legacyPlays: number;
  averageDurationMs: number | null; bestDurationMs: number | null; averageStep1Ms: number | null; averageStep2Ms: number | null; averageCaptchaMs: number | null;
  averageCaptchaPerSolveMs: number | null; averageDurationSamples: number; excludedDurationSamples: number; penalizedDurationSamples: number;
  totalCorrect: number; totalIncorrect: number; accuracy: number | null; totalSearches: number; totalResets: number; totalBack: number; totalCatalogErrors: number;
  phaseAverages: Record<SalesStage, number | null>;
  captchaTypes: Partial<Record<CaptchaType, { correct: number; incorrect: number; averageSolveMs: number | null }>>;
}
const rowGroup = (row: Record<string, unknown>) => JSON.stringify([row.email ?? '', row.project ?? '', (row.captchaConfig as { plan?: unknown[] } | undefined)?.plan?.length ?? 'unknown', (row.captchaConfig as { stepWaitSeconds?: number } | undefined)?.stepWaitSeconds ?? 'unknown']);
const numeric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
export function summarizeSalesSessions(rows: Record<string, unknown>[]): SalesOverview {
  const completed = rows.filter(row => !row.status || row.status === 'completed');
  const average = (field: string, multiplier = 1) => analyticsAverage(completed.flatMap(row => typeof row[field] === 'number' && Number.isFinite(row[field]) && row[field] >= 0 ? [{ value: row[field] * multiplier, group: rowGroup(row) }] : []));
  const comparable = completed.filter(row => row.metricsVersion === 2);
  const total = (field: string) => rows.reduce((sum, row) => sum + numeric(row[field]), 0);
  const correct = total('correctCaptchas'), wrong = total('incorrectCaptchas');
  const phases = Object.fromEntries(SALES_PHASES.map(phase => { const values = completed.flatMap(row => { const value = (row.phaseDurations as Record<string, unknown> | undefined)?.[phase]; return typeof value === 'number' && Number.isFinite(value) ? [{ value: value * 1000, group: rowGroup(row) }] : []; }); return [phase, analyticsAverage(values).mean]; })) as SalesOverview['phaseAverages'];
  const solveSamples = (records: Record<string, unknown>[], type?: CaptchaType): AverageSample[] => records.flatMap(row => {
    const config = row.captchaConfig as { stepWaitSeconds?: number } | undefined;
    const group = (kind: string, conditions: unknown) => JSON.stringify([row.email ?? '', 'sales', config?.stepWaitSeconds ?? 'unknown', kind, conditions]);
    const questions = row.captchaQuestions as { completed: boolean; activeMs: number; type: string; conditions: string[] }[] | undefined;
    if (Array.isArray(questions)) return questions.filter(q => q.completed && (!type || q.type === type)).map(q => ({ value: q.activeMs, group: group(q.type, [...q.conditions].sort()) }));
    const stats = type ? (row.captchaTypes as Record<string, { correct: number; solveMs: number }> | undefined)?.[type] : undefined;
    const count = type ? numeric(stats?.correct) : numeric(row.correctCaptchas), sum = type ? numeric(stats?.solveMs) : numeric(row.captchaDuration) * 1000;
    return count ? [{ value: sum / count, weight: count, group: group(type ?? 'unknown', 'unknown') }] : [];
  });
  const types: SalesOverview['captchaTypes'] = {};
  for (const type of CAPTCHA_TYPES) {
    const stats = rows.flatMap(row => { const value = (row.captchaTypes as Record<string, unknown> | undefined)?.[type]; return value && typeof value === 'object' ? [value as Record<string, unknown>] : []; });
    if (!stats.length) continue;
    const solved = stats.reduce((sum, s) => sum + numeric(s.correct), 0);
    types[type] = { correct: solved, incorrect: stats.reduce((sum, s) => sum + numeric(s.incorrect), 0), averageSolveMs: analyticsAverage(solveSamples(completed, type)).mean };
  }
  const durationMean = salesDurationAverage(rows.flatMap(row => row.status === 'aborted' || typeof row.totalDuration === 'number' && Number.isFinite(row.totalDuration) && row.totalDuration >= 0 ? [{ value: numeric(row.totalDuration), status: row.status, group: rowGroup(row) }] : []));
  const perSolve = solveSamples(comparable);
  const durations = completed.flatMap(row => typeof row.totalDuration === 'number' ? [numeric(row.totalDuration)] : []);
  return { totalPlays: rows.length, completedPlays: completed.length, abortedPlays: rows.filter(row => row.status === 'aborted').length, unfinishedPlays: rows.filter(row => row.status === 'playing').length,
    legacyPlays: rows.filter(row => row.schemaVersion !== 2).length, averageDurationMs: durationMean.mean, averageDurationSamples: durationMean.included.length, excludedDurationSamples: durationMean.excluded.length, penalizedDurationSamples: durationMean.penalized, bestDurationMs: durations.length ? durations.reduce((best, value) => Math.min(best, value), Infinity) : null,
    averageCaptchaPerSolveMs: analyticsAverage(perSolve).mean,
    averageStep1Ms: average('step1Duration', 1000).mean, averageStep2Ms: average('step2Duration', 1000).mean, averageCaptchaMs: average('captchaDuration', 1000).mean, totalCorrect: correct, totalIncorrect: wrong, accuracy: correct + wrong ? correct / (correct + wrong) * 100 : null,
    totalSearches: total('searches'), totalResets: total('resets'), totalBack: total('backCount'), totalCatalogErrors: total('catalogErrors'), phaseAverages: phases, captchaTypes: types };
}
