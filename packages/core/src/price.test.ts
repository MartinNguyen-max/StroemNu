import { describe, expect, it } from 'vitest';
import { computePrices, mwhToKwh } from './price';
import { toHourly } from './aggregate';
import { tariffAt } from './tariffs';
import { energinetRows, konstantRows } from './fixtures';
import { QUARTER_MS } from './time';

describe('tariffer', () => {
  it('lægger tarif og rabat sammen for den danske time', () => {
    // 00:00 UTC = 01:00 dansk tid (nat)
    expect(tariffAt(konstantRows, Date.parse('2026-12-04T00:00:00Z'))).toBeCloseTo(0.0494, 6);
    // 17:00 UTC = 18:00 dansk tid (spidslast)
    expect(tariffAt(konstantRows, Date.parse('2026-12-04T17:00:00Z'))).toBeCloseTo(0.4453, 6);
  });

  it('ignorerer rækker der ikke er gyldige endnu', () => {
    expect(tariffAt(konstantRows, Date.parse('2026-10-15T00:00:00Z'))).toBeCloseTo(0.0605, 6);
  });
});

describe('totalpris', () => {
  it('stemmer med Strømlignings beregning for Konstant 4/12-2026 kl. 01:00', () => {
    const [p] = computePrices(
      [{ t: Date.parse('2026-12-04T00:00:00Z'), price: mwhToKwh(2123.015) }],
      {
        gridRows: konstantRows,
        energinetRows,
      },
    );
    expect(p!.subtotal).toBeCloseTo(2.295415, 6);
    expect(p!.vat).toBeCloseTo(0.573854, 5);
    expect(p!.total).toBeCloseTo(2.869269, 5);
    expect(p!.electricityTax).toBe(0.008);
  });

  it('bruger den gamle elafgift for 2025', () => {
    const [p] = computePrices([{ t: Date.parse('2025-06-01T10:00:00Z'), price: 0 }], {
      gridRows: [],
      energinetRows,
    });
    expect(p!.electricityTax).toBe(0.72);
  });

  it('lægger tillæg til før moms', () => {
    const [p] = computePrices([{ t: Date.parse('2026-12-04T00:00:00Z'), price: 1 }], {
      gridRows: [],
      energinetRows,
      surcharge: 0.1,
    });
    expect(p!.total).toBeCloseTo((1 + 0.1 + 0.043 + 0.072 + 0.008) * 1.25, 9);
  });

  it('samler kvarterer til timer', () => {
    const t0 = Date.parse('2026-12-04T00:00:00Z');
    const spot = [1, 2, 3, 4, 5].map((price, i) => ({ t: t0 + i * QUARTER_MS, price }));
    const hourly = toHourly(computePrices(spot, { gridRows: [], energinetRows: [] }));
    expect(hourly).toHaveLength(2);
    expect(hourly[0]!.spot).toBe(2.5);
    expect(hourly[1]!.spot).toBe(5);
  });
});
