# 10 – Drift og udvikling

## Krav

- Node.js 22 eller nyere (udviklet på Node 26 / npm 12).
- Windows, macOS eller Linux. Ingen Mac nødvendig.

## Kom i gang lokalt

```bash
npm install
# npm 12 blokerer installationsscripts som standard. esbuild og workerd (Cloudflare) er godkendt i package.json.

# Lokale hemmeligheder (VAPID-nøgler til push):
npm run vapid --workspace @stroemnu/api        # kopiér de to linjer ind i apps/api/.dev.vars
#   (se apps/api/.dev.vars.example)

npm run db:migrate:local --workspace @stroemnu/api
npm run dev:api     # Worker på http://127.0.0.1:8787
npm run dev:web     # App på http://localhost:5173 (sender /api videre til Workeren)
```

Første gang er databasen tom. Kør datajobbet manuelt:

```bash
curl "http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*"
```

Passkeys virker på `localhost` uden HTTPS. Brug `http://localhost:5173` (ikke 127.0.0.1), fordi `RP_ID` er `localhost`.

## Tests og kvalitet

| Kommando | Hvad |
|---|---|
| `npm test` | Enhedstests (Vitest) – prisberegning, tid/sommertid, billigste tidsrum, validering |
| `npm run test:e2e` | Playwright: starter Worker + app, henter rigtige priser, tester onboarding, låste funktioner, passkey-konto og påmindelse. Første gang: `npx playwright install chromium` |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript i alle pakker |
| `npm run validate:prices` | Kontrol af prisberegning mod Strømligning (Workeren skal køre). Tager ~40 min for alle netselskaber |
| `npm run icons` | Generér PNG-ikoner fra `apps/web/public/icon.svg` |

GitHub Actions (`.github/workflows/ci.yml`) kører lint, typecheck, enhedstests og build ved hvert push.

## Produktion

- Adresse: https://stroemnu.martintn09.workers.dev
- D1-database: `stroemnu` (region WEUR), id i `apps/api/wrangler.jsonc`
- Deployet første gang 4. december 2026.

`vars` i `wrangler.jsonc` er sat til produktion. Lokalt overskrives `APP_ORIGIN`, `RP_ID` og `VAPID_PUBLIC_KEY` af `apps/api/.dev.vars`.

Nye versioner: `npm run deploy` (bygger appen og deployer Workeren). Ændringer i databasen: ny fil i `apps/api/migrations/` + `npm run db:migrate:remote --workspace @stroemnu/api`.

## Deploy til Cloudflare (første gang)

Alt kan køre på Cloudflares gratis plan.

```bash
npx wrangler login                                   # åbner browseren
npx wrangler d1 create stroemnu                      # kopiér database_id ind i apps/api/wrangler.jsonc
npm run db:migrate:remote --workspace @stroemnu/api

# Hemmeligheder
npm run vapid --workspace @stroemnu/api              # sæt VAPID_PUBLIC_KEY som var i wrangler.jsonc
npx wrangler secret put VAPID_PRIVATE_KEY --config apps/api/wrangler.jsonc

# Ret vars i apps/api/wrangler.jsonc til den rigtige adresse:
#   APP_ORIGIN = https://<navn>.workers.dev (eller eget domæne)
#   RP_ID      = <navn>.workers.dev        (domænet uden https://)

npm run deploy
```

Efter deploy henter cron-jobbet priser inden for 15 minutter, og historikken fyldes op over de næste timer.

### Eget domæne (senere)

Tilføj domænet under Workers → stroemnu → Domains, og opdatér `APP_ORIGIN` og `RP_ID`. **Bemærk:** passkeys er bundet til `RP_ID`; skifter domænet, skal brugerne oprette nye passkeys. Vælg derfor domæne før appen deles bredt.

## Google-login (valgfrit)

1. Gå til Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → "Web application".
2. Authorized redirect URI: `https://<din-adresse>/api/auth/google/callback` (lokalt: `http://localhost:5173/api/auth/google/callback`).
3. OAuth consent screen: kun scope `openid` (vi beder ikke om e-mail eller navn).
4. Sæt `GOOGLE_CLIENT_ID` (var i `wrangler.jsonc`) og `GOOGLE_CLIENT_SECRET`:
   `npx wrangler secret put GOOGLE_CLIENT_SECRET --config apps/api/wrangler.jsonc`

Knappen "Fortsæt med Google" bliver aktiv automatisk.

## Adressesøgning (valgfrit)

Opret en gratis token på dataforsyningen.dk og sæt den: `npx wrangler secret put DATAFORSYNINGEN_TOKEN --config apps/api/wrangler.jsonc`. Uden token beder appen om postnummer.

## Hemmeligheder og variabler

| Navn | Type | Krævet | Formål |
|---|---|---|---|
| `APP_ORIGIN` | var | Ja | Appens adresse (CSRF, WebAuthn, Google-redirect) |
| `RP_ID` | var | Ja | Domænet passkeys bindes til |
| `RP_NAME` | var | Ja | Navn vist i passkey-dialogen |
| `VAPID_PUBLIC_KEY` | var | Til push | Offentlig VAPID-nøgle |
| `VAPID_PRIVATE_KEY` | secret | Til push | Privat VAPID-nøgle |
| `VAPID_SUBJECT` | var | Nej | Kontakt til push-tjenester (standard: `APP_ORIGIN`) |
| `GOOGLE_CLIENT_ID` | var | Nej | Google-login |
| `GOOGLE_CLIENT_SECRET` | secret | Nej | Google-login |
| `DATAFORSYNINGEN_TOKEN` | secret | Nej | Adressesøgning |
| `STROMLIGNING_API_KEY` | secret | Nej | Personlig nøgle til Strømligning |

## Kendte forhold

- `npm audit` melder om moderate sårbarheder i `glob`/`minimatch`, som kun bruges af byggeværktøjer (workbox-build), ikke i appen.
