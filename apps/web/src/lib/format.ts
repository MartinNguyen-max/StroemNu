import { dkParts, formatDkTime } from '@stroemnu/core';

const krFormatter = new Intl.NumberFormat('da-DK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "2,87" */
export function formatKr(value: number): string {
  return krFormatter.format(value);
}

/** "18–19" eller "18:15–18:30" */
export function formatInterval(start: number, end: number): string {
  const s = formatDkTime(start);
  const e = formatDkTime(end);
  return s.endsWith(':00') && e.endsWith(':00') ? `${s.slice(0, 2)}–${e.slice(0, 2)}` : `${s}–${e}`;
}

export { formatDkTime };

const dayFormatter = new Intl.DateTimeFormat('da-DK', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Copenhagen',
});

/** "torsdag 4. december" */
export function formatDay(ms: number): string {
  return dayFormatter.format(ms);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} t ${m} min`;
  if (h) return `${h} t`;
  return `${m} min`;
}

/** Klokkeslæt med "i morgen" hvis det er en anden dag end i dag. */
export function formatWhen(ms: number, now = Date.now()): string {
  const a = dkParts(ms);
  const b = dkParts(now);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  if (sameDay) return `kl. ${formatDkTime(ms)}`;
  const tomorrow = dkParts(now + 86_400_000);
  if (a.year === tomorrow.year && a.month === tomorrow.month && a.day === tomorrow.day) {
    return `i morgen kl. ${formatDkTime(ms)}`;
  }
  return `${formatDay(ms).split(' ')[0]} kl. ${formatDkTime(ms)}`;
}

export const LEVEL_TEXT = { cheap: 'Billig', normal: 'Normal', expensive: 'Dyr' } as const;
