# Osakevahdin tila

Päivitetty 2027-01-02. Lue tämä ensin ja päivitä samassa PR:ssä, kun jokin alla oleva muuttuu.

## Nykytila

- Alpha v2.22.0 on kehityskanava ja selvästi tuotantoa (`main`) edellä. Kanavat: [README](README.md#kanavat).
- Alpha hakee minkä tahansa osakkeen tai ETF:n Workerin reitiltä `/instrument`. Worker julkaistaan vain `main`ista.
  Vanha Worker vastaa joka polkuun kiinteällä listalla; Alpha tunnistaa sen ja kertoo, ettei hakua vielä tueta.

- Osinkokoneet ja Rocket Radar tulevat koko markkinan hausta (`scripts/build-insights.mjs` `main`issa, enintään 4 h välein).
  Haku julkaisee 75 parasta, kaikki pisteytetyt suomalaiset ja 20 parasta jokaisesta osinkomaasta. Osinkomaat ovat
  Suomi, Ruotsi, Tanska, Norja, USA, Alankomaat, Iso-Britannia, Kanada ja Puola. Viidestä viimeisestä mukaan pääsevät vain
  yhtiöt, joiden oma kotimaa on sama maa. Riskivertailu lasketaan selaimessa `/instrument`-vastauksista.
- Osinkokoneiden suodatin käyttää yhtiön kotimaata, Rocket Radarin pörssiä. "Helpot maat" = lähdevero ei jää sijoittajan
  selvitettäväksi. `engine/dividend-tax.mjs` on samana tiedostona Alphassa ja `main`issa: muuta molempia.

- Osinkotuotto lasketaan yhden vuoden osingoista (`yearOfDividends`). Säännöllisen osingon päälle tullut uusi väli- tai
  lisäosinko jää erilleen kenttään `extra_yield_pct`, kunnes se toistuu. Korjaus vaikuttaa listoihin ja Workeriin vasta,
  kun sama `worker/instrument-data.mjs` on `main`issa.

- Osinkokortit näyttävät lähdeveron ja paremman tilin (`engine/dividend-tax.mjs`). Säännöt ovat Verohallinnolta ja
  perittävät prosentit Nordnetiltä, tarkistettu 2.1.2027. Maa on yhtiön kotimaa: ulkomaiset yhtiöt Pohjoismaiden ja
  Euronextin listoilla on luetteloitu ISINin mukaan. Maa, jolle ei ole lähdettä, ei saa lukuja.
  Tarkista luvut vuosittain ja kun verosopimus muuttuu (Ranskan uusi sopimus 1.1.2027).

- Storebrand Japan A EUR puuttuu Rahastoraportista. Sen NAV tulee `market-data.json`-syötteestä (Nordnetin sivu), ja
  rahastohaku löytää sen nimellä ja ISINillä (`OWN_FEED_FUNDS`, `engine/public-nav-backup.mjs`).

- Hälytykset: Workerin Durable Object `AlertBox` tarkistaa kurssit 5 min välein ja lähettää push-ilmoitukset.
  Palvelimella on vain tunnukset, nimet, rajat ja push-osoite. Laitteen tunniste on `localStorage`ssa (`osakevahti.alpha.alerts.v1`).

## Tärkeät tiedostot

- `index.html`: koko käyttöliittymä ja laskenta. `engine/*.mjs`: erikseen testattavat moduulit.
- `engine/instrument-client.mjs`: osakekohtaiset haut (3 rinnakkain, välimuisti 5 min).
- `worker/instrument-data.mjs`: kurssi-, riski- ja pistelaskenta. Workerin ja markkinahaun yhteinen, joten kaava on yhdessä paikassa.
- `worker/alerts.mjs`: hälytyssäännöt ja ajastus. `worker/webpush.mjs`: ilmoituksen salaus ja allekirjoitus.
- Uusi moduuli on lisättävä kolmeen paikkaan: `sw.js`, `scripts/build-alpha-pages.mjs` ja
  `alpha-cloudflare-auto-deploy.yml`. `sw.js`:n välimuistin nimi vaihtuu joka julkaisussa.

## Havainnot

- Yahoon uutishaku ei löydä Helsingin osakkeita tunnuksella, mutta yhtiön nimellä löytää.
- `ubuntu-latest` on 26.04, johon Playwright 1.57 ei asennu. Työnkulut käyttävät `ubuntu-24.04`ää.
- `portfolio-status.json` sisältää usein tyhjän `market_context`-olion. Se ei saa korvata oikeaa markkinakontekstia.
- Pörssipyhät lasketaan säännöillä (Helsinki ja New York); poikkeukselliset sulkupäivät jäävät huomaamatta.
- `tests/phase1/` ei ole Alphan portissa. Siellä on kolme testiä, jotka odottavat vanhaa NAV-päivän käsittelyä.

- Yahoon markkinahaku vaatii istuntotunnisteen, jonka haku voi vastata HTTP 429. Silloin edellinen lista jää voimaan.
- Lontoon kurssit ovat Yahoossa pennyinä ja osingot puntina. `worker/instrument-data.mjs` muuttaa kurssit punniksi, ja
  markkinahaku korjaa Yahoon 100 kertaa liian pienen osinkotuoton.
- ISINin maatunnus voi erehtyä: amerikkalaisella talletustodistuksella on US-ISIN ja Experianilla (Jersey) GB-ISIN.
  Lontoon yhtiöiden kotipaikka on tarkistettu GLEIF-rekisteristä (api.gleif.org, haku ISINillä). Varsovan
  yhtiöille lähteissä ei ole ISIN-listaa, joten kortti sanoo kotimaan päätellyksi. Sama koskee New Yorkia, koska ADR-luettelo ei ole täydellinen.

## Avoimet

- Tuotto ei erottele valuuttakurssin vaikutusta, koska ostohetken kurssia ei tallenneta.
- Draft-PR #105 (suuri tutkimushaara) ja noin 30 muuta vanhaa PR:ää odottavat päätöstä.
