// Withholding tax on dividends and the better account for a private investor who
// lives in Finland. Pure data and arithmetic: no storage, no network.
//
// Every figure comes from the sources below. A country that is missing from them
// gets no advice, only the request to check it: nothing here is estimated.
export const TAX_CHECKED="2027-01-02";
export const TAX_SOURCES=[
  {id:"credit",title:"Verohallinto: hyvitettävän veron enimmäismäärät maittain",
    url:"https://www.vero.fi/henkiloasiakkaat/verokortti-ja-veroilmoitus/ulkomailta_suomeen/verosopimukset/kaksinkertaisen_verotuksen_poistaminen_/verosopimuksen-mukaiset-hyvitettavien-verojen-enimmaismaarat-kun-osinkotulo-on-saatu-ulkomailta/"},
  {id:"ost",title:"Verohallinto: osakesäästötilin verotus (ohje 1.1.2027)",
    url:"https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/81118/osakesaastotilin-verotus5"},
  {id:"aot",title:"Verohallinto: osinkotulojen verotus (ohje 24.2.2026)",
    url:"https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/47901/osinkotulojen-verotus6/"},
  {id:"withheld",title:"Nordnet: maittain perittävä lähdevero",
    url:"https://www.nordnet.fi/faq/verotus/miten-ulkomaisia-osinkoja-kasitellaan-verotuksessa"},
];
const CAPITAL_TAX=30;
// 85 % of a listed company's dividend is taxable capital income (source "aot").
export const FINNISH_DIVIDEND_TAX=CAPITAL_TAX*0.85;

// credit: the most Finland credits on an ordinary account (source "credit").
// withheld: what is taken from a Finnish customer abroad (source "withheld").
const COUNTRIES={
  FI:{name:"Suomi",withheld:0,credit:0},
  GB:{name:"Iso-Britannia",withheld:0,credit:0},
  SE:{name:"Ruotsi",withheld:15,credit:15},
  NL:{name:"Alankomaat",withheld:15,credit:15},
  US:{name:"USA",withheld:15,credit:15},
  CA:{name:"Kanada",withheld:15,credit:15},
  PL:{name:"Puola",withheld:15,credit:15},
  ES:{name:"Espanja",withheld:19,credit:15},
  NO:{name:"Norja",withheld:25,credit:15},
  FR:{name:"Ranska",withheld:25,credit:15}, // new treaty, applied from 1 January 2027
  IT:{name:"Italia",withheld:26,credit:15},
  DE:{name:"Saksa",withheld:26.375,credit:15},
  DK:{name:"Tanska",withheld:27,credit:15},
  BE:{name:"Belgia",withheld:30,credit:15},
  AT:{name:"Itävalta",withheld:27.5,credit:10},
  IE:{name:"Irlanti",withheld:25,credit:0},
  CH:{name:"Sveitsi",withheld:35,credit:10},
  // The withheld rate is not in the sources.
  IS:{name:"Islanti",credit:15},LU:{name:"Luxemburg",credit:15},JP:{name:"Japani",credit:15},
  EE:{name:"Viro",credit:15},LV:{name:"Latvia",credit:15},LT:{name:"Liettua",credit:15},
  CY:{name:"Kypros",credit:15},SG:{name:"Singapore",credit:10},CZ:{name:"Tšekki",credit:15},
  IL:{name:"Israel",credit:15},AU:{name:"Australia",credit:15},HK:{name:"Hongkong",credit:10},
  MA:{name:"Marokko",credit:10},
};
const OTHER_NAMES={PT:"Portugali",MT:"Malta",BM:"Bermuda",FO:"Färsaaret",GL:"Grönlanti",KY:"Caymansaaret",
  MH:"Marshallinsaaret",JE:"Jersey",GG:"Guernsey",CW:"Curaçao",VG:"Brittiläiset Neitsytsaaret",MC:"Monaco",
  SN:"Senegal",GA:"Gabon",CI:"Norsunluurannikko"};

