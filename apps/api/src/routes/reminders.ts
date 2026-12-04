import { Hono } from 'hono';
import { findGridCompany, MINUTE_MS, QUARTER_MS } from '@stroemnu/core';
import type { AppEnv } from '../env';
import { randomId } from '../lib/crypto';
import { currentUser, requireUser } from '../lib/session';
import { resolveAutoReminders } from '../jobs/reminders';

export const reminderRoutes = new Hono<AppEnv>();
reminderRoutes.use('/reminders', requireUser);
reminderRoutes.use('/reminders/*', requireUser);

const MAX_ACTIVE = 20;
const MAX_WINDOW_MS = 48 * 60 * MINUTE_MS;

export interface ReminderInput {
  title: string;
  durationMin: number;
  notifyBeforeMin: number;
  area: 'DK1' | 'DK2';
  gridCompanyId: string | null;
  mode: 'fixed' | 'auto';
  startAt?: number;
  windowStart?: number;
  windowEnd?: number;
}

/** Validerer input. Returnerer en fejlkode eller det rensede input. */
export function parseReminderInput(body: unknown, now: number): ReminderInput | string {
  if (typeof body !== 'object' || body === null) return 'invalid_body';
  const o = body as Record<string, unknown>;
  const title = typeof o.title === 'string' ? o.title.trim() : '';
  if (title.length < 1 || title.length > 60) return 'invalid_title';
  const durationMin = Number(o.durationMin);
  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 24 * 60)
    return 'invalid_duration';
  const notifyBeforeMin = Number(o.notifyBeforeMin ?? 0);
  if (!Number.isInteger(notifyBeforeMin) || notifyBeforeMin < 0 || notifyBeforeMin > 240)
    return 'invalid_notify_before';
  if (o.area !== 'DK1' && o.area !== 'DK2') return 'invalid_area';
  const gridCompanyId =
    typeof o.gridCompanyId === 'string' && findGridCompany(o.gridCompanyId)
      ? o.gridCompanyId
      : null;
  const base = { title, durationMin, notifyBeforeMin, area: o.area, gridCompanyId } as const;

  if (o.mode === 'fixed') {
    const startAt = Number(o.startAt);
    if (!Number.isFinite(startAt) || startAt < now - QUARTER_MS || startAt > now + MAX_WINDOW_MS)
      return 'invalid_start';
    return { ...base, mode: 'fixed', startAt };
  }
  if (o.mode === 'auto') {
    const windowStart = Number(o.windowStart);
    const windowEnd = Number(o.windowEnd);
    if (!Number.isFinite(windowStart) || !Number.isFinite(windowEnd)) return 'invalid_window';
    if (
      windowEnd > now + MAX_WINDOW_MS ||
      windowEnd - Math.max(windowStart, now) < durationMin * MINUTE_MS
    ) {
      return 'invalid_window';
    }
    return { ...base, mode: 'auto', windowStart, windowEnd };
  }
  return 'invalid_mode';
}

reminderRoutes.get('/reminders', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, title, duration_min, mode, start_at, window_start, window_end, notify_before_min, notify_at, area, grid_company_id, status, created_at, sent_at ' +
      'FROM reminders WHERE user_id = ? ORDER BY COALESCE(start_at, window_start) DESC LIMIT 50',
  )
    .bind(currentUser(c))
    .all();
  return c.json({ reminders: results });
});

reminderRoutes.post('/reminders', async (c) => {
  const now = Date.now();
  const input = parseReminderInput(await c.req.json().catch(() => null), now);
  if (typeof input === 'string') return c.json({ error: input }, 400);
  const userId = currentUser(c);

  const active = await c.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM reminders WHERE user_id = ? AND status IN ('scheduled', 'awaiting_prices')",
  )
    .bind(userId)
    .first<{ n: number }>();
  if ((active?.n ?? 0) >= MAX_ACTIVE) return c.json({ error: 'too_many_reminders' }, 429);

  const id = randomId();
  const notifyAt =
    input.mode === 'fixed'
      ? Math.max(now, input.startAt! - input.notifyBeforeMin * MINUTE_MS)
      : null;
  await c.env.DB.prepare(
    'INSERT INTO reminders (id, user_id, title, duration_min, mode, start_at, window_start, window_end, notify_before_min, notify_at, area, grid_company_id, status, created_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      id,
      userId,
      input.title,
      input.durationMin,
      input.mode,
      input.startAt ?? null,
      input.windowStart ?? null,
      input.windowEnd ?? null,
      input.notifyBeforeMin,
      notifyAt,
      input.area,
      input.gridCompanyId,
      input.mode === 'fixed' ? 'scheduled' : 'awaiting_prices',
      now,
    )
    .run();

  // Kendes priserne allerede, vælges tidspunktet med det samme.
  if (input.mode === 'auto') c.executionCtx.waitUntil(resolveAutoReminders(c.env));
  return c.json({ id }, 201);
});

reminderRoutes.delete('/reminders/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), currentUser(c))
    .run();
  return c.json({ ok: true });
});
