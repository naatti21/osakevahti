# Larkon Codex-aliagenttipilotti

Codi on pääistunto. Toteuttaja, testaaja ja tarkastaja ovat Codexin natiiveja aliagentteja. Claudea tai Kimiä ei käynnistetä tässä pilotissa. GitHub on myöhemmin pysyvä työjälki; se ei käynnistä näitä kolmea roolia.

Avaa Codexissa tämän PR:n haara `codex/larko-native-agents-pilot` uutena istuntona. Valitse mahdollisuuksien mukaan pääistunnolle vain lukuun perustuva käyttötila. Aliagenttien ohjeet eivät rajoita tai laajenna pääistunnon teknisiä oikeuksia.

## Koekehote

> Toimi Codina repossa naatti21/osakevahti. Tämä kierros on vain lukuun perustuva tarkastus. Käynnistä oikeasti rinnakkain kolme erillistä Codex-aliagenttia: larko_implementer kartoittaa koodin, larko_tester tarkistaa testit ja larko_reviewer tekee riippumattoman laatu- ja tietoturvakatselmoinnin. Älä korvaa niitä kolmella otsikolla omassa vastauksessasi. Odota kaikkia, näytä toteutuneet aliagenttinimet ja istuntotunnisteet, jos ne näkyvät, sekä kunkin tekemät tarkistukset. Tiivistä viisi tärkeintä löydöstä tiedosto- tai riviviitteineen. Jos rooli ei käynnisty, kerro mikä ja miksi. Älä muuta tiedostoja, tee committeja, lähetä GitHub-viestejä, hae tunnuksia tai julkaise mitään.

## Hyväksy vasta kun

- Codex näyttää kolme erillistä aliagenttia tai vastaavan istuntotodisteen. CLI:ssä tarkista `/subagents`.
- Roolien raportit ja tarkistukset erottuvat. Codi yhdistää ristiriidat eikä kuittaa ajamattomia testejä vihreiksi.
- Työhakemisto pysyy ennallaan eikä commitia, mergeä tai julkaisua tehdä.

Konfiguraatio ei yksin todista ajoa. Vasta onnistuneen kokeen jälkeen harkitaan levitystä muihin repoihin.
