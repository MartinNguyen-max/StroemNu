import { useMemo, useState } from 'react';
import {
  addDays,
  cheapestWindows,
  compareToHistory,
  DAY_MS,
  dkDateKey,
  dkDayRange,
  floorToQuarter,
  HOUR_MS,
  levelsWithin,
  QUARTER_MS,
  toHourly,
  type ComparePeriod,
  type PricePoint,
  type Resolution,
} from '@stroemnu/core';
import { useSettings } from '../state/settings';
import { HISTORY_DAYS, useNow, usePrices } from '../state/prices';
import { LocationSetup } from '../components/LocationSetup';
import { PriceChart } from '../components/PriceChart';
import { HourList } from '../components/HourList';
import { formatDay, formatInterval, formatKr, formatWhen, LEVEL_TEXT } from '../lib/format';
import { Link } from '../lib/router';

export function PricesPage() {
  const { location, setLocation, settings } = useSettings();

  if (!location) {
    return (
      <section className="section">
        <h1 style={{ fontSize: 'var(--step-2)' }}>Hvornår er strømmen billig?</h1>
        <p className="muted">
          Se elprisen time for time med nettarif, afgifter og moms. Gratis, uden reklamer og uden
          konto.
        </p>
        <LocationSetup onDone={setLocation} />
      </section>
    );
  }
  return (
    <Prices
      key={`${location.postalCode}-${location.gridCompanyId}-${settings.resolution}-${settings.comparePeriod}`}
      defaultResolution={settings.resolution}
      defaultPeriod={settings.comparePeriod}
    />
  );
}

