import test from 'node:test';
import assert from 'node:assert/strict';
import { analyticsAverage } from '../src/lib/analytics-average';
const average = (values: number[]) => analyticsAverage(values.map(value => ({ value })));
test('High values are compared with the other original results and only the average is filtered', () => {
  const values = [10, 10, 10, 100];
  const result = average(values);
  assert.equal(result.mean, 10); assert.deepEqual(result.included, [0, 1, 2]); assert.deepEqual(result.excluded, [3]);
  assert.deepEqual(values, [10, 10, 10, 100]);
  assert.equal(average([10, 10, 15]).mean, 35 / 3);
  assert.equal(average([10, 10, 15.01]).mean, 10);
  assert.equal(average([10, 20]).mean, 10);
  assert.equal(average([0, 0]).mean, 0);
  assert.equal(average([42]).mean, 42);
  assert.equal(average([]).mean, null);
  // This is a simultaneous, non-recursive pass; removing 100 does not reclassify 30.
  assert.deepEqual(average([10, 10, 30, 100]).excluded, [3]);
});
test('Different people/measurements are independent; weights stay correct after exclusion', () => {
  const result = analyticsAverage([{ value: 10, group: 'Ali' }, { value: 10, group: 'Ali' }, { value: 100, group: 'Ali' }, { value: 1000, group: 'Veli' }, { value: 1000, group: 'Veli' }]);
  assert.equal(result.mean, 505); assert.deepEqual(result.excluded, [2]);
  const weighted = analyticsAverage([{ value: 1000, weight: 2 }, { value: 1200, weight: 5 }, { value: 10000, weight: 2 }]);
  assert.equal(weighted.mean, 8000 / 7); assert.equal(weighted.weight, 7); assert.equal(weighted.excludedWeight, 2);
  assert.equal(analyticsAverage([{ value: NaN }, { value: Infinity }, { value: -1 }, { value: 10, weight: 0 }, { value: 7 }]).mean, 7);
});
