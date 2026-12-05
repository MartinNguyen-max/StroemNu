import { useMemo, useState } from 'react';
import {
  addDays,
  compareToHistory,
  dkDateKey,
  dkDayRange,
  HOUR_MS,
  sameTimeOfDay,
  toHourly,
  type ComparePeriod,
} from '@stroemnu/core';
import { useSettings } from '../state/settings';
import { HISTORY_DAYS, useNow, usePrices } from '../state/prices';
import { LocationSetup } from '../components/LocationSetup';
import { PriceChart } from '../components/PriceChart';
import { formatDay, formatInterval, formatKr, LEVEL_TEXT } from '../lib/format';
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
      key={`${location.postalCode}-${location.gridCompanyId}-${settings.comparePeriod}`}
      defaultPeriod={settings.comparePeriod}
    />
  );
}

function Prices({ defaultPeriod }: { defaultPeriod: ComparePeriod }) {
  const { location, settings } = useSettings();
  const { points, loading, error, missingGridTariff } = usePrices(location);
  const now = useNow(30_000);
  const today = dkDateKey(now);
  const [period, setPeriod] = useState<ComparePeriod>(defaultPeriod);
  const [day, setDay] = useState(today);

  const hourly = useMemo(() => toHourly(points), [points]);
  const lastDay = points.length ? dkDateKey(points.at(-1)!.t) : today;
  const firstDay = addDays(today, -(HISTORY_DAYS - 1));

  const { dayHours, dayQuarters } = useMemo(() => {
    const { start, end } = dkDayRange(day);
    return {
      dayHours: hourly.filter((p) => p.t >= start && p.t < end),
      dayQuarters: points.filter((p) => p.t >= start && p.t < end),
    };
  }, [points, hourly, day]);

  const current = useMemo(
    () => hourly.find((p) => p.t <= now && now < p.t + HOUR_MS) ?? null,
    [hourly, now],
  );

  // Sammenlign med samme time de sidste dage – ikke med hele døgnet.
  const comparison = useMemo(() => {
    if (!current) return null;
    const history = sameTimeOfDay(hourly, current.t, period);
    const c = compareToHistory(current.total, history);
    return c && { ...c, days: history.length };
  }, [hourly, current, period]);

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
  const hourText = current ? `kl. ${formatInterval(current.t, current.t + HOUR_MS)}` : '';
  const daysText = comparison?.days === 1 ? 'dag' : `${comparison?.days ?? period} dage`;

  return (
    <>
      {current && (
        <section className="now" aria-live="polite">
          <p className="now-when">Lige nu, {hourText}</p>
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
                  ? `som gennemsnittet ${hourText} de sidste ${daysText}`
                  : `${Math.abs(Math.round(comparison.diffPercent))} % ${comparison.diffPercent < 0 ? 'under' : 'over'} gennemsnittet ${hourText} de sidste ${daysText}`}{' '}
                ({formatKr(comparison.average)} kr.)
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
              onClick={() => setDay(addDays(day, -1))}
            >
              ‹
            </button>
            <h2 id="dag">{dayLabel}</h2>
            <button
              type="button"
              className="btn btn-quiet"
              aria-label="Næste dag"
              disabled={day >= lastDay}
              onClick={() => setDay(addDays(day, 1))}
            >
              ›
            </button>
          </div>
          {day !== today && (
            <button type="button" className="btn btn-small" onClick={() => setDay(today)}>
              Tilbage til i dag
            </button>
          )}
        </div>

        {tomorrowMissing && (
          <p className="notice small">Morgendagens priser kommer normalt omkring kl. 13.</p>
        )}
        {missingGridTariff && location?.gridCompanyId && (
          <p className="notice small">
            Vi mangler tariffer for dit netselskab, så prisen er uden nettarif.
          </p>
        )}

        {dayHours.length === 0 ? (
          <p className="notice small">Vi har ingen priser for denne dag.</p>
        ) : (
          <p className="small muted">Kr. pr. kWh. Tryk på en time for at se kvartererne.</p>
        )}
        <PriceChart
          key={day}
          hours={dayHours}
          quarters={dayQuarters}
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
