# 12 – Design

Koden: `apps/web/src/styles.css`.

## Idé

Elprisen følger døgnet – billig om natten, dyr om eftermiddagen. Designet tager udgangspunkt i nattehimlen over fjorden og elnettets egne signaler: en dyb, kold blå som base, prisniveauer i rolige naturfarver, og **signal-gul (som på højspændingsskilte) kun til "nu"-markøren**. Det ene markante element er den store pris lige nu; alt andet er stille.

## Farver

| Navn | Mørk | Lys | Brug |
|---|---|---|---|
| Fjord (baggrund) | `#0d1f26` | `#eef3f2` | Baggrund |
| Flade | `#132b33` | `#ffffff` | Paneler, felter |
| Tekst | `#e6efed` | `#0f2a31` | Tekst, primærknap |
| Billig (havgrøn) | `#3fb68f` | `#1f8a68` | Billige timer |
| Normal (sten) | `#8ea3a7` | `#8a9ea2` | Normale timer |
| Dyr (glødetråd) | `#e9893f` | `#c4651c` | Dyre timer |
| Nu (signalgul) | `#f4cf3f` | `#a77f00` | Kun "nu"-markøren i grafen |

Tema følger enheden; indloggede kan vælge lyst eller mørkt.

## Typografi

- **Bricolage Grotesque** (variabel, selvhostet via Fontsource – ingen kald til Google Fonts). Én familie til alt.
- Tal med faste bredder (`tabular-nums`), så priser står pænt under hinanden.
- Skala: 0,8125 / 1 / 1,25 / 1,5625 rem, og prisen lige nu i 3,5–5,25 rem.

## Principper

- Én kolonne, venstrestillet, maks. 34 rem bred – appen bruges mest på telefonen.
- Grafen er lodrette søjler med timetal under og pris over hver søjle ([0011](beslutninger/0011-graf-med-tal-og-kvarterer.md)). Søjlerne er knapper; tryk åbner timen til fire kvarter-søjler på en tonet baggrund. Søjlerne starter ved 0 kr.
- "Nu" markeres med en signalgul lodret linje. En tekstlig opsummering gør grafen tilgængelig for skærmlæsere.
- Timer der er gået, nedtones.
- Ingen animationer ud over skift på kontakter; `prefers-reduced-motion` respekteres.
- Synligt fokus på alle kontroller. Tilgængelighed: Lighthouse 100.
- Fejl og tomme tilstande siger, hvad der skete, og hvad man kan gøre.
