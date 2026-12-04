# 07 – Eloverblik

Efter MVP. Giver os det, brugeren ikke selv kender.

## Hvad det giver

- **Elselskab** for brugerens målepunkt → vi kan vise prisen inkl. tillæg (når vi har kilden til tillæggene).
- **Faktisk forbrug** (typisk ca. 2 dage forsinket) → "hvad kostede min strøm i går".
- Netselskab bekræftet direkte fra målepunktet.
- Senere: solcelleproduktion.

## Flow

1. Brugeren logger ind på eloverblik.dk med MitID og opretter en token (vi linker og viser en guide).
2. Brugeren indsætter token i appen. Den gemmes kun på enheden.
3. Kald går gennem en lille Worker-proxy (sandsynligvis nødvendigt pga. CORS – verificeres). Proxyen gemmer intet.

## Elselskabets tillæg

Eloverblik giver navnet på elselskabet, ikke tillægget. Kilde til tillæg og produkter skal findes:

- Strømligning har dem, men licensen er ikke-kommerciel og "mange elselskaber" kræver aftale.
- Forsyningstilsynets elpris.dk – undersøges om data er tilgængelige.
- Elselskaberne dækker typisk bestemte dele af landet (fx Norlys, NRGI); det kan bruges til at foreslå elselskab ud fra adressen for brugere uden Eloverblik.
