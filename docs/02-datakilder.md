# 02 – Datakilder

Undersøgt 4. december 2026. Adaptere i koden: `apps/api/src/sources/`.

## Oversigt

| Kilde | Bruges til | Licens / adgang | Status |
|---|---|---|---|
| Energi Data Service (Energinet) | Spotpriser, tariffer, elafgift | Åbne data, ingen nøgle | **Primær kilde** (i brug) |
| Strømligning | Netselskab ud fra postnummer; kontrol af vores beregning | CC BY-NC 4.0 | I brug, isoleret i én adapter |
| Dataforsyningen (Klimadatastyrelsen) | Adressesøgning | Gratis token | Valgfri – slås til med token |
| Eloverblik (Energinet) | Brugerens forbrug og elselskab | Brugerens egen token | Efter MVP |
| elprisenligenu.dk | – | – | Fravalgt |
| Min Strøm API | – | – | Fravalgt |

## Energi Data Service

Base-URL: `https://api.energidataservice.dk/dataset/<datasæt>`. Ingen nøgle. Stram rate limit (HTTP 429 efter få hurtige kald), derfor henter **kun vores datajob** herfra – aldrig appen direkte.

### `DayAheadPrices` – spotpriser

- Opløsning: **15 minutter**. Felter vi bruger: `TimeUTC`, `PriceArea`, `DayAheadPriceDKK` (DKK pr. **MWh**, ekskl. moms).
- Indeholder også nabolande; vi filtrerer på DK1/DK2.
- Morgendagens priser kommer omkring kl. 13 dagen før.
- Det gamle datasæt `Elspotprices` (timeopløsning) stoppede 30. september 2025 og bruges ikke.

### `DatahubPricelist` – tariffer og afgifter

- Én række pr. tarif pr. ejer (`GLN_Number`, `ChargeTypeCode`, `Note`), med gyldighedsperiode `ValidFrom`/`ValidTo` i **dansk lokal tid**.
- `Price1`–`Price24`: pris pr. time i døgnet (`ResolutionDuration = PT1H`) – eller kun `Price1` ved døgntariffer (`P1D`).
- Vi henter kun de (GLN, kode)-par, vi bruger, så svaret er lille (hele datasættet er over 40 MB).

Energinets rækker for en almindelig husstand (GLN `5790000432752`):

| Kode | Navn | 2026 (kr/kWh ekskl. moms) |
|---|---|---|
| `40000` | Transmissions nettarif | 0,043 |
| `41000` | Systemtarif | 0,072 |
| `EA-001` | Elafgift | 0,008 (EU's minimumssats 2026–2027; var 0,72 i 2025) |

Netselskabernes koder for "Nettarif C" (husstande) står i `packages/core/src/gridCompanies.ts`. Nogle selskaber har en separat rabatrække (fx Konstant `C_FBTNTR_R`), som lægges til.

## Strømligning

Dokumentation: https://stromligning.dk/api/docs/

| Endpoint | Brug hos os |
|---|---|
| `GET /api/suppliers/find?postalCode=` | Netselskaber der dækker et postnummer, med andel af arealet. "Supplier" betyder her netselskab, og deres id'er er de samme som vores `GridCompany.id`. Svaret caches 30 dage i D1. |
| `GET /api/prices?supplierId=` | Kun i kontrolscriptet (`npm run validate:prices`) |
| `GET /api/forecasts/latest` | Ikke i brug endnu – til sammenligning med vores egen prognose |
| `GET /api/suppliers/areas` | Kræver API-nøgle – ikke i brug |

**Vilkår der påvirker os:**

- **CC BY-NC 4.0** – kun ikke-kommerciel brug. Al indtjening kræver aftale.
- Synlig kildeangivelse med link ved hvert sted, deres data bruges. I appen står det under netselskabsvalget og på siden "Om".
- Rate limit pr. 15 min: 15 kald (priser m.m.), 4 (prognose). Med en gratis personlig nøgle (`STROMLIGNING_API_KEY`) tælles kald pr. nøgle i stedet for pr. IP-adresse.
- Send ikke persondata. Vi sender kun postnumre.

## Dataforsyningen (adressesøgning)

DAWA (`api.dataforsyningen.dk/autocomplete`) svarer nu `401 Unauthorized`. Den officielle adressesøgning kræver en gratis token. Uden token beder appen om postnummer; med token (`DATAFORSYNINGEN_TOKEN`) kan brugeren også søge på adresse. Svarformatet er ikke testet med en rigtig token endnu – se [09](09-skal-verificeres.md).

## Fravalgte kilder

- **elprisenligenu.dk** – kun spotpris uden afgifter, omregnet fra EUR med egen valutakurs; kan afvige fra de officielle priser.
- **Min Strøm API** – kræver betalt Min Strøm Plus og en nøgle fra deres iOS-app. Deres data viser, at de kender netselskab og elselskab pr. adresse – formentlig via Eloverblik.
