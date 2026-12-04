import type { TariffRow } from './tariffs';
import { dkLocalToUtc } from './time';
import { ENERGINET_CODES, ENERGINET_GLN } from './gridCompanies';

const hours = (night: number, day: number, peak: number) =>
  Array.from({ length: 24 }, (_, h) => (h < 6 ? night : h >= 17 && h < 21 ? peak : day));

/** Konstant (151) vintertariffer som de så ud i december 2026. */
export const konstantRows: TariffRow[] = [
  {
    gln: '5790000704842',
    code: 'C_FBTNTR_B',
    note: 'Nettarif C',
    validFrom: dkLocalToUtc('2026-10-01T00:00:00'),
    validTo: dkLocalToUtc('2027-02-01T00:00:00'),
    prices: hours(0.0605, 0.1816, 0.5449),
    resolution: 'PT1H',
  },
  {
    gln: '5790000704842',
    code: 'C_FBTNTR_R',
    note: 'Rabat Nettarif C',
    validFrom: dkLocalToUtc('2026-11-01T00:00:00'),
    validTo: dkLocalToUtc('2027-01-01T00:00:00'),
    prices: hours(-0.0111, -0.0332, -0.0996),
    resolution: 'PT1H',
  },
];

const daily = (code: string, value: number, from: string, to: string): TariffRow => ({
  gln: ENERGINET_GLN,
  code,
  note: code,
  validFrom: dkLocalToUtc(from),
  validTo: dkLocalToUtc(to),
  prices: [value, ...Array<null>(23).fill(null)],
  resolution: 'P1D',
});

export const energinetRows: TariffRow[] = [
  daily(ENERGINET_CODES.transmission, 0.043, '2026-01-01', '2027-01-01'),
  daily(ENERGINET_CODES.system, 0.072, '2026-01-01', '2027-01-01'),
  daily(ENERGINET_CODES.electricityTax, 0.008, '2026-01-01', '2028-01-01'),
  daily(ENERGINET_CODES.electricityTax, 0.72, '2025-01-01', '2026-01-01'),
];
