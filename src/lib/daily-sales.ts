import { bakuMinute } from './analytics-period';

export interface DailySalesStats {
  day: string;
  resetAt: number;
  started: number;
  completed: number;
  aborted: number;
  inProgress: number;
}
export function dailySalesWindow(now = Date.now()) {
  const day = bakuMinute(now).slice(0, 10);
  const start = Date.parse(`${day}T00:00:00+04:00`);
  return { day, start, end: start + 86400000 };
}
