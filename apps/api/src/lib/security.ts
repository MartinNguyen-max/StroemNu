import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';

/**
 * Beskyttelse mod CSRF: Ændrende kald skal komme fra appens egen origin og sende JSON.
 * Sammen med SameSite=Lax-cookies forhindrer det andre sider i at handle på brugerens vegne.
 */
export const csrfProtection: MiddlewareHandler<AppEnv> = async (c, next) => {
  const method = c.req.method;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
  const origin = c.req.header('origin');
  const allowed = new Set([c.env.APP_ORIGIN, new URL(c.req.url).origin]);
  if (!origin || !allowed.has(origin)) return c.json({ error: 'forbidden_origin' }, 403);
  const type = c.req.header('content-type') ?? '';
  if (method !== 'DELETE' && !type.startsWith('application/json')) {
    return c.json({ error: 'json_required' }, 415);
  }
  return next();
};

export const securityHeaders: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
};
