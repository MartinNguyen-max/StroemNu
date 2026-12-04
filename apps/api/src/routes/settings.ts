import { Hono } from 'hono';
import { parseSettings } from '@stroemnu/core';
import type { AppEnv } from '../env';
import { currentUser, requireUser } from '../lib/session';

export const settingsRoutes = new Hono<AppEnv>();

settingsRoutes.use('/settings', requireUser);

settingsRoutes.get('/settings', async (c) => {
  const row = await c.env.DB.prepare('SELECT data FROM settings WHERE user_id = ?')
    .bind(currentUser(c))
    .first<{ data: string }>();
  return c.json({ settings: row ? parseSettings(JSON.parse(row.data)) : null });
});

settingsRoutes.put('/settings', async (c) => {
  const body = await c.req.json().catch(() => null);
  const settings = parseSettings(body);
  await c.env.DB.prepare(
    'INSERT INTO settings (user_id, data, updated_at) VALUES (?, ?, ?) ' +
      'ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  )
    .bind(currentUser(c), JSON.stringify(settings), Date.now())
    .run();
  return c.json({ settings });
});
