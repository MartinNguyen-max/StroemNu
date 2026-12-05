# 06 – Prognose

Rigtige priser findes kun for i dag og i morgen. Alt længere frem er en **prognose** og vises altid tydeligt markeret som det.

Vi bygger vores egen prognose (se [beslutning 0004](beslutninger/0004-egen-prognose.md)) og måler den mod Strømlignings.

## Trin

1. **Baseline – bygget og vist i appen** ([0013](beslutninger/0013-prognose-vises-nu.md)). Koden er i `packages/core/src/forecast.ts`, og den beregnes i browseren. For hver time:
   - 50 %: spotprisen samme time på samme ugedag de seneste 4 uger, vægtet 4/3/2/1 (nyeste mest)
   - 50 %: gennemsnittet af samme time de seneste 7 dage med kendte priser
   - Derefter lægges de rigtige tariffer, elafgift og moms til (`computePrices`).
   - Kendt svaghed: Tarifrækker, der udløber inden for de 7 dage (fx ved nytår), giver for lav pris, indtil de nye rækker er hentet.
2. **Model med vejrdata** – elprisen styres i høj grad af vind og sol. Energinet udgiver prognoser for vind- og solproduktion (datasæt verificeres i fase 0). Start med lineær regression / gradient boosting på: time, ugedag, prognose for vind/sol, forbrug, seneste priser.
3. Træning sker uden for Workeren (fx GitHub Actions eller lokalt); Workeren beregner kun prognosen hver 6. time og gemmer den i en ny tabel `forecasts`.

## Måling

- Hver prognose gemmes, så den kan sammenlignes med den rigtige pris, når den kommer.
- Mål: gennemsnitlig absolut fejl (MAE) i øre/kWh, og hvor ofte vi rammer de billigste timer rigtigt.
- Sammenlignes dagligt med Strømlignings `GET /api/forecasts/latest` (internt, vises ikke).
- Vi viser først vores prognose i appen, når den er omtrent lige så god som Strømlignings.

## Åbent

- Om modellen kan trænes og køre inden for Workerens grænser, eller om træning skal ske et andet sted (fx GitHub Actions) og kun modellen ligges i Workeren.
