import { describe, expect, it } from 'vitest';
import { parseReminderInput } from './reminders';

const now = Date.parse('2026-12-04T12:00:00Z');
const base = {
  title: 'Opvask',
  durationMin: 120,
  notifyBeforeMin: 10,
  area: 'DK1',
  gridCompanyId: 'konstant_c',
};

describe('validering af påmindelser', () => {
  it('godtager en fast påmindelse', () => {
    const r = parseReminderInput({ ...base, mode: 'fixed', startAt: now + 3_600_000 }, now);
    expect(r).toMatchObject({ mode: 'fixed', title: 'Opvask', gridCompanyId: 'konstant_c' });
  });

  it('godtager en automatisk påmindelse med et vindue der kan rumme varigheden', () => {
    const r = parseReminderInput(
      { ...base, mode: 'auto', windowStart: now, windowEnd: now + 10 * 3_600_000 },
      now,
    );
    expect(r).toMatchObject({ mode: 'auto' });
  });

  it('afviser for kort vindue', () => {
    expect(
      parseReminderInput(
        { ...base, mode: 'auto', windowStart: now, windowEnd: now + 3_600_000 },
        now,
      ),
    ).toBe('invalid_window');
  });

  it('afviser start i fortiden og for langt ude i fremtiden', () => {
    expect(parseReminderInput({ ...base, mode: 'fixed', startAt: now - 3_600_000 }, now)).toBe(
      'invalid_start',
    );
    expect(parseReminderInput({ ...base, mode: 'fixed', startAt: now + 72 * 3_600_000 }, now)).toBe(
      'invalid_start',
    );
  });

  it('afviser ugyldige felter', () => {
    expect(parseReminderInput({ ...base, title: '', mode: 'fixed', startAt: now }, now)).toBe(
      'invalid_title',
    );
    expect(parseReminderInput({ ...base, durationMin: 5, mode: 'fixed', startAt: now }, now)).toBe(
      'invalid_duration',
    );
    expect(parseReminderInput({ ...base, area: 'SE3', mode: 'fixed', startAt: now }, now)).toBe(
      'invalid_area',
    );
    expect(parseReminderInput({ ...base, mode: 'later' }, now)).toBe('invalid_mode');
  });

  it('ignorerer ukendte netselskaber', () => {
    const r = parseReminderInput(
      { ...base, gridCompanyId: 'findes_ikke', mode: 'fixed', startAt: now },
      now,
    );
    expect(r).toMatchObject({ gridCompanyId: null });
  });
});
