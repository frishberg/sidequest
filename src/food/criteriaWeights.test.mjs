import assert from 'node:assert/strict';
import test from 'node:test';
import { roundCriteriaWeights } from './criteriaWeights.ts';

const criteria = (weights, includeOverall = true) =>
  weights.map((max, index) => ({
    key: includeOverall && index === weights.length - 1 ? 'overall' : `criterion_${index}`,
    label: includeOverall && index === weights.length - 1 ? 'Overall' : `Criterion ${index}`,
    max,
    step: 0.1,
    nudge: 0.1,
    hint: 'Taste & execution',
  }));

const values = (result) => result.map(({ max }) => max);

test('rounds Pizza weights to multiples of five and recomputes Overall', () => {
  assert.deepEqual(values(roundCriteriaWeights(criteria([12, 12, 10, 10, 8, 48]))), [
    10, 10, 10, 10, 10, 50,
  ]);
});

test('rounds Ramen weights to multiples of five and recomputes Overall', () => {
  assert.deepEqual(values(roundCriteriaWeights(criteria([16, 14, 12, 10, 48]))), [
    15, 15, 10, 10, 50,
  ]);
});

test('scales craft weights above 75 points to 50 before rounding', () => {
  assert.deepEqual(values(roundCriteriaWeights(criteria([50, 40, 10]))), [30, 20, 50]);
});

test('lets the last criterion absorb the remainder when Overall is absent', () => {
  assert.deepEqual(values(roundCriteriaWeights(criteria([12, 8, 10], false))), [10, 10, 80]);
});

test('splits non-positive craft weights evenly before rounding', () => {
  assert.deepEqual(values(roundCriteriaWeights(criteria([0, 0, 100]))), [25, 25, 50]);
});

test('sets step and nudge from each rounded maximum', () => {
  const result = roundCriteriaWeights(criteria([12, 12, 10, 10, 8, 48]));
  assert.deepEqual(result.map(({ step, nudge }) => [step, nudge]), [
    [0.1, 0.1],
    [0.1, 0.1],
    [0.1, 0.1],
    [0.1, 0.1],
    [0.1, 0.1],
    [0.5, 0.5],
  ]);
});
