import { describe, expect, it } from 'vitest';
import { cheapestWindows, windowAt } from './windows';
import { HOUR_MS, QUARTER_MS } from './time';

const t0 = Date.parse('2026-12-04T00:00:00Z');
const series = (prices: number[]) => prices.map((total, i) => ({ t: t0 + i * QUARTER_MS, total }));

describe('billigste tidsrum', () => {
  it('finder det billigste sammenhængende vindue', () => {
    const data = series([5, 5, 1, 1, 1, 1, 5, 5, 5, 5]);
    const [w] = cheapestWindows(data, { durationMinutes: 60, count: 1 });
    expect(w).toEqual({ start: t0 + 2 * QUARTER_MS, end: t0 + 6 * QUARTER_MS, averagePrice: 1 });
  });

  it('giver forslag der ikke overlapper', () => {
    const data = series([3, 1, 1, 3, 9, 9, 2, 2, 9, 9, 4, 4]);
    const ws = cheapestWindows(data, { durationMinutes: 30, count: 3 });
    expect(ws.map((w) => (w.start - t0) / QUARTER_MS)).toEqual([1, 6, 10]);
    for (let i = 1; i < ws.length; i++) expect(ws[i]!.start).toBeGreaterThanOrEqual(ws[i - 1]!.end);
  });

  it('respekterer tidligste start og seneste slut', () => {
    const data = series([1, 1, 5, 5, 2, 2, 1, 1]);
    const [w] = cheapestWindows(data, {
      durationMinutes: 30,
      count: 1,
      earliestStart: t0 + 2 * QUARTER_MS,
      latestEnd: t0 + 6 * QUARTER_MS,
    });
    expect((w!.start - t0) / QUARTER_MS).toBe(4);
  });

  it('runder varighed op til hele kvarterer', () => {
    const data = series([1, 2, 3]);
    const w = windowAt(data, t0, 20);
    expect(w?.end).toBe(t0 + 2 * QUARTER_MS);
    expect(w?.averagePrice).toBe(1.5);
  });

  it('springer vinduer over hvor der mangler data', () => {
    const data = [
      { t: t0, total: 0 },
      { t: t0 + HOUR_MS, total: 0 },
    ];
    expect(cheapestWindows(data, { durationMinutes: 30 })).toEqual([]);
  });
});
