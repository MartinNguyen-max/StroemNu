# 09 – Åbne punkter

## Verificeret (4. dec. 2026)

- [x] `DayAheadPrices` er det aktuelle datasæt med 15-min-opløsning; `Elspotprices` stoppede 30/9-2025.
- [x] Morgendagens priser ligger klar om eftermiddagen dagen før.
- [x] `DatahubPricelist`: struktur, Energinets koder (40000, 41000, EA-001) og netselskabernes "Nettarif C"-koder.
- [x] Elafgift 2026–2027: 0,008 kr/kWh (EU-minimum).
- [x] Vores totalpris = Strømlignings for 25 netselskaber (0,000 øre afvigelse), herunder Kimbrer (tarif 0 kr.), Dinel, N1-344 og Forsyning Elnet.
- [x] Strømligning: licens, rate limits, netselskab ud fra postnummer, 7-dages prognose (168 timer).
- [x] Strømlignings netselskabsområder (GeoJSON) kræver API-nøgle.
- [x] DAWA svarer `401` – adressesøgning kræver nu token fra Dataforsyningen.
- [x] Min Strøm API kræver betalt abonnement.
- [x] Passkey-login, påmindelser og afsendelse af push virker lokalt (ende-til-ende-test).

## Mangler

- [ ] Kontrollér Aal El-Net og Læsø Elnet igen efter rettelsen, og kør kontrollen for de 8 selskaber der ikke blev nået (Ravdex, Sunds Net, Tarm, TREFOR, TREFOR Øst, Veksel, Vores Elnet, Zeanet): `npm run validate:prices -- --companies aal_el-net_c,laesoe_elnet_c,...`
- [ ] NKE-Elnet og Videbæk Elnet: ingen "Nettarif C" fundet i datasættet – prisen vises uden nettarif.
- [ ] Dataforsyningens adressesøgning: test svarformatet med en rigtig token.
- [ ] Web Push på iPhone (kræver installeret PWA, iOS 16.4+) – test efter deploy.
- [ ] Cloudflare Free: CPU-tid pr. cron-kørsel ved tarif-hentning – overvåg efter deploy.
- [ ] Energi Data Service: vilkår for kommerciel brug (relevant hvis appen en dag skal tjene penge).
- [ ] Eloverblik API: CORS, token-levetid, om elselskab står i målepunktsdata.
- [ ] Kilde til elselskabernes tillæg (elpris.dk m.fl.).
- [ ] Energinets datasæt for vind-/solprognoser (til egen prognose).
