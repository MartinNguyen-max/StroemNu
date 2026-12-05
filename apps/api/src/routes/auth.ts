/**
 * Login med passkey (WebAuthn), e-mail og adgangskode, og Google (OpenID Connect).
 * Vi gemmer ingen navne. E-mail gemmes kun for brugere der vælger e-mail-login. Se docs/11-login.md.
 */
import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { AppEnv } from '../env';
import { fromBase64Url, randomId, randomToken, sha256Base64Url, toBase64Url } from '../lib/crypto';
import { endSession, startSession } from '../lib/session';
import {
  hashPassword,
  normalizeEmail,
  PBKDF2_ITERATIONS,
  validPassword,
  verifyPassword,
} from '../lib/password';

export const authRoutes = new Hono<AppEnv>();

const CHALLENGE_TTL_MS = 5 * 60_000;
const GOOGLE_COOKIE = 'sn_google';

function googleConfigured(c: Context<AppEnv>): boolean {
  return Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET);
}

async function saveChallenge(
  c: Context<AppEnv>,
  kind: string,
  value: string,
  userId: string | null,
): Promise<string> {
  const id = randomId();
  await c.env.DB.prepare(
    'INSERT INTO auth_challenges (id, kind, value, user_id, expires_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, kind, value, userId, Date.now() + CHALLENGE_TTL_MS)
    .run();
  return id;
}

/** Henter og sletter en udfordring (kan kun bruges én gang). */
async function takeChallenge(c: Context<AppEnv>, id: unknown, kind: string) {
  if (typeof id !== 'string') return null;
  const row = await c.env.DB.prepare(
    'SELECT value, user_id, expires_at FROM auth_challenges WHERE id = ? AND kind = ?',
  )
    .bind(id, kind)
    .first<{ value: string; user_id: string | null; expires_at: number }>();
  await c.env.DB.prepare('DELETE FROM auth_challenges WHERE id = ?').bind(id).run();
  if (!row || row.expires_at < Date.now()) return null;
  return row;
}

async function createUser(c: Context<AppEnv>, id: string = randomId()): Promise<string> {
  await c.env.DB.prepare('INSERT INTO users (id, created_at) VALUES (?, ?)')
    .bind(id, Date.now())
    .run();
  return id;
}

authRoutes.get('/auth/me', async (c) => {
  const userId = c.get('userId');
  const providers = { passkey: true, password: true, google: googleConfigured(c) };
  if (!userId) return c.json({ user: null, providers });
  const [user, passkeys, google, password] = await Promise.all([
    c.env.DB.prepare('SELECT created_at FROM users WHERE id = ?')
      .bind(userId)
      .first<{ created_at: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) AS n FROM passkeys WHERE user_id = ?')
      .bind(userId)
      .first<{ n: number }>(),
    c.env.DB.prepare(
      "SELECT COUNT(*) AS n FROM oauth_accounts WHERE user_id = ? AND provider = 'google'",
    )
      .bind(userId)
      .first<{ n: number }>(),
    c.env.DB.prepare('SELECT email FROM password_accounts WHERE user_id = ?')
      .bind(userId)
      .first<{ email: string }>(),
  ]);
  if (!user) return c.json({ user: null, providers });
  return c.json({
    user: {
      createdAt: user.created_at,
      passkeys: passkeys?.n ?? 0,
      google: (google?.n ?? 0) > 0,
      email: password?.email ?? null,
    },
    providers,
  });
});

// ---------- Passkey: opret (ny bruger, eller tilføj til indlogget bruger) ----------

authRoutes.post('/auth/passkey/register/options', async (c) => {
  const existingUser = c.get('userId');
  const userId = existingUser ?? randomId();
  const { results } = existingUser
    ? await c.env.DB.prepare('SELECT id, transports FROM passkeys WHERE user_id = ?')
        .bind(userId)
        .all<{ id: string; transports: string | null }>()
    : { results: [] as { id: string; transports: string | null }[] };

  const options = await generateRegistrationOptions({
    rpName: c.env.RP_NAME,
    rpID: c.env.RP_ID,
    userName: 'StrømNu',
    userDisplayName: 'StrømNu-bruger',
    userID: new Uint8Array(new TextEncoder().encode(userId)),
    attestationType: 'none',
    excludeCredentials: results.map((r) => ({
      id: r.id,
      transports: r.transports ? (JSON.parse(r.transports) as string[]) : undefined,
    })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  const challengeId = await saveChallenge(
    c,
    existingUser ? 'passkey-add' : 'passkey-register',
    options.challenge,
    userId,
  );
  return c.json({ challengeId, options });
});

authRoutes.post('/auth/passkey/register/verify', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    challengeId?: unknown;
    response?: RegistrationResponseJSON;
  };
  const existingUser = c.get('userId');
  const challenge = await takeChallenge(
    c,
    body.challengeId,
    existingUser ? 'passkey-add' : 'passkey-register',
  );
  if (!challenge?.user_id || !body.response) return c.json({ error: 'invalid_challenge' }, 400);
  if (existingUser && challenge.user_id !== existingUser)
    return c.json({ error: 'invalid_challenge' }, 400);

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: challenge.value,
      expectedOrigin: c.env.APP_ORIGIN,
      expectedRPID: c.env.RP_ID,
      requireUserVerification: false,
    });
  } catch (err) {
    console.warn('Passkey-registrering afvist', err);
    return c.json({ error: 'verification_failed' }, 400);
  }
  if (!verification.verified) return c.json({ error: 'verification_failed' }, 400);

  const cred = verification.registrationInfo.credential;
  const userId = existingUser ?? (await createUser(c, challenge.user_id));
  await c.env.DB.prepare(
    'INSERT INTO passkeys (id, user_id, public_key, counter, transports, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(
      cred.id,
      userId,
      toBase64Url(cred.publicKey),
      cred.counter,
      JSON.stringify(cred.transports ?? []),
      Date.now(),
    )
    .run();
  if (!existingUser) await startSession(c, userId);
  return c.json({ ok: true });
});