function Prices({
  defaultResolution,
  defaultPeriod,
}: {
  defaultResolution: Resolution;
  defaultPeriod: ComparePeriod;
}) {
  const { location, settings } = useSettings();
  const { points, loading, error, missingGridTariff } = usePrices(location);
  const now = useNow(30_000);
  const today = dkDateKey(now);
  const [resolution, setResolution] = useState<Resolution>(defaultResolution);
  const [period, setPeriod] = useState<ComparePeriod>(defaultPeriod);
  const [day, setDay] = useState(today);
  const [selected, setSelected] = useState<number | null>(null);

  const stepMs = resolution === 'hour' ? HOUR_MS : QUARTER_MS;
  const view = (list: PricePoint[]) => (resolution === 'hour' ? toHourly(list) : list);

  const lastDay = points.length ? dkDateKey(points.at(-1)!.t) : today;
  const firstDay = addDays(today, -(HISTORY_DAYS - 1));

  const dayPoints = useMemo(() => {
    const { start, end } = dkDayRange(day);
    return view(points.filter((p) => p.t >= start && p.t < end));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, day, resolution]);
  const dayLevels = useMemo(() => levelsWithin(dayPoints.map((p) => p.total)), [dayPoints]);

  const current = useMemo(() => {
    // Hele den aktuelle time/kvarter (ikke kun de kvarterer der er gået).
    const start = Math.floor(now / stepMs) * stepMs;
    const list = view(points.filter((p) => p.t >= start && p.t < start + stepMs));
    return list.find((p) => p.t <= now && now < p.t + stepMs) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, now, resolution]);

  const comparison = useMemo(() => {
    if (!current) return null;
    const history = view(points.filter((p) => p.t >= now - period * DAY_MS && p.t < current.t)).map(
      (p) => p.total,
    );
    return compareToHistory(current.total, history);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, current, period, resolution]);

  const nextCheap = useMemo(() => {
    const future = points.filter((p) => p.t >= floorToQuarter(now));
    return cheapestWindows(future, { durationMinutes: 60, count: 1 })[0] ?? null;
  }, [points, now]);

  if (loading && points.length === 0)
    return <div className="skeleton" aria-label="Henter priser" />;
  if (error && points.length === 0) {
    return (
      <p className="error">
        Priserne kunne ikke hentes. Tjek din forbindelse – vi prøver igen om lidt.
      </p>
    );
  }

  const dayLabel =
    day === today
      ? 'I dag'
      : day === addDays(today, 1)
        ? 'I morgen'
        : day === addDays(today, -1)
          ? 'I går'
          : formatDay(dkDayRange(day).start);
  const tomorrowMissing = day === today && lastDay === today;
  const sel = selected !== null ? dayPoints[selected] : null;

  return (
    <>
      {current && (
        <section className="now" aria-live="polite">
          <p className="now-when">Lige nu, kl. {formatInterval(current.t, current.t + stepMs)}</p>
          <p className="now-price">
            {formatKr(current.total)}
            <span className="now-unit">kr./kWh</span>
          </p>
          {comparison && (
            <p>
              <span className={`now-level level-${comparison.level}`}>
                {LEVEL_TEXT[comparison.level]}
              </span>{' '}
              <span className="muted">
                {Math.abs(comparison.diffPercent) < 1
                  ? `som gennemsnittet for de sidste ${period} dage`
                  : `${Math.abs(Math.round(comparison.diffPercent))} % ${comparison.diffPercent < 0 ? 'under' : 'over'} gennemsnittet for de sidste ${period} dage`}
              </span>
            </p>
          )}
          <div className="row" style={{ marginTop: '0.25rem' }}>
            <span className="small muted">Sammenlign med</span>
            <div className="segmented" role="group" aria-label="Sammenligningsperiode">
              {([7, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={period === d}
                  onClick={() => setPeriod(d)}
                >
                  {d} dage
                </button>
              ))}
            </div>
          </div>
          {nextCheap && nextCheap.start > now - QUARTER_MS && (
            <p className="next-cheap">
              Billigste time herfra: <strong>{formatWhen(nextCheap.start, now)}</strong>,{' '}
              {formatKr(nextCheap.averagePrice)} kr./kWh.{' '}
              <Link to="/paamindelser">Få en påmindelse</Link>
            </p>
          )}
        </section>
      )}

      <section className="section" aria-labelledby="dag">
        <div className="chart-head">
          <div className="daynav">
            <button
              type="button"
              className="btn btn-quiet"
              aria-label="Forrige dag"
              disabled={day <= firstDay}
              onClick={() => {
                setDay(addDays(day, -1));
                setSelected(null);
              }}
            >
              ‹
            </button>
            <h2 id="dag">{dayLabel}</h2>
            <button
              type="button"
              className="btn btn-quiet"
              aria-label="Næste dag"
              disabled={day >= lastDay}
              onClick={() => {
                setDay(addDays(day, 1));
                setSelected(null);
              }}
            >
              ›
            </button>
          </div>
          <div className="segmented" role="group" aria-label="Opløsning">
            <button
              type="button"
              aria-pressed={resolution === 'hour'}
              onClick={() => {
                setResolution('hour');
                setSelected(null);
              }}
            >
              Time
            </button>
            <button
              type="button"
              aria-pressed={resolution === 'quarter'}
              onClick={() => {
                setResolution('quarter');
                setSelected(null);
              }}
            >
              Kvarter
            </button>
          </div>
        </div>

        <p className="selected" aria-live="polite">
          {sel ? (
            <>
              Kl. {formatInterval(sel.t, sel.t + stepMs)}:{' '}
              <strong>{formatKr(sel.total)} kr./kWh</strong>
            </>
          ) : (
            'Tryk på en søjle for at se prisen.'
          )}
        </p>

        <PriceChart
          points={dayPoints}
          levels={dayLevels}
          stepMs={stepMs}
          now={now}
          chartType={settings.chartType}
          selected={selected}
          onSelect={setSelected}
        />

        {tomorrowMissing && (
          <p className="notice small">Morgendagens priser kommer normalt omkring kl. 13.</p>
        )}
        {missingGridTariff && location?.gridCompanyId && (
          <p className="notice small">
            Vi mangler tariffer for dit netselskab, så prisen er uden nettarif.
          </p>
        )}

        <HourList
          points={dayPoints}
          levels={dayLevels}
          stepMs={stepMs}
          now={now}
          showBreakdown={settings.showBreakdown}
          hidePast={settings.hidePastHours && day === today}
        />
      </section>

      <footer className="footer stack">
        <p>
          Prisen er inkl. nettarif, Energinets tariffer, elafgift og moms, men uden dit elselskabs
          tillæg og abonnementer. Tillægget er det samme hele døgnet, så det ændrer ikke på, hvornår
          strømmen er billigst.
        </p>
        <p>
          Data fra Energinet (Energi Data Service). Priserne er vejledende.{' '}
          <Link to="/om">Om StrømNu og dine data</Link>
        </p>
      </footer>
    </>
  );
}
