import { matchesStepWait, type StepWaitFilter } from './sales-wait';
import { analyticsAverage } from './analytics-average';
import { salesDurationAverage } from './sales-duration';
import { inAnalyticsPeriod } from './analytics-period';
import { type CaptchaRun, quantile, captchaMetrics } from './captcha-analytics';
export interface AimRankingRun {
  id: string; email: string; name: string; startMs: number; status: string; hits: number; misses: number;
  durationMs: number; group: string; groupLabel: string; eligible: boolean;
}
export interface RankingFilters { stepWait?: StepWaitFilter; from: string; to: string; minRuns: number; search: string }
export interface RankingGroup { key: string; label: string; players: number; runs: number }
export interface AimRankingRow { email: string; name: string; runs: number; aborted: number; averageHits: number; averageRuns: number; excludedAverageRuns: number; bestHits: number; accuracy: number | null; rank: number | null }
export interface SalesRankingRow { email: string; name: string; runs: number; completed: number; aborted: number; open: number; unmeasured: number; meanRuns: number; excludedMeanRuns: number; meanSamples: number; excludedMeanSamples: number; meanMs: number | null; medianMs: number | null; bestMs: number | null; captchaMs: number | null; incorrect: number; firstTryRate: number | null; completionRate: number | null; rank: number | null }
export const inPeriod = inAnalyticsPeriod;
const grouped = <T,>(items: T[], key: (item: T) => string) => { const groups = new Map<string, T[]>(); for (const item of items) { const k = key(item); const rows = groups.get(k); if (rows) rows.push(item); else groups.set(k, [item]); } return groups; };
function contexts<T extends { email: string }>(items: T[], key: (r: T) => string, label: (r: T) => string): RankingGroup[] {
  return [...grouped(items, key)].map(([key, rows]) => ({ key, label: label(rows[0]), players: new Set(rows.map(r => r.email)).size, runs: rows.length })).sort((a, b) => b.players - a.players || b.runs - a.runs || a.key.localeCompare(b.key));
}
function ranked<T extends { runs: number; name: string; email: string; rank: number | null }>(rows: T[], filters: RankingFilters, value: (r: T) => number, descending: boolean) {
  rows.sort((a, b) => Number(b.runs >= filters.minRuns) - Number(a.runs >= filters.minRuns) || (descending ? value(b) - value(a) : value(a) - value(b)) || a.name.localeCompare(b.name, 'az') || a.email.localeCompare(b.email));
  let position = 0, previous: number | null = null, rank = 0;
  for (const row of rows) { if (row.runs < filters.minRuns) continue; position++; const v = value(row); if (previous === null || Math.abs(v - previous) > 1e-9) rank = position; row.rank = rank; previous = v; }
  const term = filters.search.trim().toLocaleLowerCase('az');
  return rows.filter(r => !term || `${r.name} ${r.email}`.toLocaleLowerCase('az').includes(term));
}
export function aimRankings(all: AimRankingRun[], filters: RankingFilters, group = 'auto', sort: 'average' | 'best' = 'average') {
  const period = all.filter(r => inPeriod(r.startMs, filters)), valid = period.filter(r => r.eligible && r.status === 'completed');
  const groups = contexts(valid, r => r.group, r => r.groupLabel), selected = groups.some(g => g.key === group) ? group : groups[0]?.key ?? null;
  const sample = valid.filter(r => r.group === selected), outcomes = period.filter(r => r.group === selected && (r.status === 'completed' || r.status === 'aborted'));
  const rows: AimRankingRow[] = [...grouped(sample, r => r.email)].map(([email, games]) => { const average = analyticsAverage(games.map(game => ({ value: game.hits }))); const hits = games.reduce((s, r) => s + r.hits, 0), misses = games.reduce((s, r) => s + r.misses, 0); return { email, name: games[0].name, runs: games.length, aborted: outcomes.filter(r => r.email === email && r.status === 'aborted').length, averageHits: average.mean ?? 0, averageRuns: average.included.length, excludedAverageRuns: average.excluded.length, bestHits: Math.max(...games.map(r => r.hits)), accuracy: hits + misses ? hits / (hits + misses) * 100 : null, rank: null }; });
  return { groups, selected, rows: ranked(rows, filters, r => sort === 'average' ? r.averageHits : r.bestHits, true), excluded: period.length - valid.length };
}
const salesKey = (r: CaptchaRun) => JSON.stringify([r.scenario, r.project ?? 'unknown', r.stepWaitSeconds ?? 'unknown']);
function measuredSales(r: CaptchaRun, count: number) {
  return r.source === 'sales' && r.protocol === 'current' && r.status === 'completed' && r.plannedCount === count && r.plan.length === count && r.questions.length === count && r.durationMs > 0 && r.questions.every((q, i) => q.index === i && q.type === r.plan[i] && q.completed && q.activeMs > 0);
}
const validSales = (r: CaptchaRun, count: number) => measuredSales(r, count) && r.questions.every(q => q.conditions.length === 1 && !q.conditions[0].startsWith('unknown'));
export function salesCountSummary(all: CaptchaRun[], filters: RankingFilters) {
  return [...grouped(all.filter(r => r.source === 'sales' && matchesStepWait(r.stepWaitSeconds, filters.stepWait) && r.plannedCount !== null && inPeriod(r.startMs, filters)), r => String(r.plannedCount))].map(([count, rows]) => ({ count: Number(count), runs: rows.length, completed: rows.filter(r => r.status === 'completed').length })).sort((a, b) => a.count - b.count);
}
export function salesRankings(all: CaptchaRun[], filters: RankingFilters, count: number, group = 'auto', sort: 'total' | 'captcha' | 'best' | 'accuracy' = 'total') {
  const period = all.filter(r => r.source === 'sales' && matchesStepWait(r.stepWaitSeconds, filters.stepWait) && r.plannedCount === count && inPeriod(r.startMs, filters));
  const measured = period.filter(r => measuredSales(r, count));
  const valid = period.filter(r => validSales(r, count));
  const overview = group === 'all';
  const groups = contexts(valid, salesKey, r => `${r.project || 'Layihə qeydə alınmayıb'} · ${r.scenarioLabel}`);
  const selected = overview ? 'all' : groups.some(g => g.key === group) ? group : groups[0]?.key ?? null;
  const sample = overview ? measured : valid.filter(r => salesKey(r) === selected);
  // The overview retains every player, including those with only partial or old runs.
  const players = grouped(overview ? period : sample, r => r.email);
  const rows: SalesRankingRow[] = [...players].map(([email, history]) => {
    const games = sample.filter(r => r.email === email), template = history[0], questions = games.flatMap(r => r.questions);
    // Completion includes every generated condition of the same planned workload/project.
    const outcomes = period.filter(r => r.email === email && (overview || (r.protocol === template.protocol && r.project === template.project && r.order === template.order && JSON.stringify(r.plan) === JSON.stringify(template.plan))));
    const stats = captchaMetrics(games, { type: 'all', condition: 'all' });
    const duration = salesDurationAverage([...games, ...outcomes.filter(r => r.status === 'aborted')].map(run => ({ value: run.durationMs, status: run.status, group: JSON.stringify([email, run.project ?? '', count, run.stepWaitSeconds ?? 'unknown']) })));
    const completed = outcomes.filter(r => r.status === 'completed').length, aborted = outcomes.filter(r => r.status === 'aborted').length;
    return { email, name: template.name, runs: games.length, completed, aborted, open: outcomes.filter(r => r.status === 'playing').length, unmeasured: overview ? completed - games.length : 0,
      meanMs: duration.mean, meanRuns: duration.included.length, excludedMeanRuns: duration.excluded.length, meanSamples: stats.meanSamples, excludedMeanSamples: stats.excludedMeanSamples, medianMs: quantile(games.map(r => r.durationMs), .5), bestMs: games.length ? games.reduce((best, r) => Math.min(best, r.durationMs), Infinity) : null,
      captchaMs: stats.meanMs, incorrect: questions.reduce((s, q) => s + q.incorrect, 0), firstTryRate: questions.length ? questions.filter(q => !q.incorrect).length / questions.length * 100 : null,
      completionRate: completed + aborted ? completed / (completed + aborted) * 100 : null, rank: null };
  });
  const totals = { runs: period.length, completed: period.filter(r => r.status === 'completed').length, aborted: period.filter(r => r.status === 'aborted').length, open: period.filter(r => r.status === 'playing').length, measured: measured.length };
  const visibleRows = overview ? rows.sort((a, b) => a.name.localeCompare(b.name, 'az') || a.email.localeCompare(b.email)).filter(r => !filters.search.trim() || `${r.name} ${r.email}`.toLocaleLowerCase('az').includes(filters.search.trim().toLocaleLowerCase('az'))) : ranked(rows, filters, r => (sort === 'total' ? r.meanMs : sort === 'captcha' ? r.captchaMs : sort === 'best' ? r.bestMs : r.firstTryRate) ?? (sort === 'accuracy' ? -Infinity : Infinity), sort === 'accuracy');
  return { groups, selected, rows: visibleRows, overview, totals, selectedRuns: sample.length, excluded: period.length - (overview ? measured.length : valid.length) };
}
