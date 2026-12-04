import { describe, expect, it } from 'vitest';
import {
  addDays,
  dkDateKey,
  dkDayRange,
  dkLocalToUtc,
  dkParts,
  formatDkTime,
  HOUR_MS,
} from './time';

describe('dansk tid', () => {
  it('fortolker vintertid (UTC+1)', () => {
    expect(new Date(dkLocalToUtc('2026-12-04T01:00:00')).toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
  });

  it('fortolker sommertid (UTC+2)', () => {
    expect(new Date(dkLocalToUtc('2026-07-01T00:00:00')).toISOString()).toBe(
      '2026-06-30T22:00:00.000Z',
    );
  });

  it('giver dansk time og ugedag', () => {
    const p = dkParts(Date.parse('2026-12-04T17:30:00Z'));
    expect(p).toMatchObject({ hour: 18, minute: 30, day: 4, weekday: 5 });
  });

  it('har 23 timer i døgnet når der skiftes til sommertid', () => {
    const { start, end } = dkDayRange('2026-03-29');
    expect((end - start) / HOUR_MS).toBe(23);
  });

  it('har 25 timer i døgnet når der skiftes til vintertid', () => {
    const { start, end } = dkDayRange('2026-10-25');
    expect((end - start) / HOUR_MS).toBe(25);
  });

  it('lægger dage til over månedsskifte', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('giver dansk dato og klokkeslæt', () => {
    const ms = Date.parse('2026-12-04T23:30:00Z');
    expect(dkDateKey(ms)).toBe('2026-12-05');
    expect(formatDkTime(ms)).toBe('00:30');
  });
});
