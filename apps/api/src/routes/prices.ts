import { Hono } from 'hono';
import { findGridCompany, GRID_COMPANIES, type PriceArea } from '@stroemnu/core';
import type { AppEnv } from '../env';
import { getMeta, getSpot, getTariffs } from '../lib/repo';
import { findGridCompaniesByPostalCode } from '../sources/stromligning';
import { searchAddresses } from '../sources/addressSearch';
import { SourceError } from '../sources/http';

const MAX_RANGE_MS = 62 * 86_400_000;
const POSTAL_CACHE_MS = 30 * 86_400_000;

export const priceRoutes = new Hono<AppEnv>();

function parseArea(value: string | undefined): PriceArea | null {
  return value === 'DK1' || value === 'DK2' ? value : null;
}

/** Spotpriser i kr/kWh ekskl. moms som [tidspunkt, pris]-par. */
priceRoutes.get('/spot', async (c) => {
  const area = parseArea(c.req.query('area'));
  const from = Number(c.req.query('from'));
  const to = Number(c.req.query('to'));
  if (
    !area ||
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    to <= from ||
    to - from > MAX_RANGE_MS
  ) {
    return c.json({ error: 'invalid_query' }, 400);
  }
  const points = await getSpot(c.env.DB, area, from, to);
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ area, unit: 'kr/kWh', points: points.map((p) => [p.t, round6(p.price)]) });
});

priceRoutes.get('/grid-companies', (c) => {
  c.header('Cache-Control', 'public, max-age=86400');
  return c.json({
    companies: GRID_COMPANIES.map(({ id, name, area, status }) => ({ id, name, area, status })),
  });
});

/** Tariffer for ét netselskab plus Energinets tariffer og elafgift. */
priceRoutes.get('/tariffs', async (c) => {
  const id = c.req.query('company');
  const company = id ? findGridCompany(id) : undefined;
  if (id && !company) return c.json({ error: 'unknown_company' }, 404);
  const tariffs = await getTariffs(c.env.DB, company);
  c.header('Cache-Control', 'public, max-age=3600');
  return c.json({
    company: company
      ? { id: company.id, name: company.name, area: company.area, status: company.status }
      : null,
    ...tariffs,
  });
});

/** Netselskaber der dækker et postnummer, største andel først. */
priceRoutes.get('/grid-lookup', async (c) => {
  const postalCode = c.req.query('postalCode') ?? '';
  if (!/^\d{4}$/.test(postalCode)) return c.json({ error: 'invalid_postal_code' }, 400);

  const cached = await c.env.DB.prepare(
    'SELECT data, fetched_at FROM postal_lookup WHERE postal_code = ?',
  )
    .bind(postalCode)
    .first<{ data: string; fetched_at: number }>();
  let candidates: { id: string; share: number }[];
  if (cached && Date.now() - cached.fetched_at < POSTAL_CACHE_MS) {
    candidates = JSON.parse(cached.data) as typeof candidates;
  } else {
    try {
      candidates = await findGridCompaniesByPostalCode(postalCode, c.env.STROMLIGNING_API_KEY);
    } catch (err) {
      if (err instanceof SourceError && err.status === 404) candidates = [];
      else if (cached) candidates = JSON.parse(cached.data) as typeof candidates;
      else throw err;
    }
    await c.env.DB.prepare(
      'INSERT INTO postal_lookup (postal_code, data, fetched_at) VALUES (?, ?, ?) ' +
        'ON CONFLICT(postal_code) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at',
    )
      .bind(postalCode, JSON.stringify(candidates), Date.now())
      .run();
  }

  const result = candidates.flatMap((cand) => {
    const company = findGridCompany(cand.id);
    return company
      ? [
          {
            id: company.id,
            name: company.name,
            area: company.area,
            status: company.status,
            share: cand.share,
          },
        ]
      : [];
  });
  c.header('Cache-Control', 'public, max-age=86400');
  return c.json({ postalCode, candidates: result, source: 'Strømligning' });
});

/** Adressesøgning (kræver DATAFORSYNINGEN_TOKEN). Svarer 501 hvis ikke sat op. */
priceRoutes.get('/address-search', async (c) => {
  const q = (c.req.query('q') ?? '').trim();
  if (!c.env.DATAFORSYNINGEN_TOKEN) return c.json({ error: 'not_configured' }, 501);
  if (q.length < 3 || q.length > 100) return c.json({ suggestions: [] });
  const suggestions = await searchAddresses(q, c.env.DATAFORSYNINGEN_TOKEN);
  return c.json({ suggestions });
});

/** Hvornår data sidst blev opdateret. */
priceRoutes.get('/status', async (c) => {
  const [spot, tariffs] = await Promise.all([
    getMeta(c.env.DB, 'spot_ingested_at'),
    getMeta(c.env.DB, 'tariffs_ingested_at'),
  ]);
  const last = await c.env.DB.prepare('SELECT MAX(ts) AS last FROM spot_prices').first<{
    last: number | null;
  }>();
  return c.json({
    spotIngestedAt: spot ? Number(spot) : null,
    tariffsIngestedAt: tariffs ? Number(tariffs) : null,
    pricesUntil: last?.last ?? null,
    features: { addressSearch: Boolean(c.env.DATAFORSYNINGEN_TOKEN) },
  });
});

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}
