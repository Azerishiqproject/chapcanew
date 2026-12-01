export interface AnalyticsPeriod { from: string; to: string }
export const allAnalyticsDates: AnalyticsPeriod = { from: '', to: '' };

/** Inputs are wall-clock dates in Baku, independent of the browser's time zone. */
export function periodBoundary(value: string, end = false): number {
  if (!value) return end ? Infinity : -Infinity;
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value)) return NaN;
  const local = value.length === 10 ? `${value}T${end ? '23:59' : '00:00'}` : value;
  const at = Date.parse(`${local}:00+04:00`);
  if (!Number.isFinite(at) || bakuMinute(at) !== local) return NaN;
  return at + (end ? 59999 : 0);
}
export function bakuMinute(at: number) { return new Date(at + 4 * 3600000).toISOString().slice(0, 16); }
export function validAnalyticsPeriod(period: AnalyticsPeriod) { return periodBoundary(period.from) <= periodBoundary(period.to, true); }
export function inAnalyticsPeriod(at: number, period: AnalyticsPeriod) {
  return Number.isFinite(at) && at >= periodBoundary(period.from) && at <= periodBoundary(period.to, true);
}
export function analyticsPreset(days: number | null, now = Date.now()): AnalyticsPeriod {
  return days == null ? { ...allAnalyticsDates } : { from: bakuMinute(now - (days - 1) * 86400000).slice(0, 10) + 'T00:00', to: bakuMinute(now).slice(0, 10) + 'T23:59' };
}
