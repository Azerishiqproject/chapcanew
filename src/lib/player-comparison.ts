import { captchaMetrics, defaultCaptchaFilters, filterCaptchaRuns, questionsFor, quantile, type CaptchaFilters, type CaptchaRun } from './captcha-analytics';
export const COMPARISON_MIN_RUNS = 10;
export const COMPARISON_MIN_SOLVES = 30;
export const COMPARISON_SPEED_MARGIN = .05;
export interface ComparisonPlayer {
  email: string; name: string; runs: number; solves: number; meanMs: number; medianRunMs: number; q25RunMs: number; q75RunMs: number;
  firstTryRate: number; q25FirstTryRate: number; q75FirstTryRate: number; errorsPerSolve: number; incorrect: number; completionRate: number; completedPlanRuns: number; abortedPlanRuns: number;
}
export interface PlayerComparison {
  status: 'insufficient' | 'no-match' | 'leader' | 'balanced' | 'tradeoff' | 'overlap';
  winner: string | null; title: string; reason: string; scenario: string | null; scenarioLabel: string; a: ComparisonPlayer | null; b: ComparisonPlayer | null;
  scenarios: { key: string; label: string; aRuns: number; bRuns: number }[];
}
const baseKey = (run: CaptchaRun) => JSON.stringify([run.source, run.protocol, run.order, run.plan, run.stepWaitSeconds ?? 'unknown']);
function eligible(run: CaptchaRun, filters: CaptchaFilters) {
  const rows = questionsFor(run, filters);
  return run.protocol === 'current' && run.status === 'completed' && run.plan.length > 0 && run.questions.length === run.plan.length && run.questions.every((q, index) => q.index === index && q.type === run.plan[index] && q.completed && q.activeMs > 0 && q.attempts >= 1 && q.conditions.length === 1 && !q.conditions[0].startsWith('unknown')) && rows.length > 0;
}
function player(email: string, rows: CaptchaRun[], baseline: CaptchaRun[], filters: CaptchaFilters): ComparisonPlayer {
  const selected = rows.filter(run => run.email === email), stats = captchaMetrics(selected, filters);
  const values = selected.map(run => { const q = questionsFor(run, filters); return q.reduce((sum, item) => sum + item.activeMs, 0) / q.length; });
  const firstTry = selected.map(run => { const q = questionsFor(run, filters); return q.filter(item => item.incorrect === 0).length / q.length * 100; });
  const planKey = baseKey(selected[0]);
  const outcomes = baseline.filter(run => run.email === email && baseKey(run) === planKey && run.status !== 'playing');
  const completed = outcomes.filter(run => run.status === 'completed').length, aborted = outcomes.filter(run => run.status === 'aborted').length;
  return { email, name: selected[0].name, runs: selected.length, solves: stats.solved, meanMs: stats.meanMs!, medianRunMs: quantile(values, .5)!, q25RunMs: quantile(values, .25)!, q75RunMs: quantile(values, .75)!, firstTryRate: stats.firstTryRate!, q25FirstTryRate: quantile(firstTry, .25)!, q75FirstTryRate: quantile(firstTry, .75)!, errorsPerSolve: stats.incorrect / stats.solved, incorrect: stats.incorrect, completionRate: outcomes.length ? completed / outcomes.length * 100 : 0, completedPlanRuns: completed, abortedPlanRuns: aborted };
}
export function comparePlayers(all: CaptchaRun[], filters: CaptchaFilters, aEmail: string, bEmail: string, chosenScenario = 'auto'): PlayerComparison {
  const empty: PlayerComparison = { status: 'no-match', winner: null, title: 'Ortaq ssenari yoxdur', reason: 'İki oyunçunun eyni say, növ sırası və giriş şərtləri ilə tamamladığı turlar lazımdır.', scenario: null, scenarioLabel: '', a: null, b: null, scenarios: [] };
  if (!aEmail || !bEmail || aEmail === bEmail) return { ...empty, title: 'İki fərqli oyunçu seçin', reason: 'Müqayisə üçün soldan və sağdan fərqli oyunçular seçin.' };
  if (filters.protocol !== 'current') return { ...empty, title: 'Yeni ölçüm tələb olunur', reason: 'Əvvəlki qeydlərdə olmayan şərtlərdən düzgün müqayisə hazırlamaq mümkün deyil.' };
  if (filters.status === 'aborted' || filters.status === 'playing') return { ...empty, title: 'Tamamlanan turları seçin', reason: 'Üstünlük tövsiyəsi yalnız tamamlanan eyni tapşırıqları müqayisə edir. Yarım turlar tamamlama göstəricisində ayrıca nəzərə alınır.' };
  const selected = filterCaptchaRuns(all, { ...filters, status: 'completed', email: '', scenario: 'all' }).filter(run => (run.email === aEmail || run.email === bEmail) && eligible(run, filters));
  const groups = new Map<string, CaptchaRun[]>();
  for (const run of selected) { const list = groups.get(run.scenario); if (list) list.push(run); else groups.set(run.scenario, [run]); }
  const scenarios = [...groups.entries()].flatMap(([key, rows]) => { const aRuns = rows.filter(run => run.email === aEmail).length, bRuns = rows.filter(run => run.email === bEmail).length; return aRuns && bRuns ? [{ key, label: rows[0].scenarioLabel, aRuns, bRuns, eligible: aRuns >= COMPARISON_MIN_RUNS && bRuns >= COMPARISON_MIN_RUNS && rows.filter(r => r.email === aEmail).reduce((n, r) => n + questionsFor(r, filters).length, 0) >= COMPARISON_MIN_SOLVES && rows.filter(r => r.email === bEmail).reduce((n, r) => n + questionsFor(r, filters).length, 0) >= COMPARISON_MIN_SOLVES }] : []; }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || Math.min(b.aRuns, b.bRuns) - Math.min(a.aRuns, a.bRuns) || (b.aRuns + b.bRuns) - (a.aRuns + a.bRuns) || a.key.localeCompare(b.key));
  const key = chosenScenario !== 'auto' ? chosenScenario : filters.scenario !== 'all' ? filters.scenario : scenarios[0]?.key;
  const group = key ? groups.get(key) : undefined;
  if (!group || !scenarios.some(item => item.key === key)) return { ...empty, scenarios };
  // The completion check uses the same planned workload, including other generated variants.
  const baseline = filterCaptchaRuns(all, { ...defaultCaptchaFilters, source: filters.source, count: filters.count, from: filters.from, to: filters.to, stepWait: filters.stepWait, status: 'all' });
  const a = player(aEmail, group, baseline, filters), b = player(bEmail, group, baseline, filters);
  const result = { ...empty, a, b, scenarios, scenario: key!, scenarioLabel: group[0].scenarioLabel };
  if ([a, b].some(p => p.runs < COMPARISON_MIN_RUNS || p.solves < COMPARISON_MIN_SOLVES)) return { ...result, status: 'insufficient', title: 'Qərar üçün məlumat azdır', reason: `Hər oyunçu üçün bu ssenaridə ən az ${COMPARISON_MIN_RUNS} tamamlanan tur və seçilən növdə ${COMPARISON_MIN_SOLVES} həll tələb olunur. Bu, az nümunədən tez nəticə çıxarmamaq üçün minimum həddir.` };
  if ([a, b].some(p => p.completionRate < 80)) return { ...result, status: 'insufficient', title: 'Yarım turlar nəticəni dəyişə bilər', reason: 'Eyni planlı turların 80%-dən azı tamamlanıb. Yalnız uğurlu turları seçərək bir oyunçunu üstün göstərmirik; əvvəlcə tamamlama sabitləşməlidir.' };
  const faster = (x: ComparisonPlayer, y: ComparisonPlayer) => x.meanMs <= y.meanMs * (1 - COMPARISON_SPEED_MARGIN) && x.medianRunMs <= y.medianRunMs * (1 - COMPARISON_SPEED_MARGIN);
  const steady = (x: ComparisonPlayer, y: ComparisonPlayer) => x.q75RunMs < y.q25RunMs;
  const noWorse = (x: ComparisonPlayer, y: ComparisonPlayer) => x.firstTryRate >= y.firstTryRate - 1e-9 && x.errorsPerSolve <= y.errorsPerSolve + 1e-9 && x.completionRate >= y.completionRate - 1e-9;
  const leader = faster(a, b) && steady(a, b) && noWorse(a, b) ? a : faster(b, a) && steady(b, a) && noWorse(b, a) ? b : null;
  if (leader) { const other = leader === a ? b : a; return { ...result, status: 'leader', winner: leader.email, title: `${leader.name} bu qeydlərdə öndədir`, reason: `Eyni ssenaridə CAPTCHA başına orta vaxtı ${(100 * (1 - leader.meanMs / other.meanMs)).toFixed(1)}% azdır. Tur medianı da ən az 5% yaxşıdır, mərkəzi vaxt aralıqları ayrılır; ilk cəhd uğuru, həllə düşən səhv və planı tamamlama göstəricisi aşağı deyil.` }; }
  const moreAccurate = (x: ComparisonPlayer, y: ComparisonPlayer) => x.firstTryRate - y.firstTryRate >= 5 && x.q25FirstTryRate > y.q75FirstTryRate && x.meanMs <= y.meanMs && x.medianRunMs <= y.medianRunMs && noWorse(x, y);
  const accuracyLeader = moreAccurate(a, b) ? a : moreAccurate(b, a) ? b : null;
  if (accuracyLeader) { const other = accuracyLeader === a ? b : a; return { ...result, status: 'leader', winner: accuracyLeader.email, title: `${accuracyLeader.name} bu qeydlərdə öndədir`, reason: `İlk cəhddə həll göstəricisi ${(accuracyLeader.firstTryRate - other.firstTryRate).toFixed(1)} faiz bəndi yüksəkdir və tur üzrə mərkəzi ilk-cəhd aralıqları ayrılır. Orta və median həll vaxtı daha yavaş deyil; səhv və eyni planı tamamlama göstəriciləri daha zəif deyil.` }; }
  const speedDifference = Math.abs(a.meanMs - b.meanMs) / Math.max(a.meanMs, b.meanMs);
  if (speedDifference < COMPARISON_SPEED_MARGIN && Math.abs(a.firstTryRate - b.firstTryRate) < 1e-9 && Math.abs(a.errorsPerSolve - b.errorsPerSolve) < 1e-9 && Math.abs(a.completionRate - b.completionRate) < 1e-9) return { ...result, status: 'balanced', title: 'Net üstünlük görünmür', reason: 'Doğruluq eynidir və orta vaxt fərqi 5%-dən azdır. Bu ssenari üçün oyunçuların qeydə alınmış performansı yaxındır.' };
  if ((faster(a, b) && !noWorse(a, b)) || (faster(b, a) && !noWorse(b, a))) return { ...result, status: 'tradeoff', title: 'Sürət və düzgünlük fərqli oyunçulardadır', reason: 'Daha sürətli oyunçunun səhv, ilk cəhd və ya tamamlama göstəricisi daha zəifdir. Tək ümumi bal bu fərqi gizlədər; burada qalib seçilmir.' };
  return { ...result, status: 'overlap', title: 'Üstünlük meyarları birlikdə ödənmir', reason: 'Sürət, ilk cəhd və tamamlama göstəriciləri birlikdə sabit üstünlük göstərmir. Mərkəzi aralıqlar üst-üstə düşə və ya fərq praktik həddən kiçik ola bilər. Bu qeydlərlə tək qalib tövsiyə edilmir.' };
}
