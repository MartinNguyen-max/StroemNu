import { useMemo, useState } from 'react';
import {
  HOUR_MS,
  levelsWithin,
  QUARTER_MS,
  type PriceLevel,
  type PricePoint,
} from '@stroemnu/core';
import { formatDkTime, formatInterval, formatKr } from '../lib/format';

interface Props {
  /** Døgnets timepriser (gennemsnit af kvartererne). */
  hours: PricePoint[];
  /** Døgnets kvarterpriser. */
  quarters: PricePoint[];
  now: number;
  /** Vis som prognose (stribede søjler, ingen kvarterer). */
  forecast?: boolean;
}

/**
 * Døgnets priser som lodrette søjler med timetal under og pris over hver søjle.
 * Tryk på en time, så åbner søjlen sig og viser timens fire kvarterpriser.
 * "Nu" markeres med en gul linje.
 */
export function PriceChart({ hours, quarters, now, forecast = false }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const hourLevels = useMemo(() => levelsWithin(hours.map((p) => p.total)), [hours]);
  const quarterLevels = useMemo(
    () => new Map(levelsWithin(quarters.map((p) => p.total)).map((l, i) => [quarters[i]!.t, l])),
    [quarters],
  );

  if (hours.length === 0) return null;

  // Samme skala for timer og kvarterer. Søjlerne fylder højst 75 %, så prisen kan stå over.
  const all = [...hours, ...quarters].map((p) => p.total);
  const lo = Math.min(0, ...all);
  const hi = Math.max(...all, 0.01);
  const height = (v: number) => Math.max(1, ((v - lo) / (hi - lo || 1)) * 75);

  const totals = hours.map((p) => p.total);
  const cheapest = hours[totals.indexOf(Math.min(...totals))]!;
  const dearest = hours[totals.indexOf(Math.max(...totals))]!;
  const summary =
    `Priser fra ${formatKr(cheapest.total)} til ${formatKr(dearest.total)} kr. pr. kWh. ` +
    `Billigst kl. ${formatInterval(cheapest.t, cheapest.t + HOUR_MS)}, ` +
    `dyrest kl. ${formatInterval(dearest.t, dearest.t + HOUR_MS)}.`;

  const openHour = hours.find((h) => h.t === open) ?? null;
  const quartersOf = (h: PricePoint) => quarters.filter((q) => q.t >= h.t && q.t < h.t + HOUR_MS);
  // Den åbne times kvarterer får mere plads end de andre timer, så tallene kan læses.
  const columns = hours.flatMap((h) => {
    const n = h.t === open ? quartersOf(h).length : 0;
    return n > 1 ? Array<string>(n).fill('minmax(0, 1.25fr)') : ['minmax(0, 1fr)'];
  });

  return (
    <div>
      <p className="selected" aria-live="polite">
        {openHour ? (
          <>
            Kl. {formatInterval(openHour.t, openHour.t + HOUR_MS)}:{' '}
            <strong>{formatKr(openHour.total)} kr./kWh</strong> i gennemsnit. Tryk igen for at
            lukke.
          </>
        ) : forecast ? (
          'Prognose i kr. pr. kWh.'
        ) : (
          'Kr. pr. kWh. Tryk på en søjle for at se kvartererne.'
        )}
      </p>
      <div
        className={`chart${openHour ? ' has-open' : ''}${forecast ? ' forecast' : ''}`}
        role="group"
        aria-label={summary}
        style={{ gridTemplateColumns: columns.join(' ') }}
      >
        {hours.flatMap((h, i) => {
          const qs = quartersOf(h);
          if (open === h.t && qs.length > 1) {
            return qs.map((q, j) => (
              <Column
                key={q.t}
                p={q}
                stepMs={QUARTER_MS}
                level={quarterLevels.get(q.t) ?? 'normal'}
                now={now}
                height={height(q.total)}
                label={formatDkTime(q.t)}
                className={`quarter${j === 0 ? ' first' : ''}${j === qs.length - 1 ? ' last' : ''}`}
                ariaLabel={`Kl. ${formatDkTime(q.t)}: ${formatKr(q.total)} kr. Tryk for at lukke.`}
                expanded
                onClick={() => setOpen(null)}
              />
            ));
          }
          return [
            <Column
              key={h.t}
              p={h}
              stepMs={HOUR_MS}
              level={hourLevels[i] ?? 'normal'}
              now={now}
              height={height(h.total)}
              label={formatDkTime(h.t).slice(0, 2)}
              ariaLabel={`Kl. ${formatInterval(h.t, h.t + HOUR_MS)}: ${formatKr(h.total)} kr.${qs.length > 1 ? ' Tryk for at se kvartererne.' : ''}`}
              expanded={false}
              onClick={qs.length > 1 ? () => setOpen(h.t) : undefined}
            />,
          ];
        })}
      </div>
    </div>
  );
}

function Column({
  p,
  stepMs,
  level,
  now,
  height,
  label,
  ariaLabel,
  expanded,
  onClick,
  className = '',
}: {
  p: PricePoint;
  stepMs: number;
  level: PriceLevel;
  now: number;
  height: number;
  label: string;
  ariaLabel: string;
  expanded: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const past = p.t + stepMs <= now;
  const current = p.t <= now && now < p.t + stepMs;
  return (
    <button
      type="button"
      className={`bar ${level}${past ? ' past' : ''}${current ? ' current' : ''} ${className}`}
      aria-label={ariaLabel}
      aria-expanded={onClick ? expanded : undefined}
      disabled={!onClick}
      onClick={onClick}
    >
      <span className="bar-area">
        <span className="bar-price">{formatKr(p.total)}</span>
        <span className="bar-fill" style={{ height: `${height}%` }} />
        {current && (
          <span
            className="now-marker"
            style={{ left: `${((now - p.t) / stepMs) * 100}%` }}
            aria-hidden="true"
          />
        )}
      </span>
      <span className="bar-time">{label}</span>
    </button>
  );
}
