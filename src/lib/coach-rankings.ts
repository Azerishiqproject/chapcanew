import { type CaptchaRun, quantile, bakuDay } from './captcha-analytics';
export interface AimRankingRun {
  id: string; email: string; name: string; startMs: number; status: string; hits: number; misses: number;
  durationMs: number; group: string; groupLabel: string; eligible: boolean;
}
export interface RankingFilters { from: string; to: string; minRuns: number; search: string }
export interface RankingGroup { key: string; label: string; players: number; runs: number }
export interface AimRankingRow { email: string; name: string; runs: number; aborted: number; averageHits: number; bestHits: number; accuracy: number | null; rank: number | null }
export interface SalesRankingRow { email: string; name: string; runs: number; aborted: number; meanMs: number; medianMs: number; bestMs: number; captchaMs: number; incorrect: number; firstTryRate: number; completionRate: number; rank: number | null }
export const inPeriod = (at: number, f: RankingFilters) => (!f.from || bakuDay(at) >= f.from) && (!f.to || bakuDay(at) <= f.to);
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
  const rows: AimRankingRow[] = [...grouped(sample, r => r.email)].map(([email, games]) => { const hits = games.reduce((s, r) => s + r.hits, 0), misses = games.reduce((s, r) => s + r.misses, 0); return { email, name: games[0].name, runs: games.length, aborted: outcomes.filter(r => r.email === email && r.status === 'aborted').length, averageHits: hits / games.length, bestHits: Math.max(...games.map(r => r.hits)), accuracy: hits + misses ? hits / (hits + misses) * 100 : null, rank: null }; });
  return { groups, selected, rows: ranked(rows, filters, r => sort === 'average' ? r.averageHits : r.bestHits, true), excluded: period.length - valid.length };
}
const salesKey = (r: CaptchaRun) => JSON.stringify([r.scenario, r.project ?? 'unknown']);
function validSales(r: CaptchaRun, count: number) {
  return r.source === 'sales' && r.protocol === 'current' && r.status === 'completed' && r.plannedCount === count && r.plan.length === count && r.questions.length === count && r.durationMs > 0 && r.questions.every((q, i) => q.index === i && q.type === r.plan[i] && q.completed && q.activeMs > 0 && q.conditions.length === 1 && !q.conditions[0].startsWith('unknown'));
}
export function salesRankings(all: CaptchaRun[], filters: RankingFilters, count: number, group = 'auto', sort: 'total' | 'captcha' | 'best' | 'accuracy' = 'total') {
  const period = all.filter(r => r.source === 'sales' && r.protocol === 'current' && r.plannedCount === count && inPeriod(r.startMs, filters));
  const valid = period.filter(r => validSales(r, count));
  const groups = contexts(valid, salesKey, r => `${r.project || 'Layihə qeydə alınmayıb'} · ${r.scenarioLabel}`), selected = groups.some(g => g.key === group) ? group : groups[0]?.key ?? null;
  const sample = valid.filter(r => salesKey(r) === selected);
  const rows: SalesRankingRow[] = [...grouped(sample, r => r.email)].map(([email, games]) => {
    const template = games[0], questions = games.flatMap(r => r.questions);
    // Completion includes every generated condition of the same planned workload/project.
    const outcomes = period.filter(r => r.email === email && r.project === template.project && r.order === template.order && JSON.stringify(r.plan) === JSON.stringify(template.plan) && r.status !== 'playing');
    const completed = outcomes.filter(r => r.status === 'completed').length, aborted = outcomes.filter(r => r.status === 'aborted').length;
    return { email, name: games[0].name, runs: games.length, aborted, meanMs: games.reduce((s, r) => s + r.durationMs, 0) / games.length, medianMs: quantile(games.map(r => r.durationMs), .5)!, bestMs: Math.min(...games.map(r => r.durationMs)), captchaMs: questions.reduce((s, q) => s + q.activeMs, 0) / questions.length, incorrect: questions.reduce((s, q) => s + q.incorrect, 0), firstTryRate: questions.filter(q => !q.incorrect).length / questions.length * 100, completionRate: completed / (completed + aborted) * 100, rank: null };
  });
  return { groups, selected, rows: ranked(rows, filters, r => sort === 'total' ? r.meanMs : sort === 'captcha' ? r.captchaMs : sort === 'best' ? r.bestMs : r.firstTryRate, sort === 'accuracy'), excluded: period.length - valid.length };
}
