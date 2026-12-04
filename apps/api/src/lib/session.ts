import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppEnv } from '../env';
import { randomToken, sha256Hex } from './crypto';

export const SESSION_COOKIE = 'sn_session';
const SESSION_DAYS = 180;

function isSecure(c: Context<AppEnv>): boolean {
  return new URL(c.req.url).protocol === 'https:';
}

/** Opretter en session for brugeren og sætter en HttpOnly-cookie. */
export async function startSession(c: Context<AppEnv>, userId: string): Promise<void> {
  const token = randomToken();
  const now = Date.now();
  const expires = now + SESSION_DAYS * 86_400_000;
  await c.env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  )
    .bind(await sha256Hex(token), userId, now, expires)
    .run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isSecure(c),
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  });
  c.set('userId', userId);
}

export async function endSession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token)
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
      .bind(await sha256Hex(token))
      .run();
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: isSecure(c) });
  c.set('userId', null);
}

/** Læser sessionen (hvis nogen) og sætter `userId`. */
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('userId', null);
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const row = await c.env.DB.prepare(
      'SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
    )
      .bind(await sha256Hex(token), Date.now())
      .first<{ user_id: string }>();
    if (row) c.set('userId', row.user_id);
  }
  await next();
};

/** Kræver login. Svarer 401 ellers. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('userId')) return c.json({ error: 'login_required' }, 401);
  await next();
};

/** Bruger-id efter `requireUser`. */
export function currentUser(c: Context<AppEnv>): string {
  const id = c.get('userId');
  if (!id) throw new Error('Ingen bruger');
  return id;
}
