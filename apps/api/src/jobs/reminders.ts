/**
 * Påmindelser: vælger tidspunkt for "auto"-påmindelser når priserne kendes,
 * og sender push-notifikationer når det er tid. Se docs/05-paamindelser.md.
 */
import {
  cheapestWindows,
  computePrices,
  findGridCompany,
  formatDkTime,
  MINUTE_MS,
  type PriceArea,
} from '@stroemnu/core';
import type { Env } from '../env';
import { getSpot, getTariffs } from '../lib/repo';
import { sendToUser } from '../lib/push';

interface ReminderRow {
  id: string;
  user_id: string;
  title: string;
  duration_min: number;
  start_at: number | null;
  window_start: number | null;
  window_end: number | null;
  notify_before_min: number;
  area: PriceArea;
  grid_company_id: string | null;
}

/** Finder billigste start for påmindelser der venter på morgendagens priser. */
export async function resolveAutoReminders(env: Env, now = Date.now()): Promise<number> {
  const { results } = await env.DB.prepare(
    "SELECT * FROM reminders WHERE status = 'awaiting_prices' ORDER BY window_start LIMIT 50",
  ).all<ReminderRow>();
  let resolved = 0;
  for (const r of results) {
    if (r.window_start === null || r.window_end === null) continue;
    const earliest = Math.max(r.window_start, now);
    if (earliest + r.duration_min * MINUTE_MS > r.window_end) {
      await env.DB.prepare("UPDATE reminders SET status = 'failed' WHERE id = ?").bind(r.id).run();
      await sendToUser(env, r.user_id, {
        title: `${r.title}: ingen tid fundet`,
        body: 'Priserne kom ikke i tide til at finde et tidspunkt i dit vindue.',
        url: '/paamindelser',
        tag: r.id,
      });
      continue;
    }
    const spot = await getSpot(env.DB, r.area, earliest - 15 * MINUTE_MS, r.window_end);
    const last = spot.at(-1);
    if (!last || last.t + 15 * MINUTE_MS < r.window_end) continue; // priserne er ikke kommet endnu

    const tariffs = await getTariffs(
      env.DB,
      r.grid_company_id ? findGridCompany(r.grid_company_id) : undefined,
    );
    const prices = computePrices(spot, tariffs);
    const [best] = cheapestWindows(prices, {
      durationMinutes: r.duration_min,
      count: 1,
      earliestStart: earliest - (earliest % (15 * MINUTE_MS)),
      latestEnd: r.window_end,
    });
    if (!best) continue;

    const notifyAt = Math.max(now, best.start - r.notify_before_min * MINUTE_MS);
    await env.DB.prepare(
      "UPDATE reminders SET status = 'scheduled', start_at = ?, notify_at = ? WHERE id = ?",
    )
      .bind(best.start, notifyAt, r.id)
      .run();
    await sendToUser(env, r.user_id, {
      title: `${r.title}: billigste tid fundet`,
      body: `Start kl. ${formatDkTime(best.start)} – ca. ${formatKr(best.averagePrice)} pr. kWh. Vi minder dig om det.`,
      url: '/paamindelser',
      tag: `${r.id}-found`,
    });
    resolved++;
  }
  return resolved;
}

/** Sender notifikationer for påmindelser hvis tidspunkt er nået. */
export async function sendDueReminders(env: Env, now = Date.now()): Promise<number> {
  const { results } = await env.DB.prepare(
    "SELECT * FROM reminders WHERE status = 'scheduled' AND notify_at <= ? ORDER BY notify_at LIMIT 25",
  )
    .bind(now)
    .all<ReminderRow>();
  for (const r of results) {
    // Markér først, så en fejl ikke giver gentagne notifikationer.
    await env.DB.prepare("UPDATE reminders SET status = 'sent', sent_at = ? WHERE id = ?")
      .bind(now, r.id)
      .run();
    const start = r.start_at ?? now;
    const minutes = Math.round((start - now) / MINUTE_MS);
    await sendToUser(
      env,
      r.user_id,
      {
        title: minutes > 1 ? `${r.title} om ${minutes} min` : `Tid til: ${r.title}`,
        body:
          minutes > 1
            ? `Start kl. ${formatDkTime(start)}, når strømmen er billig.`
            : 'Start nu – strømmen er billig.',
        url: '/paamindelser',
        tag: r.id,
      },
      Math.max(60, Math.round((start + r.duration_min * MINUTE_MS - now) / 1000)),
    );
  }
  return results.length;
}

/** Rydder op i gamle påmindelser, sessioner og udfordringer. */
export async function cleanup(env: Env, now = Date.now()): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      "DELETE FROM reminders WHERE status IN ('sent', 'failed') AND created_at < ?",
    ).bind(now - 30 * 86_400_000),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM auth_challenges WHERE expires_at < ?').bind(now),
  ]);
}

function formatKr(value: number): string {
  return `${value.toFixed(2).replace('.', ',')} kr.`;
}
