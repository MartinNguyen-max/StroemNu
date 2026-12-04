/**
 * Brugerens personlige indstillinger. Gemmes på serveren for indloggede brugere.
 * Holdes i core, så app og API validerer ens.
 */

export type ChartType = 'bars' | 'line';
export type Resolution = 'hour' | 'quarter';
export type ComparePeriod = 7 | 30;
export type Theme = 'system' | 'dark' | 'light';

/** Hvor brugeren bor: postnummer og netselskab. Ingen vejnavn eller husnummer. */
export interface UserLocation {
  postalCode: string;
  gridCompanyId: string | null;
  area: 'DK1' | 'DK2';
}

export interface UserSettings {
  chartType: ChartType;
  resolution: Resolution;
  comparePeriod: ComparePeriod;
  theme: Theme;
  /** Vis opdeling af prisen (spot, tarif, afgift, moms) under grafen. */
  showBreakdown: boolean;
  /** Vis kun tidspunkter fra nu og frem på forsiden. */
  hidePastHours: boolean;
  /** Standard antal minutter før en påmindelse. */
  defaultNotifyBefore: number;
  /** Synkroniseret placering (kun for indloggede). */
  location: UserLocation | null;
}

export const DEFAULT_SETTINGS: UserSettings = {
  chartType: 'bars',
  resolution: 'hour',
  comparePeriod: 7,
  theme: 'system',
  showBreakdown: false,
  hidePastHours: false,
  defaultNotifyBefore: 10,
  location: null,
};

/** Validerer og udfylder manglende felter. Ukendte felter fjernes. */
export function parseSettings(input: unknown): UserSettings {
  const o = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    chartType: oneOf(o.chartType, ['bars', 'line'], d.chartType),
    resolution: oneOf(o.resolution, ['hour', 'quarter'], d.resolution),
    comparePeriod: oneOf(o.comparePeriod, [7, 30], d.comparePeriod),
    theme: oneOf(o.theme, ['system', 'dark', 'light'], d.theme),
    showBreakdown: typeof o.showBreakdown === 'boolean' ? o.showBreakdown : d.showBreakdown,
    hidePastHours: typeof o.hidePastHours === 'boolean' ? o.hidePastHours : d.hidePastHours,
    defaultNotifyBefore:
      typeof o.defaultNotifyBefore === 'number' &&
      Number.isInteger(o.defaultNotifyBefore) &&
      o.defaultNotifyBefore >= 0 &&
      o.defaultNotifyBefore <= 240
        ? o.defaultNotifyBefore
        : d.defaultNotifyBefore,
    location: parseLocation(o.location),
  };
}

export function parseLocation(input: unknown): UserLocation | null {
  if (typeof input !== 'object' || input === null) return null;
  const o = input as Record<string, unknown>;
  if (typeof o.postalCode !== 'string' || !/^\d{4}$/.test(o.postalCode)) return null;
  if (o.area !== 'DK1' && o.area !== 'DK2') return null;
  const id =
    typeof o.gridCompanyId === 'string' && o.gridCompanyId.length <= 64 ? o.gridCompanyId : null;
  return { postalCode: o.postalCode, gridCompanyId: id, area: o.area };
}

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}
