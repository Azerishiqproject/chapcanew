import type { CaptchaType } from '@/lib/captcha-config';
export const SALES_CHECKPOINTS = ['project', 'payment', 'method', 'search'] as const;
export type SalesCheckpoint = typeof SALES_CHECKPOINTS[number];
export type SalesPhase = SalesCheckpoint | 'complete';
// step retains the two historic timing groups; stage names the actual screen.
export interface CaptchaChallenge { type: CaptchaType; step: 1 | 2; stage?: SalesCheckpoint }
export function captchaStage(challenge: CaptchaChallenge): SalesCheckpoint { return challenge.stage ?? (challenge.step === 1 ? 'method' : 'search'); }
export function captchaPlan(enabled: boolean, count: number, allowed: CaptchaType[], random = Math.random): CaptchaChallenge[] {
  if (!enabled) return [];
  const types: CaptchaType[] = allowed.length ? allowed : ['text'];
  const shuffled = [...SALES_CHECKPOINTS];
  for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  const stages: SalesCheckpoint[] = shuffled.slice(0, Math.min(count, shuffled.length));
  for (let i = stages.length; i < count; i++) stages.push(shuffled[Math.floor(random() * shuffled.length)]);
  stages.sort((a, b) => SALES_CHECKPOINTS.indexOf(a) - SALES_CHECKPOINTS.indexOf(b));
  const plan: CaptchaChallenge[] = [];
  let bag: CaptchaType[] = [];
  for (let i = 0; i < count; i++) {
    if (!bag.length) bag = [...new Set(types)];
    const candidates = bag.filter(type => type !== plan[i - 1]?.type);
    const pool = candidates.length ? candidates : bag;
    const type = pool[Math.floor(random() * pool.length)];
    bag.splice(bag.indexOf(type), 1);
    const stage = stages[i];
    plan.push({ type, step: stage === 'search' ? 2 : 1, stage });
  }
  return plan;
}
/** Accumulates time on both stages, including visits made through Previous. */
export class SalesClock {
  private current: 1 | 2 = 1;
  private since: number;
  private durations = { 1: 0, 2: 0 };
  private stopped = false;
  constructor(private now: () => number = () => Date.now()) { this.since = now(); }
  enter(step: 1 | 2) {
    if (this.stopped || step === this.current) return;
    const at = this.now();
    this.durations[this.current] += at - this.since;
    this.current = step; this.since = at;
  }
  finish() {
    if (!this.stopped) {
      this.durations[this.current] += this.now() - this.since;
      this.stopped = true;
    }
    return { step1Duration: this.durations[1] / 1000, step2Duration: this.durations[2] / 1000 };
  }
}

/** One run owns one sequence: answers and transitions can each be applied once. */
export class CaptchaSequence {
  progress = 0;
  status: 'idle' | 'answering' | 'wrong' | 'correct' = 'idle';
  incorrect = 0;
  readonly logs: { type: CaptchaType; duration: number }[] = [];
  private startedAt: number | null = null;
  private spentMs = 0;
  private visible = true;
  constructor(readonly plan: readonly CaptchaChallenge[], private now: () => number = () => Date.now()) {}
  get current() { return this.plan[this.progress]; }
  open(checkpoint: SalesCheckpoint | 1 | 2) {
    const stage = typeof checkpoint === 'number' ? checkpoint === 1 ? 'method' : 'search' : checkpoint;
    if (!this.current || captchaStage(this.current) !== stage) return false;
    if (this.status === 'idle') { this.status = 'answering'; this.startedAt = this.visible ? this.now() : null; }
    return this.status === 'answering';
  }
  private pause() {
    if (this.startedAt !== null) this.spentMs += Math.max(0, this.now() - this.startedAt);
    this.startedAt = null;
  }
  visibility(visible: boolean) {
    if (this.visible === visible) return;
    this.visible = visible;
    if (this.status !== 'answering') return;
    if (visible) this.startedAt = this.now(); else this.pause();
  }
  close() {
    if (this.status !== 'answering') return false;
    this.pause(); this.status = 'idle'; return true;
  }
  answer(correct: boolean) {
    if (this.status !== 'answering' || !this.current) return false;
    this.pause();
    if (correct) { this.logs.push({ type: this.current.type, duration: this.spentMs / 1000 }); this.status = 'correct'; }
    else { this.incorrect++; this.status = 'wrong'; }
    return true;
  }
  retry() {
    if (this.status !== 'wrong') return;
    this.status = 'answering'; this.startedAt = this.visible ? this.now() : null;
  }
  advance() {
    if (this.status !== 'correct') return false;
    this.progress++; this.status = 'idle'; this.spentMs = 0; return true;
  }
}
