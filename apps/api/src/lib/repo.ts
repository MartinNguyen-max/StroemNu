/** Databaseadgang for priser og tariffer. */
import {
  ENERGINET_CODES,
  ENERGINET_GLN,
  mwhToKwh,
  type GridCompany,
  type PriceArea,
  type SpotPoint,
  type TariffRow,
} from '@stroemnu/core';
import type { SpotRecord } from '../sources/energiDataService';

/** D1 tillader højst 100 bundne parametre pr. forespørgsel. */
const MAX_PARAMS = 100;

export async function getMeta(db: D1Database, key: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT value FROM meta WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function setMeta(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .bind(key, value)
    .run();
}

export async function upsertSpot(db: D1Database, records: readonly SpotRecord[]): Promise<number> {
  const perRow = 3;
  const chunk = Math.floor(MAX_PARAMS / perRow);
  const statements: D1PreparedStatement[] = [];
  for (let i = 0; i < records.length; i += chunk) {
    const part = records.slice(i, i + chunk);
    const sql =
      `INSERT INTO spot_prices (area, ts, price) VALUES ${part.map(() => '(?, ?, ?)').join(', ')} ` +
      'ON CONFLICT(area, ts) DO UPDATE SET price = excluded.price';
    statements.push(db.prepare(sql).bind(...part.flatMap((r) => [r.area, r.ts, r.price])));
  }
  if (statements.length) await db.batch(statements);
  return records.length;
}

/** Erstatter alle tarifrækker i én transaktion. */
export async function replaceTariffRows(db: D1Database, rows: readonly TariffRow[]): Promise<void> {
  const now = Date.now();
  const perRow = 8;
  const chunk = Math.floor(MAX_PARAMS / perRow);
  const statements: D1PreparedStatement[] = [db.prepare('DELETE FROM tariff_rows')];
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const sql =
      'INSERT OR REPLACE INTO tariff_rows (gln, code, valid_from, valid_to, note, resolution, prices, updated_at) VALUES ' +
      part.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    statements.push(
      db
        .prepare(sql)
        .bind(
          ...part.flatMap((r) => [
            r.gln,
            r.code,
            r.validFrom,
            r.validTo,
            r.note,
            r.resolution,
            JSON.stringify(r.prices),
            now,
          ]),
        ),
    );
  }
  await db.batch(statements);
}

/** Spotpriser i kr/kWh for [from, to). */
export async function getSpot(
  db: D1Database,
  area: PriceArea,
  from: number,
  to: number,
): Promise<SpotPoint[]> {
  const { results } = await db
    .prepare('SELECT ts, price FROM spot_prices WHERE area = ? AND ts >= ? AND ts < ? ORDER BY ts')
    .bind(area, from, to)
    .all<{ ts: number; price: number }>();
  return results.map((r) => ({ t: r.ts, price: mwhToKwh(r.price) }));
}

export async function getSpotBounds(
  db: D1Database,
  area: PriceArea,
): Promise<{ first: number | null; last: number | null }> {
  const row = await db
    .prepare('SELECT MIN(ts) AS first, MAX(ts) AS last FROM spot_prices WHERE area = ?')
    .bind(area)
    .first<{ first: number | null; last: number | null }>();
  return { first: row?.first ?? null, last: row?.last ?? null };
}

interface TariffDbRow {
  gln: string;
  code: string;
  valid_from: number;
  valid_to: number | null;
  note: string;
  resolution: string;
  prices: string;
}

function toTariffRow(r: TariffDbRow): TariffRow {
  return {
    gln: r.gln,
    code: r.code,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    note: r.note,
    resolution: r.resolution,
    prices: JSON.parse(r.prices) as (number | null)[],
  };
}

async function rowsFor(
  db: D1Database,
  gln: string,
  codes: readonly string[],
): Promise<TariffRow[]> {
  if (!gln || codes.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT * FROM tariff_rows WHERE gln = ? AND code IN (${codes.map(() => '?').join(', ')}) ORDER BY valid_from`,
    )
    .bind(gln, ...codes)
    .all<TariffDbRow>();
  return results.map(toTariffRow);
}

export async function getTariffs(
  db: D1Database,
  company: GridCompany | undefined,
): Promise<{ gridRows: TariffRow[]; energinetRows: TariffRow[] }> {
  const [gridRows, energinetRows] = await Promise.all([
    company ? rowsFor(db, company.gln, company.codes) : Promise.resolve([]),
    rowsFor(db, ENERGINET_GLN, Object.values(ENERGINET_CODES)),
  ]);
  return { gridRows, energinetRows };
}
