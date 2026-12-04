# 05 – Påmindelser

Kernefunktion. Kræver login (fordi serveren skal kunne sende notifikationen). Koden: `apps/web/src/pages/RemindersPage.tsx`, `apps/api/src/routes/reminders.ts`, `apps/api/src/jobs/reminders.ts`.

## Brugerflow

1. **Slå notifikationer til** på enheden (knap øverst). På iPhone skal appen først føjes til hjemmeskærmen – appen forklarer det.
2. **Hvad skal køre?** Fri tekst eller hurtigvalg: Opvaskemaskine (2 t), Vaskemaskine (2 t), Tørretumbler (1,5 t), Elbil (4 t).
3. **Hvor længe?** 30 min til 6 t.
4. **Skal være færdig senest** (valgfrit), fx 07:00 → næste gang klokken er 07:00.
5. **Hvornår?**
   - 3 forslag: de billigste starttidspunkter, der ikke overlapper, med gennemsnitspris og besparelse i forhold til at starte nu.
   - **Vælg automatisk, når morgendagens priser kommer** – vises når vinduet rækker ud over de kendte priser.
   - **Eller vælg selv** – alle mulige starttidspunkter med pris.
6. **Giv besked** – når det er tid, eller 5–60 min før (standard kan ændres i indstillinger).

## To slags påmindelser

| Type | Gemmes som | Hvad sker der |
|---|---|---|
| Fast | `mode = 'fixed'`, `status = 'scheduled'`, `notify_at = start − besked før` | Cron hvert minut sender notifikationen |
| Automatisk | `mode = 'auto'`, `status = 'awaiting_prices'`, `window_start`/`window_end` | Når priserne for hele vinduet er hentet (cron hvert kvarter), beregner serveren billigste start for brugerens netselskab, sender "Billigste tid fundet: start kl. 02:00", og påmindelsen bliver `scheduled` |

Kommer priserne ikke i tide, bliver påmindelsen `failed`, og brugeren får besked.

## Algoritme

Glidende vindue over kvarterpriser (`cheapestWindows` i `packages/core/src/windows.ts`): for hvert muligt start summeres prisen for varigheden; de laveste vælges, så ingen overlapper. Varighed rundes op til hele kvarterer. Vinduer med huller i data springes over.

## Begrænsninger

- Højst 20 aktive påmindelser pr. bruger.
- Start højst 48 timer frem.
- Gamle påmindelser slettes efter 30 dage.

## Push

- Web Push med VAPID (`@block65/webcrypto-web-push`, `aes128gcm` – virker også hos Apple).
- Serveren gemmer pr. enhed: push-adresse og to offentlige nøgler. Udløbne abonnementer (404/410) slettes automatisk.
- Notifikationen åbner `/paamindelser` ved tryk.
- Testet lokalt: påmindelse bliver sendt og markeret som sendt. Rigtig levering til en telefon kræver HTTPS og testes efter deploy.