// The tax follows the company's home country, not the exchange: Telia in Helsinki is
// Swedish and TORM in Copenhagen is British. These listings have a foreign ISIN
// (Nordnet and Euronext share lists, 2 January 2027).
const FOREIGN={
  HE:{SE:"ERIBR SOSI1 SSABAH SSABBH TELIA1"},
  ST:{BM:"SNM-SDB",CA:"AEC IPCO LEMSE LUC LUG LUMI MER",CH:"ABB FOI-B TALK",DE:"8TRA",DK:"BETCO FLUO INIT LOYAL PCAT",FI:"ENERS NANOFS NDA-SE NITRO NOKIA-SEK SAMPO-SEK STE-A STE-R SUMMAS TIETOS",GB:"AZN FLEXM PTRK VSURE",IE:"VER",IS:"ARION-SDB",LV:"INDEXO",MT:"ANGL CTM KAMBI RAKE",PL:"ARP",US:"ALIV-SDB G2M"},
  CO:{CH:"TRIFOR",FI:"NDA-DK SAMPO-DKK",FO:"ATLA-DKK FOBANK",GB:"TRMD-A",GL:"GRLA",IS:"EMBLA",MT:"UIE",SE:"BOOZT-DKK"},
  OL:{BE:"CMBTO",BM:"AHTS ARCH AUTO BORR BWE BWO GKP HSHP JIN NOL ODL OTL PLSV ROM SNI SNM VTURA",CA:"QEC QGAS ZENA",CH:"SWON",CY:"ADS ENH FRO PLCAN PLGC PSE SDSD",DE:"PYRUM",DK:"5PG NAPA",FO:"BAKKA",GB:"AJAXR CDLR",KY:"CTUS SEA1",LU:"SUBC",MH:"CAPT OET",MT:"GOLDR",NL:"ENVIP KING MPCES REFL",SE:"AKOBO CONTX INIFY MUREJ PUBLI",SG:"BARRA BWLPG HAFNI VLCC"},
  AS:{BE:"FAGR LKFT RET VASTB WDP",BM:"AGN FLOW PPLAA PPLAB",CH:"DSFIR",CW:"HAL MORE",CY:"THEON",CZ:"COLT",FR:"AF SGO",GB:"ALLFG AXS CCEP ECT FERGR MTRK REN SHELL UNA",GG:"CABLE TFG VTA",JE:"CVC",KY:"BACE",LU:"APAM MT REINA",SG:"SWICH",US:"PPLA",VG:"AGIL"},
  PA:{BE:"ABO ALDV BIOS CYAD MONT SOLB TITC WDP XFAB",BM:"CV",CH:"TVRB",CI:"FORE",GA:"EC",GB:"SGRO",LU:"APAM MT SESG",MA:"IAM",MC:"BAIN",NL:"AIR ENX ONWD PLX STLAP STMPA TE",SN:"FOAF",US:"AKOM COTY"},
  BR:{FR:"ENGI POMRY SGO TTE",GB:"HYSG",GG:"SHUR",IL:"PAY",LU:"APAM BREB",NL:"AD ARGX AVTX ECMPA ENX INGA ONWD"},
  MI:{LU:"DIS TEN",NL:"ARIS BRE CEM CPR ECMPM IVG MFEA MFEB RACE STLAM STMMI"},
};
const EXCHANGE_HOME={HE:"FI",ST:"SE",CO:"DK",OL:"NO",AS:"NL",PA:"FR",BR:"BE",MI:"IT"};
// Exchanges without a checked share list: the home country is only assumed.
const EXCHANGE_GUESS={DE:"DE",L:"GB",SW:"CH",MC:"ES",VI:"AT",WA:"PL",IR:"IE",LS:"PT",TO:"CA",V:"CA",
  T:"JP",IC:"IS",TL:"EE",RG:"LV",VS:"LT",AX:"AU"};
const FOREIGN_BY_TICKER=new Map(Object.entries(FOREIGN).flatMap(([suffix,countries])=>
  Object.entries(countries).flatMap(([country,symbols])=>symbols.split(" ").map(s=>[s+"."+suffix,country]))));

