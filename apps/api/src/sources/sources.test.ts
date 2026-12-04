import { describe, expect, it } from 'vitest';
import { parseSpotRecords, wantedTariffKeys } from './energiDataService';
import { parseAddressResponse } from './addressSearch';

describe('Energi Data Service', () => {
  it('tolker spotpriser og springer ugyldige rækker over', () => {
    const records = parseSpotRecords([
      { TimeUTC: '2026-12-05T22:45:00', PriceArea: 'DK1', DayAheadPriceDKK: 1712.5 },
      { TimeUTC: '2026-12-05T22:45:00', PriceArea: 'SE3', DayAheadPriceDKK: 971.5 },
      { TimeUTC: '2026-12-05T22:30:00', PriceArea: 'DK2', DayAheadPriceDKK: null },
    ]);
    expect(records).toEqual([
      { area: 'DK1', ts: Date.parse('2026-12-05T22:45:00Z'), price: 1712.5 },
    ]);
  });

  it('beder om Energinets tariffer og netselskabernes C-tariffer', () => {
    const keys = wantedTariffKeys();
    expect(keys.has('5790000432752|EA-001')).toBe(true);
    expect(keys.has('5790000704842|C_FBTNTR_B')).toBe(true);
  });
});

describe('adressesøgning', () => {
  it('finder tekst og postnummer i forskellige svarformater', () => {
    expect(
      parseAddressResponse([
        { visningstekst: 'Rådhuspladsen 1, 1550 København V', postnummer: '1550' },
        { betegnelse: 'Banegårdspladsen 1, 8000 Aarhus C' },
        { noget: 'andet' },
      ]),
    ).toEqual([
      { text: 'Rådhuspladsen 1, 1550 København V', postalCode: '1550' },
      { text: 'Banegårdspladsen 1, 8000 Aarhus C', postalCode: '8000' },
    ]);
  });

  it('returnerer tom liste ved uventet svar', () => {
    expect(parseAddressResponse({ error: 'x' })).toEqual([]);
  });
});
