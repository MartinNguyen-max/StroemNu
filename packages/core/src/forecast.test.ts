import { describe, expect, it } from 'vitest';
import { forecastSpot } from './forecast';
import { addDays, dkDayRange, HOUR_MS } from './time';
import type { SpotPoint } from './price';

/** Kendte priser: hver dag i 28 dage, prisen = 100 på hverdage og 50 i weekenden, + timen. */
function history(lastDay: string): SpotPoint[] {
  const out: SpotPoint[] = [];
  for (let d = 27; d >= 0; d--) {
    const day = addDays(lastDay, -d);
    const { start, end } = dkDayRange(day);
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const base = weekday === 0 || weekday === 6 ? 50 : 100;
    for (let t = start; t < end; t += HOUR_MS) {
      const hour = Math.round((t - start) / HOUR_MS);
      out.push({ t, price: base + hour });
    }
  }
  return out;
}

describe('prognose', () => {
  it('giver 24 timer pr. dag og følger døgnets mønster', () => {
    const f = forecastSpot(history('2026-12-05'), ['2026-12-07'], '2026-12-05');
    expect(f).toHaveLength(24);
    expect(f[18]!.price).toBeGreaterThan(f[2]!.price);
  });

  it('vægter samme ugedag: en lørdag bliver billigere end en mandag', () => {
    const last = '2026-12-05'; // lørdag
    const [sat, mon] = [
      forecastSpot(history(last), ['2026-12-12'], last),
      forecastSpot(history(last), ['2026-12-07'], last),
    ];
    expect(sat[12]!.price).toBeLessThan(mon[12]!.price);
  });

  it('giver intet uden historik', () => {
    expect(forecastSpot([], ['2026-12-07'], '2026-12-05')).toEqual([]);
  });
});
