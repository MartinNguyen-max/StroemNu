import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { pushConfigured, sendToUser } from '../lib/push';
import { currentUser, requireUser } from '../lib/session';

export const pushRoutes = new Hono<AppEnv>();

pushRoutes.get('/push/key', (c) =>
  c.json({ publicKey: pushConfigured(c.env) ? c.env.VAPID_PUBLIC_KEY : null }),
);

pushRoutes.use('/push/subscriptions', requireUser);
pushRoutes.use('/push/test', requireUser);

interface SubscriptionBody {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

pushRoutes.post('/push/subscriptions', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as SubscriptionBody;
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint : '';
  const p256dh = typeof body.keys?.p256dh === 'string' ? body.keys.p256dh : '';
  const auth = typeof body.keys?.auth === 'string' ? body.keys.auth : '';
  if (
    !endpoint.startsWith('https://') ||
    endpoint.length > 2000 ||
    !p256dh ||
    !auth ||
    p256dh.length > 200 ||
    auth.length > 100
  ) {
    return c.json({ error: 'invalid_subscription' }, 400);
  }
  await c.env.DB.prepare(
    'INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?) ' +
      'ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth',
  )
    .bind(endpoint, currentUser(c), p256dh, auth, Date.now())
    .run();
  return c.json({ ok: true }, 201);
});

pushRoutes.delete('/push/subscriptions', async (c) => {
  const endpoint = c.req.query('endpoint') ?? '';
  await c.env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?')
    .bind(endpoint, currentUser(c))
    .run();
  return c.json({ ok: true });
});

pushRoutes.post('/push/test', async (c) => {
  if (!pushConfigured(c.env)) return c.json({ error: 'push_not_configured' }, 501);
  const delivered = await sendToUser(c.env, currentUser(c), {
    title: 'StrømNu',
    body: 'Notifikationer virker. Vi giver besked, når det er tid.',
    url: '/paamindelser',
    tag: 'test',
  });
  return c.json({ delivered });
});
