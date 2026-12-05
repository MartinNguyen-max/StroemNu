import { describe, expect, it } from 'vitest';
import { compareToHistory, levelsWithin } from './stats';
import { DEFAULT_SETTINGS, parseSettings } from './settings';
import { sameTimeOfDay } from './aggregate';
import { dkLocalToUtc, HOUR_MS } from './time';
import type { PricePoint } from './price';

describe('sammenligning med historik', () => {
  it('kalder en lav pris billig', () => {
    const c = compareToHistory(1, [1, 2, 3, 4, 5, 6]);
    expect(c?.level).toBe('cheap');
    expect(c?.average).toBe(3.5);
    expect(c?.diffPercent).toBeCloseTo(-71.43, 1);
  });

  it('kalder en høj pris dyr', () => {
    expect(compareToHistory(10, [1, 2, 3])?.level).toBe('expensive');
  });

  it('kalder aldrig en pris under gennemsnittet dyr', () => {
    // 4 af 7 dage var billigere, men én dyr dag trækker gennemsnittet op.
    const c = compareToHistory(3.7, [3, 3.1, 3.2, 3.3, 3.9, 4, 8]);
    expect(c!.diffPercent).toBeLessThan(0);
    expect(c!.level).not.toBe('expensive');
  });

  it('kalder en pris tæt på gennemsnittet normal', () => {
    expect(compareToHistory(3.1, [3, 3])?.level).toBe('normal');
  });

  it('returnerer null uden historik', () => {
    expect(compareToHistory(1, [])).toBeNull();
  });

  it('inddeler et døgn i niveauer', () => {
    expect(levelsWithin([1, 2, 3, 4, 5, 6, 7])).toEqual([
      'cheap',
      'cheap',
      'cheap',
      'normal',
      'expensive',
      'expensive',
      'expensive',
    ]);
  });
});

describe('indstillinger', () => {
  it('udfylder standarder og afviser ugyldige værdier', () => {
    expect(parseSettings({ chartType: 'pie', comparePeriod: 30, evil: true })).toEqual({
      ...DEFAULT_SETTINGS,
      comparePeriod: 30,
    });
  });
});

describe('placering', () => {
  it('godtager gyldig placering og afviser ugyldig', async () => {
    const { parseLocation } = await import('./settings');
    expect(parseLocation({ postalCode: '8000', gridCompanyId: 'konstant_c', area: 'DK1' })).toEqual(
      {
        postalCode: '8000',
        gridCompanyId: 'konstant_c',
        area: 'DK1',
      },
    );
    expect(parseLocation({ postalCode: '800', area: 'DK1' })).toBeNull();
    expect(parseLocation({ postalCode: '8000', area: 'SE3' })).toBeNull();
  });
});

describe('samme klokkeslæt de sidste dage', () => {
  it('tager kun samme time i de foregående døgn', () => {
    const now = dkLocalToUtc('2026-12-05T18:00');
    const points: PricePoint[] = [];
    // 10 døgn bagud, alle timer; prisen = dag * 100 + time
    for (let t = now - 10 * 24 * HOUR_MS; t <= now; t += HOUR_MS) {
      const d = new Date(t + HOUR_MS); // dansk vintertid = UTC+1
      points.push({ t, total: d.getUTCDate() * 100 + d.getUTCHours() } as PricePoint);
    }
    // 28. nov – 4. dec kl. 18, ikke i dag og ikke 27. nov
    expect(sameTimeOfDay(points, now, 7)).toEqual([2818, 2918, 3018, 118, 218, 318, 418]);
  });
});
