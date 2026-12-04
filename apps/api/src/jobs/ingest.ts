/**
 * Datajob: henter spotpriser og tariffer fra Energi Data Service og gemmer dem i D1.
 * Se docs/04-arkitektur.md (Cron-jobs).
 */
import { addDays, dkDateKey } from '@stroemnu/core';
import type { Env } from '../env';
import { fetchSpotPrices, fetchTariffRows } from '../sources/energiDataService';
import { getSpotBounds, replaceTariffRows, setMeta, upsertSpot } from '../lib/repo';

/** Hvor mange dages historik vi holder (bruges til sammenligning med 7/30 dage). */
export const HISTORY_DAYS = 60;
/** Dage der hentes bagud pr. kørsel under opfyldning af historik. */
const BACKFILL_DAYS_PER_RUN = 4;

export async function ingestSpot(
  env: Env,
  now = Date.now(),
): Promise<{ stored: number; backfilled: number }> {
  const today = dkDateKey(now);
  const records = await fetchSpotPrices(addDays(today, -1), addDays(today, 2));
  const stored = await upsertSpot(env.DB, records);

  // Opfyld historik lidt ad gangen, så hver kørsel holder sig inden for Workerens grænser.
  let backfilled = 0;
  const { first } = await getSpotBounds(env.DB, 'DK1');
  const target = addDays(today, -HISTORY_DAYS);
  const firstKey = first === null ? today : dkDateKey(first);
  if (firstKey > target) {
    const from =
      addDays(firstKey, -BACKFILL_DAYS_PER_RUN) < target
        ? target
        : addDays(firstKey, -BACKFILL_DAYS_PER_RUN);
    backfilled = await upsertSpot(env.DB, await fetchSpotPrices(from, firstKey));
  }

  // Slet data ældre end historikken + en uges buffer.
  const cutoff = Date.parse(`${addDays(today, -HISTORY_DAYS - 7)}T00:00:00Z`);
  await env.DB.prepare('DELETE FROM spot_prices WHERE ts < ?').bind(cutoff).run();

  await setMeta(env.DB, 'spot_ingested_at', String(now));
  return { stored, backfilled };
}

export async function ingestTariffs(env: Env, now = Date.now()): Promise<number> {
  // Rækker der starter langt tilbage men stadig gælder skal med, derfor 3 år.
  const rows = await fetchTariffRows(addDays(dkDateKey(now), -3 * 365));
  const keepFrom = now - (HISTORY_DAYS + 7) * 86_400_000;
  const relevant = rows.filter((r) => r.validTo === null || r.validTo > keepFrom);
  if (relevant.length === 0) throw new Error('Ingen tarifrækker modtaget – beholder de gamle');
  await replaceTariffRows(env.DB, relevant);
  await setMeta(env.DB, 'tariffs_ingested_at', String(now));
  return relevant.length;
}

/** Henter tariffer hvis vi ikke har nogen endnu (første kørsel). */
export async function ensureTariffs(env: Env): Promise<void> {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM tariff_rows').first<{ n: number }>();
  if (!row || row.n === 0) await ingestTariffs(env);
}
