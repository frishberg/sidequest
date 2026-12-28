import type { Criterion } from './types';

const isOverall = (criterion: Criterion) =>
  ['overall', 'harmony'].includes(criterion.key.toLowerCase()) ||
  ['overall', 'harmony'].includes(criterion.label.trim().toLowerCase());

const roundToFive = (weight: number) => Math.max(5, Math.round(weight / 5) * 5);

export function roundCriteriaWeights(criteria: Criterion[]): Criterion[] {
  if (!criteria.length) return [];

  const craft = criteria.filter((criterion) => !isOverall(criterion));
  const overall = criteria.find(isOverall);
  if (!craft.length) {
    return overall
      ? [{ ...overall, max: 100, step: 0.5, nudge: 0.5 }]
      : [];
  }

  const rawWeights = craft.map((criterion) => {
    const weight = Number(criterion.max);
    return Number.isFinite(weight) ? weight : 0;
  });
  const rawSum = rawWeights.reduce((sum, weight) => sum + weight, 0);
  const scaleTo50 = rawSum > 75 || rawSum <= 0;
  const weights = rawWeights.map((rawWeight) => {
    const scaledWeight = scaleTo50
      ? rawSum > 0
        ? (rawWeight / rawSum) * 50
        : 50 / craft.length
      : rawWeight;
    return roundToFive(scaledWeight);
  });

  if (!overall) {
    weights[weights.length - 1] = Math.max(
      5,
      100 - weights.slice(0, -1).reduce((sum, weight) => sum + weight, 0)
    );
  }

  const roundedCraft = craft.map((criterion, index) => {
    const max = weights[index];
    const step = max >= 20 ? 0.5 : 0.1;
    return { ...criterion, max, step, nudge: step };
  });

  if (!overall) return roundedCraft;

  const overallMax = 100 - weights.reduce((sum, weight) => sum + weight, 0);
  const step = overallMax >= 20 ? 0.5 : 0.1;
  return [...roundedCraft, { ...overall, max: overallMax, step, nudge: step }];
}
