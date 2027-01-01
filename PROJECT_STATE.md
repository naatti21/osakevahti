# Osakevahdin tila

Päivitetty 2026-12-31. Lue tämä ensin ja päivitä samassa PR:ssä, kun jokin alla oleva muuttuu.

## Nykytila

- Alpha v2.20.1 on kehityskanava ja selvästi tuotantoa (`main`) edellä. Kanavat: [README](README.md#kanavat).
- Alpha hakee minkä tahansa osakkeen tai ETF:n Workerin reitiltä `/instrument`. Worker julkaistaan vain `main`ista.
  Vanha Worker vastaa joka polkuun kiinteällä listalla; Alpha tunnistaa sen ja kertoo, ettei hakua vielä tueta.

- Osinkokoneet ja Rocket Radar tulevat koko markkinan hausta (`scripts/build-insights.mjs` `main`issa, enintään 4 h välein).
  Haku julkaisee 75 parasta sekä kaikki pisteytetyt suomalaiset. Riskivertailu lasketaan selaimessa `/instrument`-vastauksista.

- Osinkotuotto lasketaan yhden vuoden osingoista (`yearOfDividends`). Säännöllisen osingon päälle tullut uusi väli- tai
  lisäosinko jää erilleen kenttään `extra_yield_pct`, kunnes se toistuu. Korjaus vaikuttaa listoihin ja Workeriin vasta,
  kun sama `worker/instrument-data.mjs` on `main`issa.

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
- Lontoon osakkeet puuttuvat hausta ja pisteistä, koska niiden kurssit ovat pensseinä.

## Avoimet

- Tuotto ei erottele valuuttakurssin vaikutusta, koska ostohetken kurssia ei tallenneta.
- Draft-PR #105 (suuri tutkimushaara) ja noin 30 muuta vanhaa PR:ää odottavat päätöstä.
