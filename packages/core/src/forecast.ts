/**
 * Simpel prognose for spotprisen (baseline, trin 1 i docs/06-prognose.md).
 *
 * For hver time i en fremtidig dag:
 *  - 50 %: vægtet gennemsnit af samme time på samme ugedag de seneste 4 uger (nyeste vægter mest: 4, 3, 2, 1)
 *  - 50 %: gennemsnit af samme time de seneste 7 dage med kendte priser
 * Totalprisen beregnes bagefter med de rigtige tariffer og afgifter, som er kendt på forhånd.
 */
import { addDays, dkDateKey, dkDayRange, dkHour, HOUR_MS } from './time';
import type { SpotPoint } from './price';

const WEEK_WEIGHTS = [4, 3, 2, 1];
const RECENT_DAYS = 7;

/** Spotpris pr. time (gennemsnit af kvartererne), nøgle "YYYY-MM-DD|time". */
function hourlySpot(points: readonly SpotPoint[]): Map<string, number> {
  const sums = new Map<string, { sum: number; n: number }>();
  for (const p of points) {
    const key = `${dkDateKey(p.t)}|${dkHour(p.t)}`;
    const s = sums.get(key);
    if (s) {
      s.sum += p.price;
      s.n++;
    } else sums.set(key, { sum: p.price, n: 1 });
  }
  return new Map([...sums].map(([k, { sum, n }]) => [k, sum / n]));
}

/**
 * Prognose (timepriser) for døgnene `days` (datoer "YYYY-MM-DD").
 * `known` er kendte spotpriser; `lastKnownDay` er den sidste dag med rigtige priser.
 */
export function forecastSpot(
  known: readonly SpotPoint[],
  days: readonly string[],
  lastKnownDay: string,
): SpotPoint[] {
  const byHour = hourlySpot(known);
  const out: SpotPoint[] = [];
  for (const day of days) {
    const { start, end } = dkDayRange(day);
    for (let t = start; t < end; t += HOUR_MS) {
      const hour = dkHour(t);

      let wSum = 0;
      let wTotal = 0;
      WEEK_WEIGHTS.forEach((w, i) => {
        const v = byHour.get(`${addDays(day, -7 * (i + 1))}|${hour}`);
        if (v !== undefined) {
          wSum += v * w;
          wTotal += w;
        }
      });

      let rSum = 0;
      let rN = 0;
      for (let d = 0; d < RECENT_DAYS; d++) {
        const v = byHour.get(`${addDays(lastKnownDay, -d)}|${hour}`);
        if (v !== undefined) {
          rSum += v;
          rN++;
        }
      }

      const parts = [wTotal ? wSum / wTotal : null, rN ? rSum / rN : null].filter(
        (v): v is number => v !== null,
      );
      if (parts.length) out.push({ t, price: parts.reduce((a, b) => a + b, 0) / parts.length });
    }
  }
  return out;
}
