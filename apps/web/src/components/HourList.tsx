import type { PriceLevel, PricePoint } from '@stroemnu/core';
import { formatInterval, formatKr, LEVEL_TEXT } from '../lib/format';

interface Props {
  points: PricePoint[];
  levels: PriceLevel[];
  stepMs: number;
  now: number;
  showBreakdown: boolean;
  hidePast: boolean;
}

export function HourList({ points, levels, stepMs, now, showBreakdown, hidePast }: Props) {
  return (
    <ul className="hours">
      {points.map((p, i) => {
        const past = p.t + stepMs <= now;
        if (hidePast && past) return null;
        const current = p.t <= now && now < p.t + stepMs;
        const level = levels[i] ?? 'normal';
        return (
          <li
            key={p.t}
            className={current ? 'current' : undefined}
            aria-current={current ? 'time' : undefined}
          >
            <span className={past ? 'muted' : undefined}>{formatInterval(p.t, p.t + stepMs)}</span>
            <span className={`level level-${level}`}>
              <span className="dot" aria-hidden="true" />
              {LEVEL_TEXT[level]}
            </span>
            <span className="price">{formatKr(p.total)} kr.</span>
            {showBreakdown && (
              <span className="breakdown">
                <span>Elpris {formatKr(p.spot)}</span>
                <span>Nettarif {formatKr(p.gridTariff)}</span>
                <span>Energinet {formatKr(p.systemTariff + p.transmissionTariff)}</span>
                <span>Elafgift {formatKr(p.electricityTax)}</span>
                <span>Moms {formatKr(p.vat)}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
