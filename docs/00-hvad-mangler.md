# 00 – Hvad mangler, og hvad skal vi nu?

Opdateret 5. december 2026. **Start her** i en ny session. Ret listen, når noget er gjort.

Appen er live på https://stroemnu.martintn09.workers.dev (Cloudflare). Hvad der er bygget: [08 – Faser og status](08-faser.md).

## Nu – i denne rækkefølge

1. **Mere feedback fra brugeren.** 5. dec. er første runde lavet: timetal og pris på alle søjler i grafen, kvarterer ved tryk ([0011](beslutninger/0011-graf-med-tal-og-kvarterer.md); brugeren vil beholde den lodrette søjlegraf), sammenligning med samme time de sidste dage, "Tilbage til i dag", "Billigste time" og listen under grafen fjernet, e-mail-login ([0012](beslutninger/0012-login-med-email.md)). Anden runde 5. dec.: "Vis de næste 7 dage" med prognose ([0013](beslutninger/0013-prognose-vises-nu.md)). Påmindelser og indstillinger kan nu ses og prøves uden login ([0008](beslutninger/0008-hvad-kraever-login.md)). Spørg brugeren, hvad næste skridt er. Design: [12 – Design](12-design.md).
2. **Tjek appen online.**
   - Kommer priserne ind automatisk? (`/api/status` → `pricesUntil`)
   - Opret konto med passkey på telefonen.
   - Push-notifikation på Android og på iPhone (iPhone: appen skal være føjet til hjemmeskærmen).
   - Mål Lighthouse på den rigtige adresse.
3. **Glemt adgangskode** til e-mail-login (kræver en mailtjeneste – fx Cloudflare Email eller Resend). Spørg brugeren.
4. **Google-login.** Brugeren opretter en OAuth-klient i Google Cloud med redirect `https://stroemnu.martintn09.workers.dev/api/auth/google/callback` og giver Claude client id og secret. Guide: [10 – Drift](10-drift.md#google-login-valgfrit).
5. **Kontrol af priser.** Kør `npm run validate:prices` (kræver lokal Worker) for:
   - Aal El-Net og Læsø Elnet (rettet, ikke kontrolleret igen)
   - de 8 der ikke blev nået: Ravdex, Sunds Net, Tarm Elværk Net, TREFOR El-net, TREFOR El-net Øst, Veksel, Vores Elnet, Zeanet
   - Gentag nogle dage, og markér selskaber som `verified` i `packages/core/src/gridCompanies.ts`.
   - NKE-Elnet og Videbæk Elnet har ingen tarif i datasættet – undersøg.
6. **Skærmbilleder i README.**

## Brugeren skal beslutte / gøre

- **Eget domæne.** Køb og vælg før appen deles bredt – passkeys er bundet til domænet, så skift senere kræver nye passkeys.
- **Google OAuth-klient** (se ovenfor).
- **Adressesøgning (valgfrit):** gratis token fra dataforsyningen.dk. Uden den bruges postnummer.

## Senere

- **Bedre prognose** (trin 2 med vind og sol) og måling mod de rigtige priser og Strømligning – [06](06-prognose.md).
- **Eloverblik:** hent elselskab og forbrug automatisk – [07](07-eloverblik.md).
- Elselskabernes tillæg (kræver en kilde).
- Kommerciel brug: tjek vilkår for Energi Data Service.
- Capacitor og app-butikker, widgets, solceller.
- `npm audit`: moderate sårbarheder i byggeværktøjer (ikke i appen).

Alle åbne spørgsmål om data: [09 – Åbne punkter](09-skal-verificeres.md).

## Godt at vide

- Commit og push direkte til `main`.
- Deploy: `npm run deploy` fra roden (kræver `npx wrangler login`). Nye migrationer først: `npm run db:migrate:remote --workspace @stroemnu/api`.
- Lokalt: `npm run dev:api` og `npm run dev:web`, åbn http://localhost:5173. Hent priser første gang med
  `curl.exe "http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*"`.
- Starter Workeren på 8788 i stedet for 8787, kører en gammel server stadig – luk den først.
