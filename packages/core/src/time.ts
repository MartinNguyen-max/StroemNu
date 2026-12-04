/**
 * Tidshjælpere. Al intern tid er millisekunder siden epoch (UTC).
 * Dansk tid (Europe/Copenhagen) bruges kun til at slå tariftimer op og til visning.
 */

export const DK_TIME_ZONE = 'Europe/Copenhagen';
export const MINUTE_MS = 60_000;
export const QUARTER_MS = 15 * MINUTE_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export interface DkParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = søndag … 6 = lørdag */
  weekday: number;
}

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: DK_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Kalenderdele for et tidspunkt set i dansk tid. */
export function dkParts(ms: number): DkParts {
  const parts: Record<string, string> = {};
  for (const p of partsFormatter.formatToParts(new Date(ms))) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAYS[parts.weekday ?? 'Mon'] ?? 1,
  };
}

const hourCache = new Map<number, number>();

/**
 * Timen (0–23) i dansk tid. Hurtig version til beregninger over mange intervaller:
 * dansk tid er altid hele timer fra UTC, så svaret er det samme for hele UTC-timen og kan caches.
 */
export function dkHour(ms: number): number {
  const key = Math.floor(ms / HOUR_MS);
  let hour = hourCache.get(key);
  if (hour === undefined) {
    hour = dkParts(key * HOUR_MS).hour;
    if (hourCache.size > 5000) hourCache.clear();
    hourCache.set(key, hour);
  }
  return hour;
}

/** Dansk tids forskydning fra UTC i minutter (60 om vinteren, 120 om sommeren). */
export function dkOffsetMinutes(ms: number): number {
  const p = dkParts(ms);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const floored = Math.floor(ms / MINUTE_MS) * MINUTE_MS;
  return Math.round((asUtc - floored) / MINUTE_MS);
}

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/**
 * Fortolker en dansk lokal tid uden tidszone (fx "2026-10-01T00:00:00" fra DatahubPricelist)
 * og returnerer tidspunktet i UTC-millisekunder.
 */
export function dkLocalToUtc(local: string): number {
  const m = LOCAL_RE.exec(local);
  if (!m) throw new Error(`Ugyldig lokal tid: ${local}`);
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = m;
  const guess = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  let result = guess - dkOffsetMinutes(guess) * MINUTE_MS;
  // Ved skift mellem sommer- og vintertid kan første gæt ramme forkert forskydning.
  const corrected = guess - dkOffsetMinutes(result) * MINUTE_MS;
  if (corrected !== result) result = corrected;
  return result;
}

/** Datoen i dansk tid som "YYYY-MM-DD". */
export function dkDateKey(ms: number): string {
  const p = dkParts(ms);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Lægger et antal kalenderdage til en "YYYY-MM-DD"-dato. */
export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Start (UTC ms) og slut (eksklusiv) for et dansk døgn. Håndterer døgn på 23 og 25 timer. */
export function dkDayRange(dateKey: string): { start: number; end: number } {
  return {
    start: dkLocalToUtc(`${dateKey}T00:00`),
    end: dkLocalToUtc(`${addDays(dateKey, 1)}T00:00`),
  };
}

/** Runder ned til nærmeste kvarter. */
export function floorToQuarter(ms: number): number {
  return Math.floor(ms / QUARTER_MS) * QUARTER_MS;
}

/** "HH:MM" i dansk tid. */
export function formatDkTime(ms: number): string {
  const p = dkParts(ms);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
