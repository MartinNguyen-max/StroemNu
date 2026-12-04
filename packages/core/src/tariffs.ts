import { dkHour, dkLocalToUtc } from './time';

/**
 * Én tarifrække fra Energinets datasæt DatahubPricelist, normaliseret.
 * Priser er i kr/kWh ekskl. moms.
 */
export interface TariffRow {
  /** Netselskabets (eller Energinets) GLN-nummer. */
  gln: string;
  /** ChargeTypeCode, fx "C_FBTNTR_B". */
  code: string;
  /** Beskrivelse fra datasættet, fx "Nettarif C". */
  note: string;
  /** Gyldig fra (UTC ms, inklusiv). */
  validFrom: number;
  /** Gyldig til (UTC ms, eksklusiv) eller null hvis uden slutdato. */
  validTo: number | null;
  /** Price1–Price24. Ved døgntariffer er kun første værdi sat. */
  prices: (number | null)[];
  /** "PT1H" = pris pr. time i døgnet, "P1D" = samme pris hele døgnet. */
  resolution: string;
}

/** Rå række som den kommer fra Energi Data Service. */
export interface DatahubPricelistRecord {
  ChargeOwner: string | null;
  GLN_Number: string;
  ChargeType: string;
  ChargeTypeCode: string;
  Note: string | null;
  ValidFrom: string;
  ValidTo: string | null;
  ResolutionDuration: string;
  [price: `Price${number}`]: number | null;
}

export function normalizeTariffRecord(r: DatahubPricelistRecord): TariffRow {
  const prices: (number | null)[] = [];
  for (let i = 1; i <= 24; i++) {
    const v = r[`Price${i}`];
    prices.push(typeof v === 'number' ? v : null);
  }
  return {
    gln: r.GLN_Number,
    code: r.ChargeTypeCode,
    note: r.Note ?? '',
    validFrom: dkLocalToUtc(r.ValidFrom),
    validTo: r.ValidTo ? dkLocalToUtc(r.ValidTo) : null,
    prices,
    resolution: r.ResolutionDuration,
  };
}

/** Er rækken gældende på tidspunktet? */
export function isValidAt(row: TariffRow, ms: number): boolean {
  return row.validFrom <= ms && (row.validTo === null || ms < row.validTo);
}

/** Prisen for én række på et tidspunkt (kr/kWh ekskl. moms). Timen slås op i dansk tid. */
export function rowPriceAt(row: TariffRow, ms: number): number {
  if (row.resolution === 'PT1H') {
    const hour = dkHour(ms);
    return row.prices[hour] ?? row.prices[0] ?? 0;
  }
  return row.prices[0] ?? 0;
}

/**
 * Summen af alle gældende rækker på tidspunktet.
 * Bruges fx til netselskabets "Nettarif C" + "Rabat Nettarif C".
 */
export function tariffAt(rows: readonly TariffRow[], ms: number): number {
  let sum = 0;
  for (const row of rows) if (isValidAt(row, ms)) sum += rowPriceAt(row, ms);
  return sum;
}
