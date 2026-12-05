# 0013 – Simpel prognose for 7 dage vises nu

**Status:** Besluttet 5. dec. 2026 (ændrer [0004](0004-egen-prognose.md))

## Beslutning
Under dagens graf er der en knap "Vis de næste 7 dage". Den viser 7 grafer: rigtige priser, hvor de findes (typisk i morgen efter kl. 13), og ellers vores egen baseline-prognose. Prognosen er tydeligt markeret (mærkat "Prognose", stribede søjler) med en forklaring af, hvordan den er regnet ud. Se [06 – Prognose](../06-prognose.md).

## Begrundelse
Brugeren vil have prognosen nu, også før den er målt mod Strømlignings. Den er ærligt markeret som en prognose.

## Konsekvenser
- Prognosen beregnes i browseren ud fra de 31 dages spotpriser, som appen allerede henter. Den kræver ingen ny server eller ny tabel.
- Måling mod de rigtige priser og en bedre model med vind og sol (trin 2) mangler stadig.
