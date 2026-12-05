# StrømNu – dokumentation

StrømNu er en gratis, reklamefri og open source app, der viser elprisen i Danmark time for time og minder brugeren om at bruge strøm, når den er billig.

| Dokument | Indhold |
|---|---|
| [00 – Hvad mangler](00-hvad-mangler.md) | **Start her:** hvad der mangler, og hvad vi skal nu |
| [01 – Projekt og afgrænsning](01-projekt.md) | Formål, målgruppe, hvad der er med og ikke med |
| [02 – Datakilder](02-datakilder.md) | API'er, datasæt, licenser og begrænsninger |
| [03 – Prisberegning](03-prisberegning.md) | Hvordan totalprisen regnes ud, og hvordan den kontrolleres |
| [04 – Arkitektur](04-arkitektur.md) | App, Cloudflare Worker, database og datajob |
| [05 – Påmindelser](05-paamindelser.md) | "Mind mig om at starte opvasken" – flow og teknik |
| [06 – Prognose](06-prognose.md) | Plan for vores egen prisprognose (efter MVP) |
| [07 – Eloverblik](07-eloverblik.md) | Plan for forbindelse til brugerens egne data (efter MVP) |
| [08 – Faser og status](08-faser.md) | Hvad er bygget, og hvad mangler |
| [09 – Åbne punkter](09-skal-verificeres.md) | Det der stadig skal undersøges |
| [10 – Drift og udvikling](10-drift.md) | Kom i gang lokalt, test, deploy, hemmeligheder |
| [11 – Login og privatliv](11-login.md) | Passkey, Google, sessioner og hvilke data vi gemmer |
| [12 – Design](12-design.md) | Farver, typografi og principper |
| [Beslutninger](beslutninger/) | Én fil pr. beslutning – hvorfor vi valgte som vi gjorde |
| [Validering](validering/) | Rapporter fra kontrollen af prisberegningen mod Strømligning |

## Konventioner

- Al dokumentation er på **dansk**, fordi appen udelukkende er dansk.
- Kode, variabelnavne og commit-beskeder er på engelsk; kommentarer i koden er på dansk.
- Nye beslutninger skrives som en ny fil i `beslutninger/` med næste nummer. En beslutning ændres ikke bagefter; den erstattes af en ny, der henviser til den gamle.
