# 11 – Login og privatliv

Koden: `apps/api/src/routes/auth.ts`, `apps/api/src/lib/session.ts`, `apps/web/src/state/auth.tsx`.

## Hvorfor login

Appen kan bruges uden login. Login låser op for det, der kræver at serveren husker brugeren:

- **Gemte personlige indstillinger** (graf, standardvisning, sammenligningsperiode, tema, prisopdeling, skjul gamle timer, standard for påmindelser).
- **Påmindelser og notifikationer** (serveren skal sende dem).
- Placering der følger med til andre enheder.

Låste funktioner vises med en lås og teksten "Kræver login". Se [beslutning 0008](beslutninger/0008-hvad-kraever-login.md).

## Loginmetoder

| Metode | Hvordan | Hvad vi gemmer |
|---|---|---|
| **Passkey** | Fingeraftryk/ansigt/skærmlås (WebAuthn, `@simplewebauthn`). "Opret konto med passkey" laver en ny anonym konto. "Log ind med passkey" bruger en gemt passkey uden brugernavn. | Passkeyens id, offentlige nøgle og tæller |
| **E-mail og adgangskode** | Opret konto eller log ind på Indstillinger. Mindst 8 tegn. | E-mail og PBKDF2-SHA256-hash (100.000 iterationer, tilfældigt salt) – aldrig selve koden |
| **Google** | OpenID Connect med PKCE, scope `openid` | Kun Googles bruger-id (`sub`) – ikke e-mail eller navn |

En indlogget bruger kan tilføje flere passkeys, tilføje e-mail-login og forbinde Google til samme konto.

## Sessioner

- Tilfældigt token (32 bytes) i en `HttpOnly`, `Secure`, `SameSite=Lax`-cookie, gyldig 180 dage.
- Databasen gemmer kun SHA-256-hash af tokenet.
- Udfordringer (passkey og Google) gemmes i 5 minutter og kan kun bruges én gang.

## Beskyttelse

- Alle ændrende kald (`POST`, `PUT`, `DELETE`) kræver `Origin` = appens adresse og JSON-body (CSRF).
- Google-svar: `state` tjekkes, og id-tokenets udsteder, modtager og udløb valideres.
- Input valideres på serveren (påmindelser, indstillinger, push-abonnementer).
- E-mail-login: efter 5 forkerte adgangskoder låses e-mailen i 15 minutter. Ukendt e-mail og forkert kode giver samme svar og samme svartid.

## Hvad gemmes om en bruger

| Data | Hvor | Hvorfor |
|---|---|---|
| Anonymt bruger-id, oprettelsestid | `users` | Konto |
| Passkey-nøgler / Google-id | `passkeys`, `oauth_accounts` | Login |
| E-mail og hash af adgangskode (kun ved e-mail-login) | `password_accounts` | Login |
| Sessions-hash | `sessions` | Holde brugeren logget ind |
| Indstillinger inkl. postnummer og netselskab | `settings` | Personlig visning |
| Push-adresse og nøgler pr. enhed | `push_subscriptions` | Sende notifikationer |
| Påmindelser (tekst, tidspunkt, varighed, område, netselskab) | `reminders` | Påmindelser |

Ingen navne, adresser, IP-adresser eller analysedata. E-mail kun hvis brugeren vælger e-mail-login. **Slet konto** (Indstillinger) sletter alt ovenstående med det samme.

## Begrænsning

Passkeys er bundet til domænet (`RP_ID`). Skifter appen domæne, skal brugerne oprette en ny passkey. Mister en bruger alle sine passkeys og har ikke forbundet Google, kan kontoen ikke gendannes. Der er heller ingen "glemt adgangskode" for e-mail-login endnu – det kræver en mailtjeneste.
