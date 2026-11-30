# Osakevahti – yksi kehitysjono / tilanne 30.11.2026

> **Tämä on sovelluksen kehityksen kanoninen tilannekuva.**
> Tavoite: ei enää ketjutettuja väliaikaisia PR:iä, joiden sisältö unohtuu.
> Päivitä tämä tiedosto aina, kun julkaisuportti, päähaara tai keskeneräisen työn tila muuttuu.

## Sovelluksen nykyiset kanavat

| Kanava | Haara / osoite | Käyttötarkoitus |
| --- | --- | --- |
| Käytössä oleva Osakevahti | `main` / https://naatti21.github.io/osakevahti/ | Ei saa periä alpha-kokeiluja vahingossa |
| Erillinen testi-PWA | `deploy/osakevahti-alpha-20261013` / https://osakevahti-alpha-naatti21.pages.dev/ | Ainoa sallittu myöhemmän erikseen hyväksytyn Alpha-julkaisun kohde |
| **Yhdistetty ehdokas** | **PR #105**, vertailuhaara `deploy/osakevahti-alpha-20261013` | Kaikki #98–105:n **kumulatiivinen** lähdekoodi, ei julkaisu |
| Vanha rakennushistoria | PR #98–104 | **Suljettu korvattuina #105:llä**, kaikki commitit yhä säilyvät |

HUOM: 30.11.2026 suljettiin **20 todistetusti sisältynyttä vanhaa PR:ää**:
#98–104, #61, #25, #23, #20, #19, #18, #17, #16, #15, #7, #4,
#3 ja #1. Jokaisessa on linkki korvaavaan PR #105:een. Git-historiaa
tai haaroja ei poistettu; PR:t eivät ole mergettyjä tai julkaistuja.
**Avoimia PR:iä jäi 31** tämän siivouksen jälkeen. Näistä muita
divergoituneita haaroja ei suljeta ennen sisältövertailua.

## Mitä #105 sisältää – oikeasti käytettävissä vs vasta tutkittu

| Osa | Toteutettu koodi | Käyttäjälle käyttövalmis? | Julkaisun este |
| --- | --- | --- | --- |
| AOT/OST oletusvertailu ja salkun keskittymäkuva | #98, selainlaskenta ja testit | **Alpha-esikatselussa vasta testattava**; ei henkilökohtainen verosuositus | Mobiilitesti; viimeisin Vero-ohje ja tilikohtainen kelpoisuus |
| Fortum/Kesko B/Metso viralliset osinkopäätökset | #99, lähteistetyt valikoidut yhtiöt | Lähteistetty **staattinen historiallinen** tietonäkymä | Datan päivitys ja maksujen todentaminen; ei universaali syöte |
| Mielivaltaisen pörssitunnuksen osaketarkistus | #100, symbolikohtainen UI + Worker-client | **Riippuvainen Worker `/instrument` -reitistä**; ei luvata toimivaksi asennetussa Alphassa | Worker-yhteys, CORS, lisenssi ja live-kattavuus |
| SEC/ESEF/10-K yleinen tilinpäätösten poiminta | #101–103 | **EI PWA:n UI-ominaisuus**; käytettävissä vain tutkimuskoodeissa ja GitHub CI:ssä | Lisää yhtiöitä, oikaisut ja riippumaton laskentatarkistus |
| Lähteen ja tilikauden todisteketju | #104 | **Tutkimusmoottori**, ei sijoitusluokitus | 38 rakenteellista / 37 HTML-lukua, ei yhtään riippumattomasti auditoitua |
| HTML-raporttien yksikkökerroin (dollarit/tuhannet/miljoonat) | #105 | **Tutkimusmoottori**, ei vielä käyttäjän Osinkovahti | 37/37 mittakaavaa lähdekontekstista; täydet yksikkö-, valuutta- ja konsernitarkistukset jatkossa |
| Osingon kestävyys / ennusteet / FactSet-vertailu | Ei universaalina tuotantokoodina | **EI VALMIS** | Virallinen osinkohistoria + kassavirta, velat, päätökset, ennusteet ja tarvittavat käyttöoikeudet |

