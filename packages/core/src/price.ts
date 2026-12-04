import type { TariffRow } from './tariffs';
import { tariffAt } from './tariffs';
import { ENERGINET_CODES } from './gridCompanies';

export const VAT_RATE = 0.25;

/** Spotpris for et interval. `t` er starttidspunkt (UTC ms), `price` i kr/kWh ekskl. moms. */
export interface SpotPoint {
  t: number;
  price: number;
}

/** Totalpris og dens bestanddele for ét interval. Alle beløb i kr/kWh. */
export interface PricePoint {
  t: number;
  spot: number;
  gridTariff: number;
  systemTariff: number;
  transmissionTariff: number;
  electricityTax: number;
  surcharge: number;
  /** Sum ekskl. moms. */
  subtotal: number;
  vat: number;
  /** Den pris brugeren betaler pr. kWh (inkl. moms). */
  total: number;
}

export interface PriceInput {
  /** Netselskabets tarifrækker (kun de koder der gælder for husstanden). */
  gridRows: readonly TariffRow[];
  /** Energinets rækker (transmission, system, elafgift). */
  energinetRows: readonly TariffRow[];
  /** Elselskabets tillæg i kr/kWh ekskl. moms. 0 hvis ukendt. */
  surcharge?: number;
}

/** Konverterer Energi Data Service' DKK/MWh til kr/kWh. */
export function mwhToKwh(dkkPerMwh: number): number {
  return dkkPerMwh / 1000;
}

/**
 * Beregner totalprisen for hvert spotinterval:
 * (spot + nettarif + systemtarif + transmissionstarif + elafgift + tillæg) × 1,25.
 */
export function computePrices(spot: readonly SpotPoint[], input: PriceInput): PricePoint[] {
  const transmission = input.energinetRows.filter((r) => r.code === ENERGINET_CODES.transmission);
  const system = input.energinetRows.filter((r) => r.code === ENERGINET_CODES.system);
  const tax = input.energinetRows.filter((r) => r.code === ENERGINET_CODES.electricityTax);
  const surcharge = input.surcharge ?? 0;

  return spot.map(({ t, price }) => {
    const gridTariff = tariffAt(input.gridRows, t);
    const systemTariff = tariffAt(system, t);
    const transmissionTariff = tariffAt(transmission, t);
    const electricityTax = tariffAt(tax, t);
    const subtotal =
      price + gridTariff + systemTariff + transmissionTariff + electricityTax + surcharge;
    const vat = subtotal * VAT_RATE;
    return {
      t,
      spot: price,
      gridTariff,
      systemTariff,
      transmissionTariff,
      electricityTax,
      surcharge,
      subtotal,
      vat,
      total: subtotal + vat,
    };
  });
}
