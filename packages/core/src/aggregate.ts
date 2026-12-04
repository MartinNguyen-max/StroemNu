import { HOUR_MS } from './time';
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
