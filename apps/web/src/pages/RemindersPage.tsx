import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  addDays,
  cheapestWindows,
  dkDateKey,
  dkDayRange,
  dkLocalToUtc,
  floorToQuarter,
  MINUTE_MS,
  QUARTER_MS,
  windowAt,
  type CheapWindow,
} from '@stroemnu/core';
import { useAuth } from '../state/auth';
import { useSettings } from '../state/settings';
import { useNow, usePrices } from '../state/prices';
import { Locked } from '../components/Locked';
import { PushToggle } from '../components/PushToggle';
import { api } from '../lib/api';
import { formatDkTime, formatDuration, formatKr, formatWhen } from '../lib/format';
import { Link } from '../lib/router';

interface Reminder {
  id: string;
  title: string;
  duration_min: number;
  mode: 'fixed' | 'auto';
  start_at: number | null;
  window_end: number | null;
  notify_before_min: number;
  status: 'awaiting_prices' | 'scheduled' | 'sent' | 'failed';
}

const PRESETS = [
  { title: 'Opvaskemaskine', minutes: 120 },
  { title: 'Vaskemaskine', minutes: 120 },
  { title: 'Tørretumbler', minutes: 90 },
  { title: 'Elbil', minutes: 240 },
];
const DURATIONS = [30, 60, 90, 120, 180, 240, 360];
const NOTIFY_OPTIONS = [0, 5, 10, 15, 30, 60];

