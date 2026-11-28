import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPTCHA_TYPES } from '../src/lib/captcha-config';
import { ChapcaTracker } from '../src/lib/chapca-tracker';
import { trainingSetup, trainingPlan, trainingErrors, trainingResult, readPendingTraining } from '../src/lib/training-plan';

test('Training freezes actual repetitions and order, supports all eight types and validates only selected answers', () => {
  const setup = trainingSetup();
  setup.selected = ['number', 'text']; setup.counts.number = 2;
  assert.deepEqual(trainingPlan(setup), ['number', 'number', 'text']);
  const ordered = trainingPlan(setup); setup.order = 'random';
  const shuffled = trainingPlan(setup, () => 0);
  assert.deepEqual([...shuffled].sort(), [...ordered].sort()); assert.notDeepEqual(shuffled, ordered);
  setup.answers.dateConfig.birthDate = '31/02/2000'; assert.equal(trainingErrors(setup).length, 0);
  setup.selected = ['birthdate']; assert.ok(trainingErrors(setup).length);
  setup.answers.dateConfig.birthDate = '29/02/2000';
  setup.selected = [...CAPTCHA_TYPES];
  for (const type of CAPTCHA_TYPES) setup.counts[type] = 10;
  assert.equal(trainingPlan(setup).length, 80);
  setup.counts.number = 11; assert.throws(() => trainingPlan(setup));
  setup.selected = []; assert.throws(() => trainingPlan(setup));
});
test('Results count active wrong time once, omit feedback/hidden time and do not average unsolved questions', () => {
  let time = 0; const tracker = new ChapcaTracker(['number', 'text'], 'sequential', () => time, 'training-unit-0001');
  tracker.ready(0, { variant: 'standard', inputLength: 6 }); time = 200; tracker.answer(0, false);
  time = 1700; tracker.ready(0, { variant: 'standard', inputLength: 6 });
  time = 1900; tracker.visibility(false); time = 11900; tracker.visibility(true); time = 12200; tracker.answer(0, true);
  time = 13000; tracker.ready(1, { variant: 'standard', inputLength: 5 }); time = 13300; tracker.answer(1, false);
  const run = tracker.finish('aborted')!; const result = trainingResult(run);
  assert.equal(result.planned, 2); assert.equal(result.solved, 1); assert.equal(result.incorrect, 2);
  assert.equal(result.activeMs, 1000); assert.equal(result.meanMs, 700); assert.equal(result.medianMs, 700);
  assert.equal(result.firstTryRate, 0); assert.equal(result.attempts, 3);
  assert.equal(readPendingTraining(JSON.stringify(run))?.clientRunId, run.clientRunId);
  assert.equal(readPendingTraining(JSON.stringify({ ...run, plan: Array(81).fill('number') })), null);
  assert.equal(readPendingTraining('invalid'), null); assert.equal(tracker.finish('completed'), null);
});