// ---------- Passkey: log ind ----------

authRoutes.post('/auth/passkey/login/options', async (c) => {
  const options = await generateAuthenticationOptions({
    rpID: c.env.RP_ID,
    userVerification: 'preferred',
  });
  const challengeId = await saveChallenge(c, 'passkey-login', options.challenge, null);
  return c.json({ challengeId, options });
});

authRoutes.post('/auth/passkey/login/verify', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    challengeId?: unknown;
    response?: AuthenticationResponseJSON;
  };
  const challenge = await takeChallenge(c, body.challengeId, 'passkey-login');
  if (!challenge || !body.response?.id) return c.json({ error: 'invalid_challenge' }, 400);

  const passkey = await c.env.DB.prepare(
    'SELECT id, user_id, public_key, counter, transports FROM passkeys WHERE id = ?',
  )
    .bind(body.response.id)
    .first<{
      id: string;
      user_id: string;
      public_key: string;
      counter: number;
      transports: string | null;
    }>();
  if (!passkey) return c.json({ error: 'unknown_passkey' }, 400);

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challenge.value,
      expectedOrigin: c.env.APP_ORIGIN,
      expectedRPID: c.env.RP_ID,
      requireUserVerification: false,
      credential: {
        id: passkey.id,
        publicKey: fromBase64Url(passkey.public_key),
        counter: passkey.counter,
        transports: passkey.transports ? (JSON.parse(passkey.transports) as string[]) : undefined,
      },
    });
  } catch (err) {
    console.warn('Passkey-login afvist', err);
    return c.json({ error: 'verification_failed' }, 400);
  }
  if (!verification.verified) return c.json({ error: 'verification_failed' }, 400);

  await c.env.DB.prepare('UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?')
    .bind(verification.authenticationInfo.newCounter, Date.now(), passkey.id)
    .run();
  await startSession(c, passkey.user_id);
  return c.json({ ok: true });
});

// ---------- E-mail og adgangskode ----------

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;

/** Opret konto – eller tilføj e-mail-login til den konto man er logget ind på. */
authRoutes.post('/auth/password/register', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
  const email = normalizeEmail(body.email);
  if (!email) return c.json({ error: 'invalid_email' }, 400);
  if (!validPassword(body.password)) return c.json({ error: 'invalid_password' }, 400);

  const taken = await c.env.DB.prepare('SELECT 1 AS x FROM password_accounts WHERE email = ?')
    .bind(email)
    .first();
  if (taken) return c.json({ error: 'email_taken' }, 409);

  const existingUser = c.get('userId');
  if (existingUser) {
    const has = await c.env.DB.prepare('SELECT 1 AS x FROM password_accounts WHERE user_id = ?')
      .bind(existingUser)
      .first();
    if (has) return c.json({ error: 'already_has_password' }, 409);
  }

  const stored = await hashPassword(body.password);
  const userId = existingUser ?? (await createUser(c));
  await c.env.DB.prepare(
    'INSERT INTO password_accounts (email, user_id, password_hash, salt, iterations, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(email, userId, stored.hash, stored.salt, stored.iterations, Date.now())
    .run();
  if (!existingUser) await startSession(c, userId);
  return c.json({ ok: true });
});

