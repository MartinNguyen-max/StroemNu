/**
 * Kontrol af vores prisberegning mod Strømligning.
 *
 * Henter vores spotpriser og tariffer fra StrømNu-API'et, beregner totalprisen med @stroemnu/core
 * og sammenligner kvarter for kvarter med Strømlignings /api/prices for samme netselskab.
 * Resultatet skrives til docs/validering/<dato>.md.
 *
 * Brug:  npm run validate:prices -- [--api http://127.0.0.1:8787] [--date 2026-12-04] [--companies konstant_c,radius_c]
 *
 * Strømligning tillader 15 kald pr. 15 minutter, så scriptet venter ~61 sekunder mellem kald.
 * Kontrollen er intern og vises ikke i appen (licens: CC BY-NC 4.0).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  computePrices,
  dkDateKey,
  dkDayRange,
  GRID_COMPANIES,
  type GridCompany,
  type TariffRow,
} from '@stroemnu/core';

const { values } = parseArgs({
  options: {
    api: { type: 'string', default: 'http://127.0.0.1:8787' },
    date: { type: 'string', default: dkDateKey(Date.now()) },
    companies: { type: 'string' },
    delay: { type: 'string', default: '61' },
    out: { type: 'string', default: 'docs/validering' },
  },
});

const TOLERANCE = 0.001; // 0,1 øre/kWh ekskl. moms

interface StromligningPrice {
  date: string;
  price: { value: number };
  details: {
    electricity: { value: number };
    distribution: { value: number };
    electricityTax: { value: number };
    transmission: { systemTariff: { value: number }; netTariff: { value: number } };
  };
}

interface Result {
  company: GridCompany;
  compared: number;
  maxDiffTotal: number;
  maxDiffGrid: number;
  maxDiffSpot: number;
  maxDiffEnerginet: number;
  error?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { 'user-agent': 'StroemNu-validering' } });
  if (!res.ok) throw new Error(`${res.status} ${await res.text().then((t) => t.slice(0, 120))}`);
  return (await res.json()) as T;
}

async function validate(company: GridCompany, date: string): Promise<Result> {
  const { start, end } = dkDayRange(date);
  const [spot, tariffs] = await Promise.all([
    json<{ points: [number, number][] }>(
      `${values.api}/api/spot?area=${company.area}&from=${start}&to=${end}`,
    ),
    json<{ gridRows: TariffRow[]; energinetRows: TariffRow[] }>(
      `${values.api}/api/tariffs?company=${company.id}`,
    ),
  ]);
  const ours = computePrices(
    spot.points.map(([t, price]) => ({ t, price })),
    tariffs,
  );
  const theirs = await json<{ prices: StromligningPrice[] }>(
    `https://stromligning.dk/api/prices?supplierId=${encodeURIComponent(company.id)}` +
      `&from=${new Date(start).toISOString()}&to=${new Date(end - 1).toISOString()}`,
  );
  const byTime = new Map(theirs.prices.map((p) => [Date.parse(p.date), p]));
  const result: Result = {
    company,
    compared: 0,
    maxDiffTotal: 0,
    maxDiffGrid: 0,
    maxDiffSpot: 0,
    maxDiffEnerginet: 0,
  };
  for (const p of ours) {
    const s = byTime.get(p.t);
    if (!s) continue;
    result.compared++;
    const d = s.details;
    result.maxDiffTotal = Math.max(result.maxDiffTotal, Math.abs(p.subtotal - s.price.value));
    result.maxDiffGrid = Math.max(
      result.maxDiffGrid,
      Math.abs(p.gridTariff - d.distribution.value),
    );
    result.maxDiffSpot = Math.max(result.maxDiffSpot, Math.abs(p.spot - d.electricity.value));
    const energinetOurs = p.systemTariff + p.transmissionTariff + p.electricityTax;
    const energinetTheirs =
      d.transmission.systemTariff.value + d.transmission.netTariff.value + d.electricityTax.value;
    result.maxDiffEnerginet = Math.max(
      result.maxDiffEnerginet,
      Math.abs(energinetOurs - energinetTheirs),
    );
  }
  return result;
}

const wanted = values.companies?.split(',');
const companies = GRID_COMPANIES.filter(
  (c) => c.status !== 'missing' && (!wanted || wanted.includes(c.id)),
);
const results: Result[] = [];

for (const [i, company] of companies.entries()) {
  if (i > 0) await sleep(Number(values.delay) * 1000);
  try {
    const r = await validate(company, values.date!);
    results.push(r);
    const ok = r.compared > 0 && r.maxDiffTotal <= TOLERANCE;
    console.log(
      `${ok ? 'OK ' : 'AFV'} ${company.id}: ${r.compared} kvarterer, maks. afvigelse ${(r.maxDiffTotal * 100).toFixed(3)} øre`,
    );
  } catch (err) {
    results.push({
      company,
      compared: 0,
      maxDiffTotal: NaN,
      maxDiffGrid: NaN,
      maxDiffSpot: NaN,
      maxDiffEnerginet: NaN,
      error: String(err),
    });
    console.log(`FEJL ${company.id}: ${String(err)}`);
  }
}

const ore = (v: number) => (Number.isFinite(v) ? (v * 100).toFixed(3) : '–');
const lines = [
  `# Kontrol af prisberegning – ${values.date}`,
  '',
  'Genereret af `npm run validate:prices`. Afvigelser i øre/kWh ekskl. moms (maksimum over døgnets kvarterer).',
  `Tolerance: ${ore(TOLERANCE)} øre. Kilde til sammenligning: Strømligning (https://stromligning.dk).`,
  '',
  '| Netselskab | Kvarterer | Total | Nettarif | Spot | Energinet + afgift | Resultat |',
  '|---|---|---|---|---|---|---|',
  ...results.map((r) => {
    const status = r.error
      ? `Fejl: ${r.error.slice(0, 60)}`
      : r.compared === 0
        ? 'Ingen data'
        : r.maxDiffTotal <= TOLERANCE
          ? 'OK'
          : 'Afviger';
    return `| ${r.company.name} (\`${r.company.id}\`) | ${r.compared} | ${ore(r.maxDiffTotal)} | ${ore(r.maxDiffGrid)} | ${ore(r.maxDiffSpot)} | ${ore(r.maxDiffEnerginet)} | ${status} |`;
  }),
  '',
];
await mkdir(values.out!, { recursive: true });
const file = `${values.out}/${values.date}.md`;
await writeFile(file, lines.join('\n'));
console.log(`Rapport skrevet til ${file}`);
