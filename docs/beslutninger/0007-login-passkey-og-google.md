# 0007 – Login med passkey og Google, uden e-mail

**Status:** Besluttet 4. dec. 2026. E-mail-login tilføjet med [0012](0012-login-med-email.md).

## Beslutning
To loginmetoder: passkey (WebAuthn) og Google (OpenID Connect, kun scope `openid`). Vi gemmer ingen e-mail eller navn – kun et anonymt bruger-id. Se [11 – Login og privatliv](../11-login.md).

## Begrundelse
- Passkey: ingen adgangskoder, ingen tredjepart, 0 kr.
- Google: kendt for brugerne og et alternativ, hvis man ikke har passkeys.
- E-mail-login fravalgt: kræver en mailtjeneste og gemmer persondata.

## Konsekvenser
Ingen gendannelse via e-mail. Brugere kan tilføje flere passkeys og forbinde Google som backup.
