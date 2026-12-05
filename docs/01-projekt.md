# 01 – Projekt og afgrænsning

## Formål

Svare på ét spørgsmål: **"Hvornår er strømmen billig?"** – og hjælpe brugeren med at huske at bruge den på det tidspunkt.

Appen er gratis, uden reklamer og uden abonnement. Den er et hobby- og porteføljeprojekt; der forventes ingen indtjening.

## Målgruppe

- Danskere med timeafregnet strøm.
- Elbilejere og folk med varmepumpe.
- Solcelleejere (senere).

## Hvad appen kan (MVP – bygget)

| Funktion | Kræver login |
|---|---|
| Vælg postnummer → netselskab findes automatisk (gemmes på enheden) | Nej |
| Totalpris i dag og i morgen inkl. nettarif, Energinets tariffer, elafgift og moms | Nej |
| Søjlegraf med timetal og pris; tryk på en time for kvarterpriserne | Nej |
| "Vis de næste 7 dage": rigtige priser eller tydeligt markeret prognose | Nej |
| "Er det billigt nu?" – sammenlignet med samme time de sidste 7 eller 30 dage | Nej |
| Historik: bladr tilbage op til 30 dage | Nej |
| Gemte personlige indstillinger (sammenligning, tema, påmindelser) – kan prøves uden login | **Ja** for at gemme |
| Påmindelser med push-notifikation – kan ses og prøves uden login | **Ja** for at gemme |
| Placering følger med til andre enheder | **Ja** |
| Installérbar PWA, virker offline med seneste data | Nej |

Se [beslutning 0008](beslutninger/0008-hvad-kraever-login.md) for, hvorfor grænsen ligger der.

## Efter MVP

- **Prognose 7 dage frem** – vores egen model, sammenlignet med Strømligning. Se [06](06-prognose.md).
- **Eloverblik** – brugerens elselskab og forbrug. Se [07](07-eloverblik.md).
- Solcelle-indsigt, widgets.
- App Store / Google Play via Capacitor.

## Ikke med

- Kort over Danmark.
- Andre lande end Danmark.
- Reklamer, abonnement og donationer.
- Spørgsmål til brugeren om elselskabets tillæg ([beslutning 0005](beslutninger/0005-elselskabets-tillaeg.md)).

## Succeskriterier

| Kriterie | Status |
|---|---|
| Lighthouse over 90 | Tilgængelighed 100, best practices 100, SEO 100. Ydelse målt lokalt til 83–99 (svinger på udviklingsmaskinen) – skal måles igen på den rigtige adresse |
| Korrekt totalpris for mindst 3 netselskaber | ✅ 25 netselskaber stemmer præcist (0,000 øre) – se [validering](validering/2026-12-04.md) |
| Tests af prisberegning | 34 enhedstests + 3 ende-til-ende-tests |
| README med skærmbilleder og arkitektur | README findes; skærmbilleder tilføjes efter første deploy |
| Mig selv og 10 andre bruger appen | Efter lancering |

## Jura og gennemsigtighed

- Uden login gemmes alt kun på enheden.
- Med login gemmes kun et anonymt bruger-id, indstillinger, påmindelser og push-adresse. Se [11 – Login og privatliv](11-login.md).
- Datakilder angives i appen (Energinet; Strømligning ved netselskabsopslag).
- Disclaimer: priserne er vejledende og kan afvige fra elregningen.
- Open source på GitHub.
