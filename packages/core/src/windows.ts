import { MINUTE_MS, QUARTER_MS } from './time';

export interface PricedInterval {
  /** Start (UTC ms). */
  t: number;
  /** Pris i kr/kWh. */
  total: number;
}

export interface CheapWindow {
  /** Start (UTC ms). */
  start: number;
  /** Slut (UTC ms, eksklusiv). */
  end: number;
  /** Gennemsnitspris i perioden (kr/kWh). */
  averagePrice: number;
}

export interface WindowOptions {
  /** Hvor længe apparatet kører. */
  durationMinutes: number;
  /** Antal forslag (standard 3). */
  count?: number;
  /** Tidligste start (UTC ms). Standard: første interval. */
  earliestStart?: number;
  /** Seneste sluttidspunkt (UTC ms), fx "skal være færdig kl. 07". */
  latestEnd?: number;
  /** Intervallængde. Standard: 15 minutter. */
  stepMs?: number;
}

/**
 * Gennemsnitsprisen for at køre fra `start` i `durationMinutes`.
 * Returnerer null hvis der mangler priser for perioden.
 */
export function windowAt(
  intervals: readonly PricedInterval[],
  start: number,
  durationMinutes: number,
  stepMs = QUARTER_MS,
): CheapWindow | null {
  const slots = Math.max(1, Math.ceil((durationMinutes * MINUTE_MS) / stepMs));
  const index = intervals.findIndex((p) => p.t === start);
  if (index < 0) return null;
  return windowFrom(intervals, index, slots, stepMs);
}

function windowFrom(
  intervals: readonly PricedInterval[],
  index: number,
  slots: number,
  stepMs: number,
): CheapWindow | null {
  const first = intervals[index];
  if (!first || index + slots > intervals.length) return null;
  let sum = 0;
  for (let j = 0; j < slots; j++) {
    const p = intervals[index + j]!;
    if (p.t !== first.t + j * stepMs) return null; // hul i data
    sum += p.total;
  }
  return { start: first.t, end: first.t + slots * stepMs, averagePrice: sum / slots };
}

/**
 * Finder de billigste starttidspunkter (glidende vindue), så ingen forslag overlapper.
 * Intervallerne skal være sorteret efter tid.
 */
export function cheapestWindows(
  intervals: readonly PricedInterval[],
  options: WindowOptions,
): CheapWindow[] {
  const step = options.stepMs ?? QUARTER_MS;
  const count = options.count ?? 3;
  const slots = Math.max(1, Math.ceil((options.durationMinutes * MINUTE_MS) / step));
  const earliest = options.earliestStart ?? -Infinity;
  const latestEnd = options.latestEnd ?? Infinity;

  const candidates: CheapWindow[] = [];
  for (let i = 0; i < intervals.length; i++) {
    const t = intervals[i]!.t;
    if (t < earliest) continue;
    const w = windowFrom(intervals, i, slots, step);
    if (!w) continue;
    if (w.end > latestEnd) break;
    candidates.push(w);
  }

  candidates.sort((a, b) => a.averagePrice - b.averagePrice || a.start - b.start);
  const chosen: CheapWindow[] = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.every((w) => c.end <= w.start || c.start >= w.end)) chosen.push(c);
  }
  return chosen.sort((a, b) => a.start - b.start);
}
