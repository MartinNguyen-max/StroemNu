# StrømNu

**Hvornår er strømmen billig?** En gratis, reklamefri og open source app, der viser elprisen i Danmark time for time – inklusive nettarif, afgifter og moms – og minder dig om at starte opvasken, når strømmen er billig.

- Pris lige nu, i dag og i morgen, for dit netselskab
- "Er det billigt nu?" sammenlignet med de sidste 7 eller 30 dage
- Visning pr. time eller kvarter, historik 30 dage tilbage
- Påmindelser med push-notifikation: få 3 forslag til billige tidspunkter, eller lad appen vælge, når morgendagens priser kommer
- Login med passkey eller Google – uden e-mail. Uden login virker alt om priser.
- Installérbar PWA, virker offline, mørk og lys tilstand

## Teknik

| Del | Valg |
|---|---|
| App | React 19, TypeScript, Vite, vite-plugin-pwa |
| Backend | Cloudflare Worker (Hono), D1 (SQLite), Cron Triggers |
| Fælles logik | `packages/core` – prisberegning, tidszoner, billigste tidsrum |
| Data | Energinet (Energi Data Service); Strømligning til netselskab ud fra postnummer |
| Test | Vitest, Playwright |

```
apps/web       appen (PWA)
apps/api       Cloudflare Worker: API, datajob, login, påmindelser
packages/core  delt forretningslogik (testet)
scripts        kontrol af prisberegningen mod Strømligning
e2e            ende-til-ende-tests
docs           dokumentation (dansk)
```

## Kom i gang

```bash
npm install
npm run vapid --workspace @stroemnu/api   # læg nøglerne i apps/api/.dev.vars
npm run db:migrate:local --workspace @stroemnu/api
npm run dev:api                            # http://127.0.0.1:8787
npm run dev:web                            # http://localhost:5173
curl "http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*"   # hent priser første gang
```

Se [docs/10-drift.md](docs/10-drift.md) for tests, deploy og opsætning af Google-login.

## Dokumentation

Alt er beskrevet i [docs/](docs/README.md): datakilder, prisformel, arkitektur, påmindelser, login og privatliv, design og en log over beslutninger.

## Datakilder

Elpriser og tariffer fra [Energi Data Service](https://www.energidataservice.dk) (Energinet). Netselskab ud fra postnummer med data fra [Strømligning](https://stromligning.dk). Priserne er vejledende og kan afvige fra din elregning.

## Licens

Koden er MIT-licenseret. Data fra Strømligning er under CC BY-NC 4.0.
