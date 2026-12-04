# 08 – Faser og status

Opdateret 4. december 2026.

| Fase | Indhold | Status |
|---|---|---|
| **0 – Verificering** | Datasæt, tariffer, elafgift, Strømligning, adressesøgning | ✅ Færdig (åbne punkter i [09](09-skal-verificeres.md)) |
| **1 – Fundament** | Monorepo, TypeScript, lint, Vitest, Worker + D1, datajob | ✅ Færdig |
| **2 – Prisvisning** | Postnummer → netselskab, totalpris, time/kvarter, graf, "billigt nu?" 7/30 dage, historik, kontrol mod Strømligning | ✅ Færdig |
| **3 – PWA** | Offline, installérbar, mørk/lys tilstand, ikoner, Lighthouse | ✅ Bygget – Lighthouse måles igen efter deploy |
| **4 – Login og påmindelser** | Passkey, Google, indstillinger, push, faste og automatiske påmindelser | ✅ Bygget – Google slås til når OAuth-klient er oprettet |
| **Deploy** | Cloudflare-konto, D1 i skyen, hemmeligheder | ✅ Live på https://stroemnu.martintn09.workers.dev – eget domæne senere |
| **5 – Prognose** | Egen model, måling mod Strømligning | Ikke startet – [06](06-prognose.md) |
| **6 – Eloverblik** | Elselskab, forbrug | Ikke startet – [07](07-eloverblik.md) |
| **7 – Senere** | Solceller, widgets, Capacitor + app-butikker | Ikke startet |

## Næste skridt

1. Styling.
2. Test push-notifikationer på en rigtig Android-telefon og iPhone.
3. Kør `npm run validate:prices` for Aal, Læsø og de 8 selskaber der ikke blev nået, og gentag et par dage.
4. Opret Google OAuth-klient og slå Google-login til.
5. Skærmbilleder i README.
