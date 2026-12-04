import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push';
import type { Env } from '../env';

export interface NotificationPayload {
  title: string;
  body: string;
  /** Sti i appen der åbnes ved tryk. */
  url?: string;
  tag?: string;
}

export function pushConfigured(env: Env): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

/** Sender én notifikation. Returnerer HTTP-status fra push-tjenesten. */
export async function sendPush(
  env: Env,
  subscription: PushSubscription,
  payload: NotificationPayload,
  ttlSeconds = 3600,
): Promise<number> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) throw new Error('VAPID-nøgler mangler');
  const request = await buildPushPayload(
    { data: { ...payload }, options: { ttl: ttlSeconds, urgency: 'high' } },
    subscription,
    {
      subject: env.VAPID_SUBJECT || env.APP_ORIGIN,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
  );
  const res = await fetch(subscription.endpoint, request);
  return res.status;
}

interface SubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Sender til alle brugerens enheder. Abonnementer der er udløbet (404/410) slettes.
 * Returnerer antal enheder der modtog beskeden.
 */
export async function sendToUser(
  env: Env,
  userId: string,
  payload: NotificationPayload,
  ttlSeconds?: number,
): Promise<number> {
  const { results } = await env.DB.prepare(
    'SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?',
  )
    .bind(userId)
    .all<SubscriptionRow>();
  let delivered = 0;
  for (const s of results) {
    try {
      const status = await sendPush(
        env,
        { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        ttlSeconds,
      );
      if (status === 404 || status === 410) {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?')
          .bind(s.endpoint)
          .run();
      } else if (status >= 200 && status < 300) {
        delivered++;
      } else {
        console.warn('Push fejlede', status);
      }
    } catch (err) {
      console.error('Push-fejl', err);
    }
  }
  return delivered;
}
