import { describe, expect, it } from 'vitest';
import { compareToHistory, levelsWithin } from './stats';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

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
