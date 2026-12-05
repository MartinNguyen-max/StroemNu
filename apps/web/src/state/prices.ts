import { useEffect, useMemo, useState } from 'react';
import {
  addDays,
  computePrices,
  dkDateKey,
  dkDayRange,
  type PriceInput,
  type PricePoint,
  type SpotPoint,
  type TariffRow,
  type UserLocation,
} from '@stroemnu/core';
import { api } from '../lib/api';

/** Dage bagud der hentes (bruges til historik og sammenligning med 30 dage). */
export const HISTORY_DAYS = 31;

interface PricesState {
  points: PricePoint[];
  /** Rå spotpriser (kr./kWh ekskl. moms) – bruges til prognosen. */
  spot: SpotPoint[];
  /** Tariffer – bruges til at beregne totalpris for prognosen. */
  tariffs: PriceInput | null;
  loading: boolean;
  error: string | null;
  /** Netselskabets tariffer mangler (prisen er uden nettarif). */
  missingGridTariff: boolean;
}

interface SpotResponse {
  points: [number, number][];
}

interface TariffsResponse {
  gridRows: TariffRow[];
  energinetRows: TariffRow[];
}

/**
 * Henter spotpriser for de sidste ~31 dage til og med i morgen, plus tariffer,
 * og beregner totalprisen for brugerens netselskab. Forespørgslerne er døgn-afgrænsede,
 * så service workeren kan cache dem til offline brug.
 */
export function usePrices(location: UserLocation | null): PricesState {
  const [state, setState] = useState<PricesState>({
    points: [],
    spot: [],
    tariffs: null,
    loading: true,
    error: null,
    missingGridTariff: false,
  });
  const today = useToday();

  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const from = dkDayRange(addDays(today, -HISTORY_DAYS)).start;
    const to = dkDayRange(addDays(today, 2)).start;
    setState((s) => ({ ...s, loading: true, error: null }));

    const load = async () => {
      const [spot, tariffs] = await Promise.all([
        api<SpotResponse>(`/spot?area=${location.area}&from=${from}&to=${to}`),
        api<TariffsResponse>(
          `/tariffs${location.gridCompanyId ? `?company=${encodeURIComponent(location.gridCompanyId)}` : ''}`,
        ),
      ]);
      const spotPoints = spot.points.map(([t, price]) => ({ t, price }));
      const points = computePrices(spotPoints, tariffs);
      if (!cancelled) {
        setState({
          points,
          spot: spotPoints,
          tariffs,
          loading: false,
          error: null,
          missingGridTariff: tariffs.gridRows.length === 0,
        });
      }
    };
    load().catch((err: unknown) => {
      if (!cancelled) setState((s) => ({ ...s, loading: false, error: String(err) }));
    });

    // Hent igen hvert 15. minut (morgendagens priser kommer ca. kl. 13).
    const timer = window.setInterval(() => void load().catch(() => undefined), 15 * 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [location, today]);

  return state;
}

/** Tidspunktet nu, opdateret hvert minut. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Dagens dato i dansk tid ("YYYY-MM-DD"), skifter ved midnat. */
export function useToday(): string {
  const now = useNow();
  return useMemo(() => dkDateKey(now), [now]);
}
