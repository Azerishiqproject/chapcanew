import { analyticsAverage, type AverageSample } from './analytics-average';

export const ABORTED_SALES_DURATION_MS = 50_000;

export function salesDurationMs(status: unknown, measuredMs: number) {
  return status === 'aborted' ? ABORTED_SALES_DURATION_MS : measuredMs;
}

/** Filter measured completions first, then include every fixed abandonment penalty. */
export function salesDurationAverage(samples: (AverageSample & { status?: unknown })[]) {
  const completed = samples.flatMap((sample, index) => !sample.status || sample.status === 'completed' ? [{ sample, index }] : []);
  const average = analyticsAverage(completed.map(row => row.sample));
  const penalties = samples.flatMap((sample, index) => sample.status === 'aborted' ? [index] : []);
  const included = [...average.included.map(index => completed[index].index), ...penalties];
  const weight = average.weight + penalties.length;
  return {
    mean: weight ? ((average.mean ?? 0) * average.weight + penalties.length * ABORTED_SALES_DURATION_MS) / weight : null,
    included, excluded: average.excluded.map(index => completed[index].index), penalized: penalties.length,
  };
}