export function listingCountry(ticker){
  const t=String(ticker||"").trim().toUpperCase();
  if(!t)return null;
  const dot=t.lastIndexOf("."),suffix=dot<0?"":t.slice(dot+1);
  if(FOREIGN_BY_TICKER.has(t))return {country:FOREIGN_BY_TICKER.get(t),assumed:false};
  // A depositary receipt says nothing about the company's own country.
  if(/-SDB\.ST$/.test(t))return null;
  if(EXCHANGE_HOME[suffix])return {country:EXCHANGE_HOME[suffix],assumed:false};
  if(EXCHANGE_GUESS[suffix])return {country:EXCHANGE_GUESS[suffix],assumed:true};
  // Five letters ending in F or Y is a foreign share on the US over-the-counter market.
  if(dot<0&&/^[A-Z]{1,5}(-[A-Z]+)?$/.test(t)&&!/^[A-Z]{4}[FY]$/.test(t))return {country:"US",assumed:true};
  return null;
}

export function countryTax(code){
  const c=COUNTRIES[code];
  if(!c)return {country:code,name:OTHER_NAMES[code]||code,kind:"check"};
  if(c.withheld===undefined)return {country:code,name:c.name,kind:"partial",credit:c.credit};
  const credited=Math.min(c.withheld,c.credit,FINNISH_DIVIDEND_TAX),lost=c.withheld-credited;
  return {country:code,name:c.name,withheld:c.withheld,credit:c.credit,reclaim:lost,
    kind:c.withheld===0?"both":lost===0?"aot":"hassle",
    // Shares of the gross dividend. The savings account is taxed when money is withdrawn.
    aotTotal:FINNISH_DIVIDEND_TAX+lost,
    ostTotal:c.withheld+(100-c.withheld)*CAPITAL_TAX/100};
}
export const taxCountries=()=>Object.keys(COUNTRIES).map(countryTax);

const percent=x=>String(Math.round(x*10)/10).replace(".",",")+"\u00a0%";
export const TAX_VERDICTS={both:"Molemmat tilit käyvät",aot:"AOT on parempi",
  hassle:"Työläs: osa verosta haettava itse",partial:"Tarkista lähdevero ennen ostoa",check:"Tarkista verotus ennen ostoa"};
export function taxAdvice(x){
  const total=x.aotTotal===undefined?"":(x.reclaim?"Verot ilman palautusta":"Verot osingosta")+": AOT "+percent(x.aotTotal)+", OST "+percent(x.ostTotal)+" nostettaessa.";
  const text=x.country==="FI"?"Lähdeveroa ei ole. OST:llä vero maksetaan vasta nostettaessa."
    :x.kind==="both"?"Lähdeveroa ei yleensä peritä, joten OST:llä ei jää veroa hyvittämättä."
    :x.kind==="aot"?"Lähdevero "+percent(x.withheld)+". AOT:llä se hyvitetään Suomen verotuksessa, OST:llä ei koskaan."
    :x.kind==="hassle"?"Lähdevero "+percent(x.withheld)+". AOT:llä Suomi hyvittää "+(x.credit?"enintään "+percent(x.credit):"0 %")+
      ", ja loput "+percent(x.reclaim)+" haetaan itse yhtiön kotimaasta. OST:llä mitään ei hyvitetä."
    :x.kind==="partial"?"Perittävä lähdevero ei ole lähteissämme. AOT:llä Suomi hyvittää siitä enintään "+percent(x.credit)+", OST:llä ei mitään."
    :x.country==="PT"?"Suomella ja Portugalilla ei ole verosopimusta. OST:llä lähdeveroa ei hyvitetä."
    :"Maalle ei ole sääntöä lähteissämme. Ilman verosopimusta osinko voi olla AOT:llä kokonaan ansiotuloa.";
  return {verdict:TAX_VERDICTS[x.kind],text,total};
}
export function listingTax(ticker,instrumentType=""){
  if(instrumentType==="ETF")return {kind:"etf",name:"ETF",verdict:"Vain AOT",text:"ETF:ää ei voi pitää OST:llä. Lähdevero riippuu rahaston kotimaasta.",total:"",assumed:false};
  const found=listingCountry(ticker);
  if(!found)return {kind:"check",name:"Kotimaa ei tiedossa",verdict:TAX_VERDICTS.check,text:"Tarkista yhtiön kotimaa ja katso sen sääntö taulukosta.",total:"",assumed:false};
  const tax=countryTax(found.country);
  return {...tax,...taxAdvice(tax),assumed:found.assumed};
}