Toteutetut tutkimusnäytöt neljällä yhtiöllä: Nokia 20/20, Elisa 18/20,
Microsoft 17/20, Apple 20/20 poimittua talouslukua viideltä tilikaudelta.
Yhteensä 75/80. Tämä ei todista oikeellisuutta tai markkinakattavuutta.
Laadunportin jaottelu on 38 lähteeseen rakenteellisesti täsmäävää,
37 lisää riippumatonta arviota vaativaa HTML-arvoa ja 5 puuttuvaa.
HTML:n mittakaavatodiste 37/37 ei tarkoita kirjanpidollista varmennusta.
**Riippumattomasti tarkastettu 0/80** tämän tutkimusmatriisin merkinnöissä.

## Muut avoimet kehityskokonaisuudet – ei hiljaista hautaamista

| Kokonaisuus | PR:t | Tilanne ja päätös |
| --- | --- | --- |
| Rahastojen ISIN, NAV ja offline-PWA:n elinkaari | #86–90, #95–96 ja aiemmat rahastokorjaukset | **Seuraava konkreettinen integrointikohde.** PR #95:n SW:n install-only/cache-match-korjaus on jo #105:n nykyisessä SW:ssä; otimme sen eläköityneen cachen regressiotestin yhteiseen testisarjaan. Muut #95–96:n rahasto- ja PWA-muutokset ovat erillisissä, verrattuna #105:een divergoituneissa haaroissa. Niitä ei saa kopioida sokkona. |
| Laskennan valuuttaturva ja OCR:n tiedon oikeellisuus | #37, #53, #79 sekä vanhat QA-PR:t | Pidä testit ja korjaukset erillisinä kunnes vertailtu nykyiseen Alphaan; ei ole automaattista näyttöä että vanha PR:n `RED` on edelleen aktiivinen. |
| Aiemmat lähde-, rahasto- ja Alpha-kokeilut | #59, #61, #67 ja vanhemmat lokakuun luonnokset | Käy läpi rajatut tiedostoerot; jos jo katettu, sulje perustelun ja korvaavan SHA:n kanssa; jos ei, erillinen riskiluokiteltu korjaus. |
| PWA julkaisu-/QA-historian vanhat luonnokset | #1–36, #48, #50 | Käsittele arkistoluokkana, **ei uusina julkaisuhaaroina**. Testitason tai dokumentin tulosta ei yhdistetä sokkona. |

Vanhat avoimet PR:t eivät ole sama asia kuin toimivat ja julkaistut ominaisuudet.
**Älä rakenna lisää pinottuja PR:iä tämän #105:n päälle.** Uusia töitä käsitellään
järjestyksessä: yksi integroitava kokonaisuus kerrallaan, yksi CI-portti ja
selkeä päätös mitä säilytetään, mitä korvataan, mitä ei vielä saa käyttää.

## Avoin backlog: kaikki 31 PR:ää (30.11.2026)

Tämä luettelo on **yksittäiset PR-numerot kattava tilannekuva**.
Vertailimme jäljelle jääneitä haaroja #105:n HEADiin. Kaikki muut 30
poikkeavat ehdokkaasta: niitä ei saa sulkea vain sen perusteella, että
ne ovat vanhoja. Pidä dokumentissa ilmoitettuna aina yksilöity PR,
seuraava toimenpide ja hyväksymiseste.

