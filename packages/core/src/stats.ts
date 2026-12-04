export type PriceLevel = 'cheap' | 'normal' | 'expensive';

export interface Comparison {
  current: number;
  average: number;
  min: number;
  max: number;
  /** Andel af historiske priser der er lavere end den nuværende (0–1). */
  percentile: number;
  /** Forskel fra gennemsnittet i procent (negativ = billigere). */
  diffPercent: number;
  level: PriceLevel;
}

/** Grænser for hvornår en pris kaldes billig eller dyr (percentil). */
export const CHEAP_PERCENTILE = 1 / 3;
export const EXPENSIVE_PERCENTILE = 2 / 3;

export function levelFromPercentile(percentile: number): PriceLevel {
  if (percentile <= CHEAP_PERCENTILE) return 'cheap';
  if (percentile >= EXPENSIVE_PERCENTILE) return 'expensive';
  return 'normal';
}

/** Sammenligner en pris med en række historiske priser (fx de sidste 7 eller 30 dage). */
export function compareToHistory(current: number, history: readonly number[]): Comparison | null {
  if (history.length === 0) return null;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  let lower = 0;
  for (const v of history) {
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
    if (v < current) lower++;
  }
  const average = sum / history.length;
  const percentile = lower / history.length;
  return {
    current,
    average,
    min,
    max,
    percentile,
    diffPercent: average === 0 ? 0 : ((current - average) / Math.abs(average)) * 100,
    level: levelFromPercentile(percentile),
  };
}

/** Prisniveau for hvert interval relativt til de øvrige i samme serie (fx et døgn). */
export function levelsWithin(values: readonly number[]): PriceLevel[] {
  const sorted = [...values].sort((a, b) => a - b);
  return values.map((v) => {
    if (sorted.length <= 1) return 'normal';
    const rank = lowerBound(sorted, v) / (sorted.length - 1);
    return levelFromPercentile(rank);
  });
}

function lowerBound(sorted: readonly number[], v: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
