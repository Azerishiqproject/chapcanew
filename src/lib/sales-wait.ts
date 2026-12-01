export type StepWaitFilter = 'all' | '0' | '5' | 'unknown';
export function matchesStepWait(seconds: number | null | undefined, filter: StepWaitFilter = 'all') {
  return filter === 'all' || (filter === 'unknown' ? seconds !== 0 && seconds !== 5 : seconds === Number(filter));
}
export function stepWaitLabel(seconds?: number | null) { return seconds === 0 ? 'Gözləməsiz' : seconds === 5 ? '5 saniyə gözləmə' : 'Gözləmə qeydə alınmayıb'; }