| PR:t | Lukumäärä | Käsittely |
| --- | ---: | --- |
| **#105** | **1** | **Aktiivinen, yksi yhdistetty Alpha-integraatio-PR**. Älä tee uutta pinottua PR:ää. |
| **#86, #87, #88, #89, #90, #95, #96** | **7** | Seuraava varsinainen ominaisuusintegraatio: rahastojen NAV/ISIN ja luotettu markkinadataväylä. PWA-versiot, lähteet, lisenssit ja paikallisen datan muutokset testattava. |
| **#28, #30, #37, #53, #59, #67, #79** | **7** | Riskiluokiteltu korjaus- ja evidenssijono: valuutat, OCR, NAV, markkinadatatesti ja Issue #77 -auditointi. Poimi vain testissä edelleen todistettu virhe tai hyödyllinen orakkeli. |
| **#2, #6, #9, #10, #11, #12, #13, #14, #21, #22, #26, #33, #34, #36, #48, #50** | **16** | Vanha QA-/dokumentti-/julkaisuhistoria. Jokaisen muutos verrattava nykyiseen Alphaan; korvattu suljetaan perustellusti, eriävä korjaus siirretään ensin yhteiseen testijonoon. |
| **Yhteensä** | **31** | Seurannassa; 20 muuta päällekkäistä suljettu ja säilytetty Gitissä. |

**Ajantasainen GitHub-lista:** https://github.com/naatti21/osakevahti/pulls?q=is%3Apr+is%3Aopen

## Julkaisuportti (NO-GO toistaiseksi)

1. **Kumulatiivinen CI:** Playwright, Node-yksikkötestit, QA8, PWA/offline/update,
   Alpha-static-asset allowlist ja todellisten provider-yhteyksien erillinen tarkistus.
2. **Käytännön Android-testi:** asennus, päivitys, 320/360/412 px, salkun talletus,
   vienti/palautus ja offline. Käytetään **vain kuvitteellista testisalkkua**.
3. **Live-reitti (30.11.2026 havainto):** GitHubin oikea
   Alpha-originista tehty GET `NOKIA.HE` palautti **HTTP 200 + CORS OK**,
   mutta ei uuden instrumenttisopimuksen version 1 mukaista yhtiö-/symbolivastausta.
   Live-portti on **NO-GO**, kunnes Worker on päivitetty, käyttöehdot
   hyväksytty ja uusi tarkistus läpäisty.
   Todiste: https://github.com/naatti21/osakevahti/actions/runs/46374488443
   Osakehaun UI näyttää nyt selkeän palveluversiovaroituksen eikä
   näennäistä analyysikorttia.
   Vasta sen jälkeen Worker `/instrument` toimii oikealla tunnuksella ja erottaa
   väärän tunnuksen/valuutan/viivästetyn kurssin; muuten osaketarkistus on poissa
   käyttöhyväksynnästä.
4. **Virallisten tietojen käyttöoikeudet:** Yahoo/SEC/ESEF/IR-tuotteiden
   hakemisen ja uudelleenkäytön sallittavuus, lähteet ja rajat lähdekohtaisesti.
   Ennen tätä ei julkaista yleistä automatisoitua yhtiöanalyysiä.
5. **Talouslaskenta:** käsin vahvistettujen osinkopäätösten ja automaattisten
   tunnuslukujen ero näkyy aina; EI yleistä osingon laatupistettä vielä.
6. **Julkaisulupa:** erillinen käyttäjän hyväksyntä päähaaraan/Alpha-deployhin.
   Tutkimuksen vihreä GitHub-ajo ei ole julkaisuvaltuutus.

## Pysyvä työtapa tästä eteenpäin

- **Yksi aktiivinen integraatio-PR.** Sen base on Alpha, ei toisen keskeneräisen PR:n haara.
- Määritä jokaiselle PR:lle: *käytössä / toimii esikatselussa /
  valmis mutta odottaa lähdevarmennusta / tutkimus / hylätty*.
- Samaa ominaisuutta varten ei tehdä uutta haaraa vain uuden testin ajamiseksi;
  lisätestit liitetään olemassa olevaan integraatio-PR:ään.
- Vasta kaikkien olennaisten hyväksymisehtojen jälkeen Alpha-julkaisu,
  sen jälkeen erillinen päätös varsinaisesta Osakevahdista.
- Vanhoista PR:istä jätetään aina linkki korvaavaan PR:ään ennen sulkemista.
- Koko repositoryn vanhoja haara- tai PR-viittauksia ei saa poistaa ilman
  sisältövertailua ja turvallista palautusreittiä.
