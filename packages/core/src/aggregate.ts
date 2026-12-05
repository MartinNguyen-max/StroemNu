import { addDays, dkDateKey, dkHour, HOUR_MS } from './time';
import type { PricePoint } from './price';

const NUMERIC_KEYS = [
  'spot',
  'gridTariff',
  'systemTariff',
  'transmissionTariff',
  'electricityTax',
  'surcharge',
  'subtotal',
  'vat',
  'total',
] as const satisfies readonly (keyof PricePoint)[];

/**
 * Samler kvarterpriser til timepriser (gennemsnit af timens kvarterer).
 * Dansk tid er altid en hel time fra UTC, så timegrænser er de samme i begge.
 */
export function toHourly(points: readonly PricePoint[]): PricePoint[] {
  const groups = new Map<number, PricePoint[]>();
  for (const p of points) {
    const hour = Math.floor(p.t / HOUR_MS) * HOUR_MS;
    const g = groups.get(hour);
    if (g) g.push(p);
    else groups.set(hour, [p]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([t, group]) => {
      const avg = { t } as PricePoint;
      for (const key of NUMERIC_KEYS)
        avg[key] = group.reduce((s, p) => s + p[key], 0) / group.length;
      return avg;
    });
}

/**
 * Priser på samme klokkeslæt (dansk tid) som `t` i de `days` foregående døgn.
 * Bruges til at sammenligne prisen nu med samme time de sidste dage – ikke med hele døgnet,
 * da nat og dag har vidt forskellige priser.
 */
export function sameTimeOfDay(points: readonly PricePoint[], t: number, days: number): number[] {
  const hour = dkHour(t);
  const minute = t % HOUR_MS; // dansk tid er hele timer fra UTC
  const wanted = new Set<string>();
  const today = dkDateKey(t);
  for (let d = 1; d <= days; d++) wanted.add(addDays(today, -d));
  const out: number[] = [];
  for (const p of points) {
    if (p.t >= t || p.t % HOUR_MS !== minute || dkHour(p.t) !== hour) continue;
    if (wanted.has(dkDateKey(p.t))) out.push(p.total);
  }
  return out;
}
