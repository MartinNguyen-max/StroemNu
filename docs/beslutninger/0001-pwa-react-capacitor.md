# 0001 – PWA med React, TypeScript og Vite; Capacitor senere

**Status:** Besluttet 4. dec. 2026

## Kontekst
Appen skal starte som PWA, men kunne komme i App Store og Google Play senere. Udvikleren kender TypeScript, React og Vite og har ingen Mac.

## Beslutning
React 19 + TypeScript + Vite + `vite-plugin-pwa`. Senere pakkes samme kodebase med Capacitor. iOS-builds kan laves på GitHub Actions' macOS-maskiner.

Vi bruger ingen router- eller state-biblioteker: appen har fire sider og lidt tilstand, så en lille egen router (`lib/router.tsx`) og React Context er nok og holder bundlen lille.

## Alternativer
- **Flutter:** tung og langsom som PWA (dårlig Lighthouse-score), og ny teknologi for udvikleren.
- **React Router / Zustand:** gode værktøjer, men ikke nødvendige i denne størrelse.
