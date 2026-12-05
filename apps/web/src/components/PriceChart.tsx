import { useMemo, useState } from 'react';
import { HOUR_MS, levelsWithin, QUARTER_MS, type PricePoint } from '@stroemnu/core';
import { formatDkTime, formatInterval, formatKr } from '../lib/format';

interface Props {
  /** Døgnets timepriser (gennemsnit af kvartererne). */
  hours: PricePoint[];
  /** Døgnets kvarterpriser. */
  quarters: PricePoint[];
  now: number;
  showBreakdown: boolean;
  hidePast: boolean;
}

/**
 * Døgnets priser som vandrette søjler: én række pr. time med timetal og pris.
 * Tryk på en time for at folde den ud og se de fire kvarterpriser.
 */
export function PriceChart({ hours, quarters, now, showBreakdown, hidePast }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const hourLevels = useMemo(() => levelsWithin(hours.map((p) => p.total)), [hours]);
  const quarterLevels = useMemo(
    () => new Map(levelsWithin(quarters.map((p) => p.total)).map((l, i) => [quarters[i]!.t, l])),
    [quarters],
  );

  if (hours.length === 0) return null;

  // Samme skala for timer og kvarterer, med 0 som udgangspunkt (negative priser går under 0).
  const all = [...hours, ...quarters].map((p) => p.total);
  const lo = Math.min(0, ...all);
  const hi = Math.max(...all, 0.01);
  const width = (v: number) => Math.max(1.5, ((v - lo) / (hi - lo || 1)) * 100);

  const totals = hours.map((p) => p.total);
  const cheapest = hours[totals.indexOf(Math.min(...totals))]!;
  const dearest = hours[totals.indexOf(Math.max(...totals))]!;
  const summary =
    `Timepriser fra ${formatKr(cheapest.total)} til ${formatKr(dearest.total)} kr. pr. kWh. ` +
    `Billigst kl. ${formatInterval(cheapest.t, cheapest.t + HOUR_MS)}, ` +
    `dyrest kl. ${formatInterval(dearest.t, dearest.t + HOUR_MS)}.`;

  return (
    <ol className="hourbars" aria-label={summary}>
      {hours.map((h, i) => {
        const end = h.t + HOUR_MS;
        const past = end <= now;
        if (hidePast && past) return null;
        const current = h.t <= now && now < end;
        const qs = quarters.filter((q) => q.t >= h.t && q.t < end);
        const expandable = qs.length > 1 || showBreakdown;
        const isOpen = open === h.t;
        const id = `time-${h.t}`;
        return (
          <li
            key={h.t}
            className={`hourbar ${hourLevels[i]}${past ? ' past' : ''}${current ? ' current' : ''}${isOpen ? ' open' : ''}`}
            aria-current={current ? 'time' : undefined}
          >
            <button
              type="button"
              className="hourbar-row"
              disabled={!expandable}
              aria-expanded={expandable ? isOpen : undefined}
              aria-controls={expandable ? id : undefined}
              aria-label={`Kl. ${formatInterval(h.t, end)}: ${formatKr(h.total)} kr. pr. kWh${current ? ', lige nu' : ''}`}
              onClick={() => setOpen(isOpen ? null : h.t)}
            >
              <span className="hourbar-time">{formatInterval(h.t, end)}</span>
              <span className="hourbar-track">
                <span className="hourbar-fill" style={{ width: `${width(h.total)}%` }} />
              </span>
              <span className="hourbar-price">{formatKr(h.total)}</span>
              <span className="hourbar-chevron" aria-hidden="true">
                {expandable && (
                  <svg viewBox="0 0 16 16" width="14" height="14">
                    <path
                      d="M4 6l4 4 4-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
            </button>
            {isOpen && (
              <div id={id} className="hourbar-detail">
                {qs.length > 1 && (
                  <ul className="quarterbars">
                    {qs.map((q) => {
                      const qCurrent = q.t <= now && now < q.t + QUARTER_MS;
                      return (
                        <li
                          key={q.t}
                          className={`quarterbar ${quarterLevels.get(q.t) ?? 'normal'}${q.t + QUARTER_MS <= now ? ' past' : ''}${qCurrent ? ' current' : ''}`}
                        >
                          <span className="hourbar-time">{formatDkTime(q.t)}</span>
                          <span className="hourbar-track">
                            <span
                              className="hourbar-fill"
                              style={{ width: `${width(q.total)}%` }}
                            />
                          </span>
                          <span className="hourbar-price">{formatKr(q.total)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {showBreakdown && <Breakdown p={h} />}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Breakdown({ p }: { p: PricePoint }) {
  return (
    <p className="breakdown">
      <span>Elpris {formatKr(p.spot)}</span>
      <span>Nettarif {formatKr(p.gridTariff)}</span>
      <span>Energinet {formatKr(p.systemTariff + p.transmissionTariff)}</span>
      <span>Elafgift {formatKr(p.electricityTax)}</span>
      <span>Moms {formatKr(p.vat)}</span>
    </p>
  );
}
