# Osakevahti

Kevyt henkilökohtainen PWA salkun, suojatasojen ja omistuskohtaisten uutisten seurantaan.
Projektin nykytila, avoimet asiat ja tehdyt päätökset: [PROJECT_STATE.md](PROJECT_STATE.md).

## Kanavat

| Kanava | Haara | Osoite |
|---|---|---|
| Tuotanto | `main` | https://naatti21.github.io/osakevahti/ |
| Alpha | `deploy/osakevahti-alpha-20261013` | https://osakevahti-alpha-naatti21.pages.dev/ |

Merge Alpha-haaraan julkaisee Alphan automaattisesti testien jälkeen
([ohje](docs/ALPHA-AUTOMATIC-CLOUDFLARE-DEPLOY.md)). Merge `main`iin julkaisee tuotannon, datasyötteet ja,
jos `worker/` muuttui, kurssipalvelun, jota molemmat kanavat käyttävät.

## Mistä tiedot tulevat

- **Omistukset** tallennetaan vain selaimen `localStorage`en. Repossa ei ole henkilökohtaista salkkua eikä API-avaimia.
- **Osakkeet ja ETF:t:** Cloudflare Workerin `GET /instrument?symbol=KNEBV.HE` palauttaa yhden listauksen kurssin,
  ATR(14):n, 20 päivän huipun ja pohjan, Rocket Radar- ja osinkopisteet sekä uutiset (lähde Yahoo Finance).
  Palveluun lähtee vain tunnus. Käyttäjä ei tarvitse API-avainta.
- **Yhteiset syötteet** (GitHub Pages): markkinakonteksti, rahastojen NAV-arvot sekä Osinkokoneet- ja Rocket Radar
  -listat, jotka haetaan koko markkinasta (Pohjoismaat, Radarissa myös USA, Amsterdam, Pariisi ja Saksa).
- **Valuutat:** Frankfurter. Jos kurssia ei saada, viimeisin onnistunut säilyy ja luku merkitään arvioksi.
- **Käsin syötetty kurssi** on voimassa, kunnes markkinadatasta saadaan sitä uudempi kauppa.

Kurssi hylätään, jos sen valuutta ei ole sama kuin omistuksen. Pensseinä noteerattuja Lontoon osakkeita ei tueta.

## Suojatasot

Riskivahti laskee:

- käyttäjän oman stopin
- trailing-stopin korkeimmasta sovelluksen näkemästä kurssista tai 20 päivän huipusta
- ATR-tason: 20 päivän huippu (tai nykykurssi, jos se on korkeampi) − 2,5 × ATR(14)

Aktiivinen suojataso on näistä korkein. Pörssin ollessa kiinni viimeisin päätöskurssi on ajantasainen.
Jos salkun jokin hinta puuttuu, painot ja riskibudjetti jätetään laskematta, mutta suojatasot näkyvät.

Tämä on päätöksenteon apuväline. Se ei tee kauppoja.

## Rajoitus: ei hälytyksiä sovelluksen ollessa kiinni

Selain ei valvo kursseja taustalla. Tasot tarkistetaan, kun sovellus on auki ja päivittyy.
Aidot push-hälytykset vaatisivat erillisen taustavahdin.

## CSV

Sarakkeet:

`symbol,name,quantity,buy_price,currency,account,provider_symbol,manual_stop,trailing_pct,risk_class`

`risk_class`: `low`, `medium` tai `high`.

## Tietoturva

Älä koskaan commitoi API-avaimia tai henkilökohtaisia omistuksia julkiseen repoon.

## QA ja kehitystyö

GitHub-keskitetyn riippumattoman QA:n työohje: [docs/QA-HANDOFF.md](docs/QA-HANDOFF.md).

- `npm test`: perus-Playwright; ei sisällä OCR-stressiä.
- `npm run test:qa-import`: QA8:n 15 lähdeidentiteetin regressiota (tuotantofunktiot, stubbattu resolveri/tallennus).
- `npm run test:ocr`: synteettisten kuvien oikea Tesseract-OCR ja kirjaston latausdiagnostiikka.

**Huom:** päällä oleva OCR/QA-työnkulun vihreä status ei yksin todista kaikkien testien läpäisyä: PR:n advisory-ajoissa katso testivaiheen `outcome`, JSON-raportti ja varoitukset. Riippumaton QA:n GO ja käyttäjän lupa tarvitaan ennen mergeä/deployta.
