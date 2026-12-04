# 04 – Arkitektur

## Overblik

```
┌────────────────────────────┐            ┌───────────────────────────────────────────┐
│  App (PWA) – apps/web      │   /api/*   │  Cloudflare Worker – apps/api             │
│  React 19 + TS + Vite      │◄──────────►│  Hono (API)                               │
│  - beregner totalprisen    │            │  Statiske filer (appen) fra web/dist      │
│  - placering i localStorage│            │  D1 (SQLite): priser, tariffer, brugere,  │
│  - service worker:         │            │     påmindelser, push-abonnementer        │
│    offline + push          │            │  Cron: datajob + påmindelser              │
└────────────────────────────┘            └────────────┬──────────────────────────────┘
            ▲                                          │ henter
            │ deler logik                ┌─────────────┼──────────────┬──────────────────┐
┌───────────┴────────────┐               ▼             ▼              ▼                  ▼
│ packages/core          │     Energi Data Service  Strømligning  Dataforsyningen   Push-tjenester
│ pris, tariffer, tid,   │     (priser, tariffer)   (postnr→net)  (adresse, valgfri) (Apple/Google/
│ billigste tidsrum,     │                                                           Mozilla)
│ indstillinger          │
└────────────────────────┘
```

## Mapper

| Mappe | Indhold |
|---|---|
| `packages/core` | Ren TypeScript uden afhængigheder: tidszoner, tariffer, prisformel, billigste tidsrum, statistik, indstillinger. Bruges af både app og API, så de regner ens. |
| `apps/api` | Cloudflare Worker: API, datajob, login, påmindelser, push. D1-migrationer i `migrations/`. |
| `apps/web` | Appen. Sider i `src/pages`, komponenter i `src/components`, tilstand i `src/state`, service worker i `src/sw.ts`. |
| `scripts` | `validate-prices.ts` – kontrol mod Strømligning. |
| `e2e` | Playwright-tests af hele flowet. |
| `docs` | Denne dokumentation. |

## Én Worker til det hele

Workeren serverer både appen (statiske filer med SPA-fallback) og API'et. `run_worker_first: ["/api/*"]` gør, at kun API-kald rammer koden; alt andet serveres direkte af Cloudflare uden at bruge Worker-kvoten. Se [beslutning 0002](beslutninger/0002-cloudflare.md).

## API

| Metode og sti | Login | Indhold |
|---|---|---|
| `GET /api/spot?area=DK1&from=&to=` | – | Spotpriser som `[tidspunkt, kr/kWh]`, højst 62 dage |
| `GET /api/tariffs?company=` | – | Netselskabets tarifrækker + Energinets rækker |
| `GET /api/grid-companies` | – | Alle kendte netselskaber |
| `GET /api/grid-lookup?postalCode=` | – | Netselskaber for et postnummer (Strømligning, cache 30 dage) |
| `GET /api/address-search?q=` | – | Adresseforslag (501 hvis token mangler) |
| `GET /api/status` | – | Hvornår data sidst blev hentet, og hvilke funktioner der er slået til |
| `GET /api/auth/me` | – | Indlogget bruger og hvilke loginmetoder der er slået til |
| `POST /api/auth/passkey/register/options` + `/verify` | – | Opret konto med passkey (eller tilføj passkey når logget ind) |
| `POST /api/auth/passkey/login/options` + `/verify` | – | Log ind med passkey |
| `GET /api/auth/google/start` / `/callback` | – | Google-login |
| `POST /api/auth/logout`, `DELETE /api/account` | ✔ | Log ud / slet konto og alle data |
| `GET/PUT /api/settings` | ✔ | Personlige indstillinger |
| `GET /api/push/key`, `POST/DELETE /api/push/subscriptions`, `POST /api/push/test` | ✔ (ikke key) | Push-abonnementer |
| `GET/POST /api/reminders`, `DELETE /api/reminders/:id` | ✔ | Påmindelser |

Svar på pris-endpoints caches (`Cache-Control: public`), så gentagne kald er billige.

## Database (D1)

Se `apps/api/migrations/0001_init.sql`. Tabeller: `spot_prices`, `tariff_rows`, `postal_lookup`, `meta`, `users`, `passkeys`, `oauth_accounts`, `sessions`, `auth_challenges`, `settings`, `push_subscriptions`, `reminders`.

Alle tider gemmes som UTC-millisekunder. D1 tillader højst 100 bundne parametre pr. forespørgsel, så indsættelser deles op (`apps/api/src/lib/repo.ts`).

## Cron-jobs

| Udtryk | Job |
|---|---|
| `* * * * *` | Send påmindelser hvis tidspunkt er nået |
| `*/15 * * * *` | Hent spotpriser (i går → i overmorgen), fyld historik op 4 dage ad gangen indtil 60 dage, find tidspunkt for "automatiske" påmindelser |
| `30 3 * * *` | Hent tariffer, ryd op i gamle påmindelser, sessioner og udfordringer |

Hver kørsel holdes lille, så den kan være inden for Cloudflares gratisgrænser (CPU-tid pr. kald).

## Appens dataflow

1. Brugeren vælger postnummer → `/api/grid-lookup` → netselskab. Gemmes i `localStorage` (og i indstillinger hvis logget ind).
2. `usePrices` henter spotpriser for de sidste 31 dage til og med i morgen, plus tariffer, og beregner totalprisen med `@stroemnu/core`. Forespørgslerne er døgnafgrænsede, så service workeren kan cache dem.
3. Data hentes igen hvert 15. minut. Offline bruges seneste cachede svar (NetworkFirst).

## Principper

- Ingen persondata på serveren ud over det login og påmindelser kræver ([11](11-login.md)).
- Hver ekstern kilde ligger i sin egen adapter i `apps/api/src/sources/`.
- Svar fra eksterne kilder valideres; ukendte rækker springes over. Fejler tarif-hentning, beholdes de gamle.
- Sikkerhed: CSRF-tjek (origin + JSON) på alle ændrende kald, `SameSite=Lax` HttpOnly-cookies, sessioner gemt som SHA-256-hash, Content Security Policy på appen (`apps/web/public/_headers`).
