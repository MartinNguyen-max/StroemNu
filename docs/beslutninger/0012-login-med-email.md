# 0012 – Login med e-mail og adgangskode

**Status:** Besluttet 5. dec. 2026 (ændrer [0007](0007-login-passkey-og-google.md))

## Beslutning
Ud over passkey og Google kan man oprette konto med e-mail og adgangskode. Det er nu den første loginmetode på siden. Se [11 – Login og privatliv](../11-login.md).

## Begrundelse
Brugeren ønsker en kendt loginmetode, der virker på alle enheder.

## Konsekvenser
- Vi gemmer e-mail for de brugere, der vælger det. Adgangskoden gemmes kun som PBKDF2-hash.
- Ingen "glemt adgangskode" endnu – det kræver en mailtjeneste.