authRoutes.post('/auth/password/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
  const email = normalizeEmail(body.email);
  if (!email || typeof body.password !== 'string' || body.password.length > 200)
    return c.json({ error: 'wrong_credentials' }, 400);

  const account = await c.env.DB.prepare(
    'SELECT user_id, password_hash, salt, iterations, failed_attempts, locked_until FROM password_accounts WHERE email = ?',
  )
    .bind(email)
    .first<{
      user_id: string;
      password_hash: string;
      salt: string;
      iterations: number;
      failed_attempts: number;
      locked_until: number | null;
    }>();

  if (!account) {
    // Brug samme tid som ved et rigtigt tjek, så svartiden ikke afslører om e-mailen findes.
    await hashPassword(body.password, undefined, PBKDF2_ITERATIONS);
    return c.json({ error: 'wrong_credentials' }, 400);
  }
  if (account.locked_until && account.locked_until > Date.now())
    return c.json({ error: 'locked' }, 429);

  const ok = await verifyPassword(body.password, {
    hash: account.password_hash,
    salt: account.salt,
    iterations: account.iterations,
  });
  if (!ok) {
    const failed = account.failed_attempts + 1;
    const lock = failed >= MAX_FAILED_ATTEMPTS;
    await c.env.DB.prepare(
      'UPDATE password_accounts SET failed_attempts = ?, locked_until = ? WHERE email = ?',
    )
      .bind(lock ? 0 : failed, lock ? Date.now() + LOCK_MS : null, email)
      .run();
    return c.json({ error: lock ? 'locked' : 'wrong_credentials' }, lock ? 429 : 400);
  }

  await c.env.DB.prepare(
    'UPDATE password_accounts SET failed_attempts = 0, locked_until = NULL WHERE email = ?',
  )
    .bind(email)
    .run();
  await startSession(c, account.user_id);
  return c.json({ ok: true });
});

// ---------- Google (OpenID Connect, authorization code + PKCE) ----------

authRoutes.get('/auth/google/start', async (c) => {
  if (!googleConfigured(c)) return c.redirect('/indstillinger?login=google_not_configured');
  const state = randomToken(16);
  const verifier = randomToken(32);
  const challengeId = await saveChallenge(
    c,
    'google',
    JSON.stringify({ state, verifier }),
    c.get('userId'),
  );
  setCookie(c, GOOGLE_COOKIE, challengeId, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/api/auth/google',
    maxAge: 600,
  });
  const params = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${c.env.APP_ORIGIN}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid',
    state,
    code_challenge: await sha256Base64Url(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

authRoutes.get('/auth/google/callback', async (c) => {
  const fail = (reason: string) => c.redirect(`/indstillinger?login=${reason}`);
  const challengeId = getCookie(c, GOOGLE_COOKIE);
  deleteCookie(c, GOOGLE_COOKIE, { path: '/api/auth/google' });
  const challenge = await takeChallenge(c, challengeId, 'google');
  if (!challenge || !googleConfigured(c)) return fail('expired');
  const { state, verifier } = JSON.parse(challenge.value) as { state: string; verifier: string };
  if (c.req.query('state') !== state) return fail('invalid_state');
  const code = c.req.query('code');
  if (!code) return fail('cancelled');

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID!,
      client_secret: c.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${c.env.APP_ORIGIN}/api/auth/google/callback`,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  if (!tokenRes.ok) return fail('token_error');
  const { id_token: idToken } = (await tokenRes.json()) as { id_token?: string };
  // id_token kommer direkte fra Googles token-endpoint over TLS, så indholdet kan læses uden signaturtjek
  // (OpenID Connect Core 3.1.3.7). Vi tjekker udsteder, modtager og udløb.
  const claims = idToken ? decodeJwtPayload(idToken) : null;
  if (
    !claims ||
    typeof claims.sub !== 'string' ||
    claims.aud !== c.env.GOOGLE_CLIENT_ID ||
    !['https://accounts.google.com', 'accounts.google.com'].includes(String(claims.iss)) ||
    typeof claims.exp !== 'number' ||
    claims.exp * 1000 < Date.now()
  ) {
    return fail('invalid_token');
  }

  const existing = await c.env.DB.prepare(
    "SELECT user_id FROM oauth_accounts WHERE provider = 'google' AND subject = ?",
  )
    .bind(claims.sub)
    .first<{ user_id: string }>();
  let userId = existing?.user_id;
  if (!userId) {
    userId = challenge.user_id ?? (await createUser(c));
    await c.env.DB.prepare(
      "INSERT INTO oauth_accounts (provider, subject, user_id, created_at) VALUES ('google', ?, ?, ?)",
    )
      .bind(claims.sub, userId, Date.now())
      .run();
  }
  if (c.get('userId') !== userId) await startSession(c, userId);
  return c.redirect('/indstillinger?login=ok');
});

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64Url(part))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// ---------- Log ud og slet konto ----------

authRoutes.post('/auth/logout', async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

authRoutes.delete('/account', async (c) => {
  const userId = c.get('userId');
  if (!userId) return c.json({ error: 'login_required' }, 401);
  // Slet alt om brugeren (børnetabeller først). Fremmednøgler med ON DELETE CASCADE er en ekstra sikkerhed.
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM reminders WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM settings WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM passkeys WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM oauth_accounts WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM password_accounts WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
  await endSession(c);
  return c.json({ ok: true });
});
