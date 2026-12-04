# 0009 – Postnummer som standard, adresse valgfrit

**Status:** Besluttet 4. dec. 2026

## Kontekst
Ønsket var at brugeren skriver sin adresse. Men den gratis adressetjeneste DAWA er lukket (svarer 401), Dataforsyningens afløser kræver token, og Strømlignings kort over netselskabernes områder kræver API-nøgle.

## Beslutning
Brugeren skriver sit postnummer. Netselskabet findes via Strømligning; dækker flere netselskaber postnummeret, vælger brugeren selv (vist med andel af arealet). Sættes `DATAFORSYNINGEN_TOKEN`, kan brugeren i stedet søge på adresse – vi bruger kun postnummeret fra den.

## Begrundelse
Virker med det samme uden nøgler, og vi gemmer mindre persondata (kun postnummer).
