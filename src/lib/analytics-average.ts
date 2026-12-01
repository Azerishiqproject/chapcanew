export interface AverageSample { value: number; weight?: number; group?: string }

/** Compare each sample with the other original samples in its own group, once. */
export function analyticsAverage(samples: AverageSample[]) {
  const totals = new Map<string, { sum: number; weight: number; count: number }>();
  const valid = samples.map(sample => Number.isFinite(sample.value) && sample.value >= 0 && Number.isFinite(sample.weight ?? 1) && (sample.weight ?? 1) > 0);
  samples.forEach((sample, index) => {
    if (!valid[index]) return;
    const key = sample.group ?? '', total = totals.get(key) ?? { sum: 0, weight: 0, count: 0 }, weight = sample.weight ?? 1;
    total.sum += sample.value * weight; total.weight += weight; total.count++;
    totals.set(key, total);
  });
  const excluded: number[] = [], included: number[] = [];
  let sum = 0, weight = 0, excludedWeight = 0;
  samples.forEach((sample, index) => {
    if (!valid[index]) return;
    const total = totals.get(sample.group ?? '')!, ownWeight = sample.weight ?? 1;
    const otherWeight = total.weight - ownWeight, otherSum = total.sum - sample.value * ownWeight;
    // Exactly 50% higher is retained. A single sample has no reference to reject it.
    const high = total.count > 1 && otherWeight > 0 && sample.value * otherWeight > otherSum * 1.5 + Number.EPSILON * Math.max(1, Math.abs(total.sum)) * 8;
    if (high) { excluded.push(index); excludedWeight += ownWeight; }
    else { included.push(index); sum += sample.value * ownWeight; weight += ownWeight; }
  });
  return { mean: weight ? sum / weight : null, included, excluded, weight, excludedWeight };
}
