/**
 * Adapter til Energi Data Service (Energinet). Se docs/02-datakilder.md.
 * Al viden om datasættenes format er samlet her, så ændringer kun kræver rettelser ét sted.
 */
import {
  ENERGINET_CODES,
  ENERGINET_GLN,
  GRID_COMPANIES,
  normalizeTariffRecord,
  type DatahubPricelistRecord,
  type PriceArea,
  type TariffRow,
} from '@stroemnu/core';
import { getJson } from './http';

const BASE = 'https://api.energidataservice.dk/dataset';
const SOURCE = 'Energi Data Service';

export interface SpotRecord {
  area: PriceArea;
  /** Start (UTC ms). */
  ts: number;
  /** DKK pr. MWh ekskl. moms. */
  price: number;
}

interface DayAheadRecord {
  TimeUTC: string;
  PriceArea: string;
  DayAheadPriceDKK: number | null;
}

/**
 * Henter spotpriser (15 min) for DK1 og DK2.
 * @param fromDate dansk dato "YYYY-MM-DD" (inklusiv)
 * @param toDate dansk dato "YYYY-MM-DD" (eksklusiv)
 */
export async function fetchSpotPrices(fromDate: string, toDate: string): Promise<SpotRecord[]> {
  const params = new URLSearchParams({
    start: fromDate,
    end: toDate,
    filter: JSON.stringify({ PriceArea: ['DK1', 'DK2'] }),
    columns: 'TimeUTC,PriceArea,DayAheadPriceDKK',
    sort: 'TimeUTC asc',
    limit: '0',
  });
  const data = await getJson<{ records?: DayAheadRecord[] }>(
    SOURCE,
    `${BASE}/DayAheadPrices?${params}`,
  );
  return parseSpotRecords(data.records ?? []);
}

export function parseSpotRecords(records: readonly DayAheadRecord[]): SpotRecord[] {
  const out: SpotRecord[] = [];
  for (const r of records) {
    if (r.PriceArea !== 'DK1' && r.PriceArea !== 'DK2') continue;
    if (typeof r.DayAheadPriceDKK !== 'number' || !Number.isFinite(r.DayAheadPriceDKK)) continue;
    const ts = Date.parse(`${r.TimeUTC}Z`);
    if (!Number.isFinite(ts)) continue;
    out.push({ area: r.PriceArea, ts, price: r.DayAheadPriceDKK });
  }
  return out;
}

/** Alle (GLN, kode)-par vi bruger: netselskabernes C-tariffer og Energinets tariffer/afgift. */
export function wantedTariffKeys(): Set<string> {
  const keys = new Set<string>();
  for (const c of GRID_COMPANIES) for (const code of c.codes) keys.add(`${c.gln}|${code}`);
  for (const code of Object.values(ENERGINET_CODES)) keys.add(`${ENERGINET_GLN}|${code}`);
  return keys;
}

const PRICE_COLUMNS = Array.from({ length: 24 }, (_, i) => `Price${i + 1}`).join(',');

/**
 * Henter tarifrækker fra DatahubPricelist for alle kendte netselskaber og Energinet.
 * Filtreres på GLN og kode i forespørgslen, så svaret er lille.
 * @param sinceDate tidligste ValidFrom der hentes ("YYYY-MM-DD").
 */
export async function fetchTariffRows(sinceDate: string): Promise<TariffRow[]> {
  const keys = wantedTariffKeys();
  const glns = new Set<string>();
  const codes = new Set<string>();
  for (const k of keys) {
    const [gln, code] = k.split('|') as [string, string];
    glns.add(gln);
    codes.add(code);
  }
  const params = new URLSearchParams({
    start: sinceDate,
    filter: JSON.stringify({
      GLN_Number: [...glns],
      ChargeTypeCode: [...codes],
      ChargeType: ['D03'],
    }),
    columns: `GLN_Number,ChargeTypeCode,ChargeType,ChargeOwner,Note,ValidFrom,ValidTo,ResolutionDuration,${PRICE_COLUMNS}`,
    limit: '0',
  });
  const data = await getJson<{ records?: DatahubPricelistRecord[] }>(
    SOURCE,
    `${BASE}/DatahubPricelist?${params}`,
  );
  return (data.records ?? [])
    .filter((r) => keys.has(`${r.GLN_Number}|${r.ChargeTypeCode}`))
    .map(normalizeTariffRecord);
}
