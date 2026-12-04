import type { PriceLevel, PricePoint } from '@stroemnu/core';
import type { ChartType } from '@stroemnu/core';
import { formatInterval, formatKr } from '../lib/format';

interface Props {
  points: PricePoint[];
  levels: PriceLevel[];
  stepMs: number;
  now: number;
  chartType: ChartType;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

/**
 * Døgnets priser som søjler eller linje. Søjlerne er knapper, så man kan trykke
 * (eller tabbe) sig frem til en pris. "Nu" markeres med en gul linje.
 */
export function PriceChart({ points, levels, stepMs, now, chartType, selected, onSelect }: Props) {
  if (points.length === 0) return null;
  const totals = points.map((p) => p.total);
  const max = Math.max(...totals, 0.01);
  const min = Math.min(...totals, 0);
  const span = max - min || 1;
  const height = (v: number) => ((v - min) / span) * 100;

  const start = points[0]!.t;
  const end = points.at(-1)!.t + stepMs;
  const nowPct = now >= start && now < end ? ((now - start) / (end - start)) * 100 : null;
  const cheapest = totals.indexOf(Math.min(...totals));
  const dearest = totals.indexOf(Math.max(...totals));

  const summary =
    `Priser fra ${formatKr(Math.min(...totals))} til ${formatKr(Math.max(...totals))} kr. pr. kWh. ` +
    `Billigst ${formatInterval(points[cheapest]!.t, points[cheapest]!.t + stepMs)}, ` +
    `dyrest ${formatInterval(points[dearest]!.t, points[dearest]!.t + stepMs)}.`;

  return (
    <div>
      <div
        className={`chart${stepMs < 3_600_000 ? ' quarter' : ''}`}
        role="group"
        aria-label={summary}
      >
        {points.map((p, i) => (
          <button
            key={p.t}
            type="button"
            className={`bar ${levels[i]}${p.t + stepMs <= now ? ' past' : ''}`}
            aria-pressed={selected === i}
            aria-label={`${formatInterval(p.t, p.t + stepMs)}: ${formatKr(p.total)} kr.`}
            onClick={() => onSelect(selected === i ? null : i)}
          >
            <span
              style={{
                height: `${Math.max(1, height(p.total))}%`,
                opacity: chartType === 'line' ? 0.15 : undefined,
              }}
            />
          </button>
        ))}
        {chartType === 'line' && (
          <svg
            className="chart-line"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              fill="none"
              stroke="var(--text)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              points={points
                .map((p, i) => `${((i + 0.5) / points.length) * 100},${100 - height(p.total)}`)
                .join(' ')}
            />
          </svg>
        )}
        {nowPct !== null && (
          <div className="now-marker" style={{ left: `${nowPct}%` }} aria-hidden="true" />
        )}
      </div>
      <div className="axis" aria-hidden="true">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
      </div>
    </div>
  );
}
