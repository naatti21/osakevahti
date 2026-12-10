# AGENTS.md – ohjeet tekoälyagenteille (Codex, Claude ym.)

Osakevahti on henkilökohtainen PWA salkun, stop-tasojen, rahastojen NAV-arvojen ja
omistuskohtaisten uutisten seurantaan. Käyttäjä käyttää sitä Android-puhelimella.

## Haarat – tarkista aina ensin

- **`deploy/osakevahti-alpha-20261013`** on aktiivinen kehityshaara ja Alpha-julkaisuhaara.
  Push tähän haaraan käynnistää täyden laatuportin ja sen läpäistyä automaattisen
  julkaisun Cloudflare Pagesiin (`osakevahti-alpha-naatti21.pages.dev`).
- **`main`** on vanha v1-tuotanto (`naatti21.github.io/osakevahti/`). Älä muuta sitä,
  ellei käyttäjä erikseen pyydä.
- Kehitys etenee pinottuina PR:inä (PR:n pohja voi olla toinen feature-haara).
  Katso aina PR:n todellinen base- ja head-haara ennen kuin teet johtopäätöksiä.

## Ehdottomat säännöt

- **Kukaan agentti ei yhdistä PR:ää, päivitä `main`ia tai julkaise mitään ilman käyttäjän
  nimenomaista lupaa.** Katselmoija ei muuta koodia, testiodotuksia tai haaroja.
- Älä heikennä, ohita tai merkitse epävakaaksi testiä saadaksesi CI:n vihreäksi.
  Tarkistukset ovat tarkoituksella fail-closed.
- API-avaimia, Cloudflare-tokeneita tai henkilökohtaisia omistuksia ei koskaan
  commitoida, lokiteta eikä kirjoiteta PR-kommentteihin. Avaimet kuuluvat selaimen
  `localStorage`en tai GitHubin / Workerin secreteihin.
- Älä väitä testiä läpäistyksi, jos et nähnyt sen tulosta. Ilmoita PASS / FAIL /
  PARTIAL / NOT RUN ja testattu täysi commit-SHA.

## Kieli

Kirjoita katselmoinnit, PR-kuvaukset ja kommentit **suomeksi**. Koodin tunnisteet saavat
olla englanniksi.

## Katselmoinnin painopisteet (tärkein ensin)

1. **Rahalliset luvut**: arvostus, valuuttamuunnokset, hankintahinta, stop-tasot
   (oma stop, trailing, ATR 14 × 2,5), NAV-arvot. Väärä luku on vakavampi kuin rikkinäinen
   ulkoasu. Puuttuva tieto näytetään puuttuvana, ei nollana, NaN:ina tai arvattuna.
2. **Instrumentin identiteetti**: ISIN-/symbolitunnistus ei saa sitoa dataa väärään
   instrumenttiin. Epävarma tunnistus vaatii käyttäjän vahvistuksen (NAV consent).
3. **Tietoturva ja yksityisyys**: ks. ehdottomat säännöt yllä.
4. **Datan haku**: Worker, julkiset NAV-lähteet ja Frankfurter voivat olla poissa;
   viimeisin onnistunut tieto säilyy ja vanhentuneisuus näkyy käyttäjälle.
5. **PWA ja service worker** (`sw.js`): välimuistin versio päivittyy, kun välimuistissa
   olevat tiedostot muuttuvat; vanha versio ei saa jäädä henkiin.
6. **OCR-tuonti** (`image-reader.js`, `alpha-import-engine.mjs`, `engine/`): tuodut rivit
   tarkistetaan ennen tallennusta.
7. **Mobiili**: toimii kapealla näytöllä ilman ylivuotoa.

Älä kommentoi pelkkiä tyyliasioita, ellei niistä seuraa bugia.

## Testit

- `npm test` – Playwright-selaintestit (ei OCR-stressiä)
- `npm run test:engine` – tuontimoottorin yksikkötestit
- `npm run test:qa-import` – QA8-lähdeidentiteettitestit
- `npm run test:alpha-public-nav` – julkiset NAV-lähteet
- `npm run test:ocr` – OCR-stressi

Lisätietoa QA-prosessista: `docs/QA-HANDOFF.md`. Julkaisusta:
`docs/ALPHA-AUTOMATIC-CLOUDFLARE-DEPLOY.md`.

## Rajaus

Osakevahti on päätöksenteon apuväline. Se ei tee kauppoja, eikä siihen lisätä
toimeksiantojen lähettämistä.
