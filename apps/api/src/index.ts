/**
 * StrømNu Worker: API under /api/* og planlagte datajob.
 * Alle andre stier serveres som statiske filer (appen) af Cloudflare.
 */
import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { csrfProtection, securityHeaders } from './lib/security';
import { sessionMiddleware } from './lib/session';
import { priceRoutes } from './routes/prices';
import { authRoutes } from './routes/auth';
import { settingsRoutes } from './routes/settings';
import { pushRoutes } from './routes/push';
import { reminderRoutes } from './routes/reminders';
import { ensureTariffs, ingestSpot, ingestTariffs } from './jobs/ingest';
import { cleanup, resolveAutoReminders, sendDueReminders } from './jobs/reminders';

const app = new Hono<AppEnv>().basePath('/api');

app.use(securityHeaders);
app.use(csrfProtection);
app.use(sessionMiddleware);

app.get('/health', (c) => c.json({ ok: true }));
app.route('/', priceRoutes);
app.route('/', authRoutes);
app.route('/', settingsRoutes);
app.route('/', pushRoutes);
app.route('/', reminderRoutes);

app.notFound((c) => c.json({ error: 'not_found' }, 404));
app.onError((err, c) => {
  console.error('API-fejl', err);
  return c.json({ error: 'internal_error' }, 500);
});

async function runScheduled(cron: string, env: Env): Promise<void> {
  switch (cron) {
    case '* * * * *':
      await sendDueReminders(env);
      break;
    case '*/15 * * * *':
      await ensureTariffs(env);
      await ingestSpot(env);
      await resolveAutoReminders(env);
      break;
    case '30 3 * * *':
      await ingestTariffs(env);
      await cleanup(env);
      break;
    default:
      console.warn('Ukendt cron', cron);
  }
}

export default {
  fetch: app.fetch,
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      runScheduled(controller.cron, env).catch((err) => {
        console.error(`Job fejlede (${controller.cron})`, err);
        throw err;
      }),
    );
  },
} satisfies ExportedHandler<Env>;
