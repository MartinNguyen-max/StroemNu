# 03 – Prisberegning

Koden: `packages/core/src/price.ts`, `tariffs.ts`, `gridCompanies.ts`. Tests: `price.test.ts`.

## Elprisens lag

| Lag | Hvem | Varierer med | Kilde |
|---|---|---|---|
| Spotpris | Elbørsen | Hvert kvarter; DK1 (vest) og DK2 (øst) | `DayAheadPrices` |
| Nettarif | **Netselskabet** – ejer kablerne der hvor man bor. Kan ikke vælges; afgøres af adressen (fx Konstant i Aarhus) | Tid på døgnet (dyrt kl. 17–21) og sæson | `DatahubPricelist` |
| Systemtarif og transmissionstarif | Energinet | Fast pr. kWh | `DatahubPricelist` |
| Elafgift | Staten | Fast pr. kWh | `DatahubPricelist` (`EA-001`) |
| Elselskabets tillæg | Elselskabet brugeren har valgt | Fast pr. kWh | Ikke med (se nedenfor) |
| Moms | Staten | 25 % af summen | – |

## Formel

For hvert kvarter `t`:

```
total(t) = ( spot(t) / 1000             // DKK/MWh → kr/kWh
           + nettarif(netselskab, t)    // sum af selskabets C-tarif + evt. rabatrække
           + systemtarif(t)
           + transmissionstarif(t)
           + elafgift(t)
           + tillæg                     // 0 – kendes ikke
           ) × 1,25
```

Regler:

- En tarifrække gælder når `ValidFrom ≤ t < ValidTo`. Datoerne er dansk tid og omregnes til UTC (`dkLocalToUtc`).
- Timetariffer slås op med timen i **dansk tid** (`Price1` = 00–01). Fordi dansk tid altid er hele timer fra UTC, caches opslaget pr. UTC-time (`dkHour`).
- Timepris = gennemsnit af timens fire kvarterer (`toHourly`).
- Døgn med sommertidsskift har 23 eller 25 timer; det håndteres og er testet.
- Beløb regnes med fuld præcision og afrundes kun ved visning.

## Elselskabets tillæg

Tillægget er et **fast** beløb pr. kWh, så det løfter hele kurven, men ændrer ikke **hvornår** strømmen er billigst. Appen viser derfor prisen uden tillæg og skriver det tydeligt. Se [beslutning 0005](beslutninger/0005-elselskabets-tillaeg.md).

## "Billig", "normal" og "dyr"

- I grafen og listen: hvert interval sammenlignes med resten af samme døgn. Nederste tredjedel er billig, øverste tredjedel dyr (`levelsWithin`).
- "Lige nu": den aktuelle pris sammenlignes med alle priser de sidste 7 eller 30 dage. Procentdelen er forskellen fra gennemsnittet (`compareToHistory`).

## Kontrol mod Strømligning

`npm run validate:prices` (kræver at API'et kører lokalt) beregner døgnets priser for hvert netselskab og sammenligner kvarter for kvarter med Strømlignings `/api/prices`. Afvigelser pr. lag skrives til `docs/validering/<dato>.md`. Tolerance: 0,1 øre/kWh ekskl. moms. Scriptet venter ~1 minut mellem kald pga. Strømlignings rate limit.

Første kørsel 4. december 2026: 25 netselskaber stemmer på alle 96 kvarterer (0,000 øre). Aal El-Net og Læsø Elnet afveg, fordi de har en ekstra tarifrække – det er rettet, men ikke kontrolleret igen. 8 selskaber blev ikke nået. Se [validering](validering/2026-12-04.md).

Når et selskab er kontrolleret, ændres dets `status` i `gridCompanies.ts` fra `unverified` til `verified`.
