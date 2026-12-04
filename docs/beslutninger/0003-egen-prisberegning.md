# 0003 – Vi beregner selv totalprisen ud fra Energinets data

**Status:** Besluttet 4. dec. 2026

## Kontekst
Strømligning tilbyder færdige totalpriser, men under en ikke-kommerciel licens med krav om kildeangivelse ved hver visning og rate limits. Energinets data er åbne.

## Beslutning
Spotpriser og tariffer hentes fra Energi Data Service, og totalprisen beregnes af `@stroemnu/core`. Strømligning bruges kun til: netselskab ud fra postnummer og som kontrol af vores beregning (`npm run validate:prices`). Strømligning ligger isoleret i `apps/api/src/sources/stromligning.ts`.

## Konsekvenser
- Vi skal selv vedligeholde koderne for netselskabernes tariffer (`gridCompanies.ts`) og kontrollere dem.
- Kernen er fri af licensbegrænsninger, og prisformlen er vores egen.
- Første kontrol: 0,000 øre afvigelse for Konstant og Radius.