export function RemindersPage() {
  const { user, loading } = useAuth();
  const { location } = useSettings();
  const [reminders, setReminders] = useState<Reminder[]>([]);

  const load = useCallback(() => {
    api<{ reminders: Reminder[] }>('/reminders')
      .then((r) => setReminders(r.reminders))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (loading) return null;

  return (
    <>
      <section className="section">
        <h1 style={{ fontSize: 'var(--step-2)' }}>Påmindelser</h1>
        <ol className="steps">
          <li>Vælg hvad der skal køre, og hvor længe det tager.</li>
          <li>
            Vi viser de billigste starttidspunkter ud fra dine priser – eller venter på morgendagens
            priser og vælger selv det billigste.
          </li>
          <li>Du får en notifikation på telefonen, når det er tid til at tænde.</li>
        </ol>
        {!user && (
          <p className="notice small">
            Prøv det herunder. For at gemme en påmindelse og få besked skal du logge ind.
          </p>
        )}
        {!location && (
          <p className="notice">
            Vælg først dit postnummer på <Link to="/">forsiden</Link>, så vi kender dine priser.
          </p>
        )}
      </section>

      {user && (
        <section className="section">
          <PushToggle />
        </section>
      )}
      {location && (
        <section className="section" aria-labelledby="ny">
          <h2 id="ny">Ny påmindelse</h2>
          <ReminderForm onCreated={load} canSave={Boolean(user)} />
        </section>
      )}

      {user && (
        <>
          <section className="section" aria-labelledby="mine">
            <h2 id="mine">Dine påmindelser</h2>
            {reminders.length === 0 ? (
              <p className="muted">Du har ingen påmindelser endnu.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {reminders.map((r) => (
                  <li key={r.id} className="reminder">
                    <div>
                      <strong>{r.title}</strong>
                      <p className="small muted">{describe(r)}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-quiet btn-danger"
                      onClick={() =>
                        void api(`/reminders/${r.id}`, { method: 'DELETE' }).then(load)
                      }
                    >
                      Slet
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

function describe(r: Reminder): string {
  const dur = formatDuration(r.duration_min);
  switch (r.status) {
    case 'awaiting_prices':
      return `${dur}. Venter på morgendagens priser – vi finder den billigste tid og giver besked.`;
    case 'scheduled':
      return `${dur}, start ${formatWhen(r.start_at!)}. Besked ${r.notify_before_min ? `${r.notify_before_min} min før` : 'ved start'}.`;
    case 'sent':
      return `${dur}, startede ${formatWhen(r.start_at!)}. Besked sendt.`;
    case 'failed':
      return 'Priserne kom ikke i tide til at finde et tidspunkt.';
  }
}

type Choice = { mode: 'fixed'; startAt: number } | { mode: 'auto' } | null;

function ReminderForm({ onCreated, canSave }: { onCreated: () => void; canSave: boolean }) {
  const { location, settings } = useSettings();
  const { points } = usePrices(location);
  const now = useNow();
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(120);
  const [deadline, setDeadline] = useState('');
  const [notifyBefore, setNotifyBefore] = useState(settings.defaultNotifyBefore);
  const [choice, setChoice] = useState<Choice>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startFrom = floorToQuarter(now);
  const future = useMemo(() => points.filter((p) => p.t >= startFrom), [points, startFrom]);
  const lastEnd = future.length ? future.at(-1)!.t + QUARTER_MS : startFrom;

  /** Næste gang klokken er `deadline` efter nu (+ varighed). */
  const deadlineMs = useMemo(() => {
    if (!/^\d{2}:\d{2}$/.test(deadline)) return null;
    const today = dkDateKey(now);
    let t = dkLocalToUtc(`${today}T${deadline}`);
    if (t < now + duration * MINUTE_MS) t = dkLocalToUtc(`${addDays(today, 1)}T${deadline}`);
    return t;
  }, [deadline, now, duration]);

  const suggestions: CheapWindow[] = useMemo(
    () =>
      cheapestWindows(future, {
        durationMinutes: duration,
        count: 3,
        latestEnd: deadlineMs ?? undefined,
      }),
    [future, duration, deadlineMs],
  );
  const startNow = useMemo(
    () => windowAt(future, startFrom, duration),
    [future, startFrom, duration],
  );

  const allStarts = useMemo(
    () =>
      future
        .map((p) => windowAt(future, p.t, duration))
        .filter(
          (w): w is CheapWindow => w !== null && (deadlineMs === null || w.end <= deadlineMs),
        ),
    [future, duration, deadlineMs],
  );

  // Kan vi vente på morgendagens priser? (de kommer ca. kl. 13)
  const tomorrowEnd = dkDayRange(addDays(dkDateKey(now), 1)).end;
  const windowEnd = deadlineMs ?? tomorrowEnd;
  const canAuto = windowEnd > lastEnd && lastEnd < tomorrowEnd;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || !location || !choice || !title.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      await api('/reminders', {
        method: 'POST',
        json: {
          title: title.trim(),
          durationMin: duration,
          notifyBeforeMin: notifyBefore,
          area: location.area,
          gridCompanyId: location.gridCompanyId,
          ...(choice.mode === 'fixed'
            ? { mode: 'fixed', startAt: choice.startAt }
            : { mode: 'auto', windowStart: now, windowEnd }),
        },
      });
      setStatus(`Påmindelsen er gemt.`);
      setTitle('');
      setChoice(null);
      onCreated();
    } catch {
      setStatus('Påmindelsen kunne ikke gemmes. Prøv igen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="hvad">Hvad skal køre?</label>
        <input
          id="hvad"
          className="input"
          maxLength={60}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Fx Opvaskemaskine"
          required
        />
        <div className="row">
          {PRESETS.map((p) => (
            <button
              key={p.title}
              type="button"
              className="chip"
              aria-pressed={title === p.title}
              onClick={() => {
                setTitle(p.title);
                setDuration(p.minutes);
                setChoice(null);
              }}
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label" id="varighed">
          Hvor længe?
        </span>
        <div className="row" role="group" aria-labelledby="varighed">
          {DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              className="chip"
              aria-pressed={duration === m}
              onClick={() => {
                setDuration(m);
                setChoice(null);
              }}
            >
              {formatDuration(m)}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="senest">Skal være færdig senest (valgfrit)</label>
        <input
          id="senest"
          type="time"
          step={900}
          className="input"
          style={{ maxWidth: '10rem' }}
          value={deadline}
          onChange={(e) => {
            setDeadline(e.target.value);
            setChoice(null);
          }}
        />
      </div>

      <div className="stack" role="radiogroup" aria-label="Hvornår">
        <span className="field-label">Hvornår?</span>
        {suggestions.length === 0 && !canAuto && (
          <p className="muted">Der er ingen kendte priser i det tidsrum endnu.</p>
        )}
        {suggestions.map((w) => {
          const saving =
            startNow && startNow.averagePrice > 0
              ? Math.round((1 - w.averagePrice / startNow.averagePrice) * 100)
              : 0;
          return (
            <button
              key={w.start}
              type="button"
              role="radio"
              className="option"
              aria-checked={choice?.mode === 'fixed' && choice.startAt === w.start}
              onClick={() => setChoice({ mode: 'fixed', startAt: w.start })}
            >
              <span>
                <strong>Start {formatWhen(w.start, now)}</strong>
                <br />
                <span className="meta">
                  Færdig kl. {formatDkTime(w.end)}, {formatKr(w.averagePrice)} kr./kWh i snit
                  {saving > 0 ? `, ${saving} % billigere end nu` : ''}
                </span>
              </span>
            </button>
          );
        })}
        {canAuto && (
          <button
            type="button"
            role="radio"
            className="option"
            aria-checked={choice?.mode === 'auto'}
            onClick={() => setChoice({ mode: 'auto' })}
          >
            <span>
              <strong>Vælg automatisk, når morgendagens priser kommer</strong>
              <br />
              <span className="meta">
                Vi finder den billigste tid{' '}
                {deadlineMs ? `før kl. ${formatDkTime(deadlineMs)}` : 'frem til i morgen aften'} og
                giver besked ca. kl. 13.
              </span>
            </span>
          </button>
        )}
        {allStarts.length > 0 && (
          <div className="field">
            <label htmlFor="selv">Eller vælg selv</label>
            <select
              id="selv"
              className="input"
              value={
                choice?.mode === 'fixed' && !suggestions.some((s) => s.start === choice.startAt)
                  ? String(choice.startAt)
                  : ''
              }
              onChange={(e) =>
                e.target.value && setChoice({ mode: 'fixed', startAt: Number(e.target.value) })
              }
            >
              <option value="">Vælg starttidspunkt</option>
              {allStarts.map((w) => (
                <option key={w.start} value={w.start}>
                  {formatWhen(w.start, now)} ({formatKr(w.averagePrice)} kr./kWh)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor="foer">Giv besked</label>
        <select
          id="foer"
          className="input"
          style={{ maxWidth: '14rem' }}
          value={notifyBefore}
          onChange={(e) => setNotifyBefore(Number(e.target.value))}
        >
          {NOTIFY_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {m === 0 ? 'Når det er tid' : `${m} min før`}
            </option>
          ))}
        </select>
      </div>

      {canSave ? (
        <div className="row">
          <button className="btn btn-primary" disabled={busy || !choice || !title.trim()}>
            Gem påmindelse
          </button>
          {status && <p role="status">{status}</p>}
        </div>
      ) : (
        <Locked>Log ind for at gemme påmindelsen og få besked, når det er tid.</Locked>
      )}
    </form>
  );
}
