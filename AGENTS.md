# AGENTS.md – ohjeet tekoälyagenteille

Osakevahti on henkilökohtainen PWA salkun, stop-tasojen ja omistuskohtaisten uutisten seurantaan.
Se toimii GitHub Pagesissa staattisena sivuna (`index.html`, `sw.js`, `image-reader.js`).
Kurssidata kulkee Cloudflare Workerin (`worker/worker.js`) kautta, ja testit ovat Playwrightilla (`tests/e2e/`).

## Kieli

- Kirjoita katselmoinnit, PR-kuvaukset ja kommentit **suomeksi**.
- Koodin muuttujat ja tunnisteet saavat olla englanniksi.

## Katselmoinnin painopisteet (tärkein ensin)

1. **Tietoturva**: API-avaimia (esim. Finnhub) tai henkilökohtaisia omistuksia ei saa päätyä
   repoon, lokeihin tai julkiseen sivuun. Avaimet kuuluvat vain selaimen `localStorage`en tai
   Workerin secreteihin (`FINNHUB_API_KEY`).
2. **Laskennan oikeellisuus**: stop-logiikka (oma stop, trailing-stop, ATR 14 × 2,5,
   varataso riskiluokan mukaan), valuuttamuunnokset ja hälytysrajat. Väärä luku on vakavampi
   kuin rikki mennyt ulkoasu.
3. **Datan haku**: virheiden käsittely, kun Finnhub, Frankfurter tai Worker ei vastaa;
   appin pitää säilyttää viimeisin onnistunut tieto eikä näyttää nollaa tai NaN:ia.
4. **Service worker**: jos `sw.js`:n välimuistiin tallennettavat tiedostot muuttuvat,
   tarkista että välimuistin versio päivittyy, ettei käyttäjä jää vanhaan versioon.
5. **Mobiilikäyttö**: käyttäjä käyttää appia Android-puhelimella, joten muutosten pitää toimia
   kapealla näytöllä.

Älä kommentoi pelkkiä tyyli- tai muotoiluasioita, ellei niistä seuraa bugia.

## Testit

- `npm test` ajaa Playwright-testit (OCR-stressitestit pois).
- Uudelle toiminnallisuudelle kannattaa lisätä testi `tests/e2e/`-kansioon.
- GitHub Actionsin `Quality gate` ajaa testit jokaiselle PR:lle.

## Rajaus

Osakevahti on päätöksenteon apuväline. Se ei tee kauppoja, eikä siihen pidä lisätä
toimeksiantojen lähettämistä.
