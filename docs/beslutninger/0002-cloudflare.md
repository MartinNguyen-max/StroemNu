# 0002 – Cloudflare Workers, D1 og Cron Triggers

**Status:** Besluttet 4. dec. 2026. Erstatter tidligere forslag om Vercel + Supabase og GitHub Actions som datajob.

## Kontekst
Påmindelser kræver en backend med database og planlagte kørsler hvert minut. Budget: 0 kr. Mulighed for indtjening senere skal ikke blokeres.

## Beslutning
Én Cloudflare Worker serverer appen (statiske filer), API'et og kører cron-jobs. Data i D1 (SQLite).

## Begrundelse
- Gratisplanen dækker alt og må bruges kommercielt. Vercels gratisplan (Hobby) er kun til ikke-kommerciel brug og kører kun planlagte opgaver én gang i døgnet.
- Én platform i stedet for tre (hosting + database + jobkørsel).
- Cron hvert minut er nødvendigt for påmindelser.

## Konsekvenser
- Kørsler skal holdes små pga. CPU-grænsen på gratisplanen. Derfor filtreres tarifhentning i forespørgslen, og historik fyldes op lidt ad gangen.
- `wrangler` kræver Cloudflare-login for deploy.
