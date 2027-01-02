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
  {id:"reit",title:"HMRC: brittiläisen REIT-yhtiön kiinteistöosingon vero ja palautushakemus",
    url:"https://assets.publishing.service.gov.uk/media/65310376e839fd0014867173/UK-REIT-DT-Individual-Notes.pdf"},
  {id:"partnership",title:"IRS: lähdevero yhdysvaltalaisen partnershipin voitonjaosta",
    url:"https://www.irs.gov/individuals/international-taxpayers/partnership-withholding"},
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
  MA:{name:"Marokko",credit:10},ZA:{name:"Etelä-Afrikka",credit:15},
};
const OTHER_NAMES={PT:"Portugali",MT:"Malta",BM:"Bermuda",FO:"Färsaaret",GL:"Grönlanti",KY:"Caymansaaret",
  MH:"Marshallinsaaret",JE:"Jersey",GG:"Guernsey",CW:"Curaçao",VG:"Brittiläiset Neitsytsaaret",MC:"Monaco",
  SN:"Senegal",GA:"Gabon",CI:"Norsunluurannikko",IM:"Mansaari",GI:"Gibraltar",LR:"Liberia",PA:"Panama",
  BS:"Bahama",AG:"Antigua ja Barbuda",MU:"Mauritius",MX:"Meksiko",CO:"Kolumbia",AE:"Arabiemiirikunnat",AI:"Anguilla",NG:"Nigeria"};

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
  // London: the shares Nordnet lists. EXPN, INPP and SOI have a British ISIN but are not British companies.
  L:{BM:"HSX LRE",CA:"AMRQ",CH:"CCH",CY:"ATYM",GG:"INPP SOI BHMG CHRY FGEN FSG HVPE NBPE NESF PPH PSH SEQI SRE SYNC TRIG VOF",IE:"CCR DCC GFTU GNC",IL:"PLUS",IM:"ENT PTEC",JE:"EXPN 3IN BME EMG GCP GLEN IGG IWG ROSE TCAP WISE WIZZ WPP",KY:"VEIL",NG:"SEPL",NL:"AMC",SG:"XPP",ZA:"VALT"},
  // Toronto, with the Canadian receipts of US companies.
  TO:{AE:"FLCN",AI:"KMC-H",AU:"AGLD ALK AUM CIA CIO FFM GMG HCH MRZL MSG PDI PDN PRU WGX",BM:"ARU BEP-UN BEP-W BIP-W BN BNRE-A BPYP-PR-A GRZ SFC",CH:"LAR",CO:"MSA",FR:"FAR",GB:"CAML ECOR EDV MNO SBI",IM:"GEO",JE:"RYR",KY:"ADR-H AHI-H ARL CNT CUP-U GNT-H LAF MAK-U QRC SUGR TPL XTAO-U",LU:"KRY",MU:"AFM",NL:"SS-H",SG:"FAP NPK",US:"AAPL AMD AMZN AUMN AVTC BNKR BRK CDE COST CTGO CXI DSY EML GOOG GTE HUT IE IFOS KEEL META MSFT MUX NVDA OVT OVV SVB THM TLRY TSLA VGZ VMY-H",VG:"ALEX FISH NLTA-H RTG SAU TLO VRY XAU XTG"},
  // Warsaw has no ISIN list in our sources: these are foreign by their registered office.
  WA:{CY:"ASB",CZ:"CEZ",IT:"UCG",LU:"ALE KER ZAB",NL:"PCO"},
  // New York has no suffix.
  "":{AG:"SVA",AU:"BRAI GELS IBG IMTE IREN LCFY MMA MOB",BE:"CMBT MDXH NYXH TTAM",BM:"ACGL AGO AOSL APWC ASA AXS AXTA BAP BN BORR BPYPM CCL CWK CYD EG ESNT FLNG G GLNG GPRK GTES HELE HG HSHP IBEX IGIC IVZ KG KMTS KYIV LBTYA LBTYB LBTYK LILA LILAK MRX NAT NBR NCLH NTB PANL PLGO PSFE RNR ROIV SDRL SFL SIG SPNT TEN TK TNK VIK WTM",BS:"OSW",CA:"AAUC ABCL ABUS ACB ACOG ADUR AEC AEM AETR AG AGI AIBZ AKAN ALM AQN ARIS ASM ASTL ATS AUPH AUST AVX AYA AZ B BAM BB BBUC BCE BCTX BCTXL BEP BGSI BHC BHST BIP BLCO BLDP BMO BNS BRLS BTE BTG BTQ CAE CCJ CEF CGAU CGC CHAI CIGI CLS CM CMND CNI CNL CNQ CP CRDL CRON CSIQ CVE CVEO CZZL DCBO DEFT DFSC DFTX DGXX DMAC DNN DOO DPRO DRK DRUG DSGX EDSA EFXT EGO ELBM ELE ELVA EMA ENB ENGN EPRX EPSN EQX ERO EU EXK FENC FMST FNUC FNV FRTT FSI FSM FSV FTS FURY GAU GFL GFR GFUZ GIB GIL GLDG GOOS GORO GP GRO GROY HBM HELP HITI HIVE HOVR HYFT IAG IAUX IMAX IMCC IMO ISOU ITRG JAGU JCTC KGC KGEI LAC LGO LION LSPD MDA MDCX MDRN MEOH MFC MGA MIST MTA NAK NB NEWP NEXM NFGC NGEN NMG NOA NOVT NSTR NTR NXE OBE OGC OGG OGI OR ORIO OTEX PAAS PBA PBM PDS PHYS PLG PMN POET POWB PPTA PROF PSLV PTIV QNC QNTM QSR RBA RCI RY RZAI SA SANG SBMT SCZM SGML SHOP SII SKE SLF SLI SLSR SNDL SNT SOBO SPPP SSRM STKE STN STRZ SU SVM TAC TD TECK TFII TFPM TGB THM TMC TMCR TMQ TREO TRI TRP TRX TSAT TU TXR URG USAS UUUU VET VFF VGZ VMAR VMD VOXR VZLA WCN WFG WPM WRN XBIT XENE XNDU XRTX ZENA",CH:"ACIU ADCT AEBI ALC AMRZ BG CB CRSP GRMN LAR LOGI NCEL OCS ONON RIG SOPH SRAD UBS VRXA VVVV WWB",CW:"SLB",CY:"FRO",DE:"DB",FR:"CSTM PSQL TTE",GB:"HSBC SNN AU AZN BRSL CCEP CDLR DOX FTI GSM KLAR KNSA LIVN NE NVGS NWCL RCT RNW RPRX RZLV ST TRMD TROX VIVO",GG:"BUR GENI SGHC",GI:"AFRI",IE:"ACN ADNT ALKS ALLE AON CMPR CRH DOLE ETN FLUT GHRS HTOO ICLR JAZZ JCI JHX LIN MDT NIQ NVT OCTV PNR PRGO PRTA SLMT SMX STE STX SW TEL TT WTW",IL:"ALLT ARBE AUDC BMR BOSC BRNX CAMT CGEN CGNT CHKP CLBT CRNT DRTS ELLO ELTK ENLT ENTX EOCN ESLT EVGN FROG FVRR GAUZ GILT GIXI GLBE HUBC ICCM ICL INCR INMD INVZ ITRN KMDA KRNT LFWD MBAI MDWD MNDO MNDY MTEK NEXR NNOX NRSN NSRX NVMI NYAX ODD OPHI PERI PGY PLRZ PRFX PRZO PYPD QTEX RDCM RDWR RGNT RSKD RVSN SILC SLGL SMWB SPCB SPRC SSYS SYNX TATT TBLA TEVA TSEM URGN VLN WIX WLDS ZIM ZOOZ",IM:"LZM",IT:"BSP STVN",JE:"AIIR AMCR APTV BIRK CLVT CMCL CSHR DPC GRSD MRNO NVCR VGNT WSE",JP:"LGPS",KY:"ABLV ACCL ADAC AERT AEXA AFYA AGBK AGCC AGRZ AHMA AIFU AIIA AIIO ALOV ALPS ALUB AMBA ANGH ANTA APUR APXT ARQQ ARX AS AURE AXG AZI BACC BANL BBCI BCSS BDCI BDMD BEAG BEBE BGIN BGL BGM BIOT BIOX BIYA BLIV BLSH BMHL BON BREZ BRIA BRTM BTBT BTCT BTDR BTTC BULL BVC BYAH BYSI CAAS CAES CANG CBAT CBIO CCCT CCG CCTG CDTG CEPF CEPO CEPS CEPV CGCF CGTL CHAR CHOW CHR CHSN CINT CLPS CNTB COOT CPOP CRDO CRGO CRMN CTW CUB CUPR CURR CWCO CXII DCX DDC DGNX DKI DLO DLXY DMC DMII DMRA DPU DRDB DSY DXST EBON ECX EDHL EDTK EGG EJH ELOG EPOW ETSS EVAC EVOX EVTL FACT FAMI FBGL FCHL FCRS FEBO FFM FFTT FGI FLSC FMFC FMND FN FTAI FUFU FXHO GCGR GCL GCT GDHG GFAI GFS GGR GHXI GIBO GIW GIX GLRE GMHS GMM GOW GRAB GRRR GSIW GSUN GTEN GVH HAO HBNB HCAI HCIC HKPD HLF HLP HLXC HOLO HTLM HUDI HUHU HVMC HXHX ICHR IHS ILAG IMC INAC INDO INEO INTR IPVV IPXX ITOC IZM JCSE JDZG JENA JL JLHL JOBY JWEL JZXN KBON KBSX KCHV KPET KRSA KXIN LBGJ LEGO LGCL LHSW LICN LPA LPAA LSE LTGR LUD LZMH MANU MATH MB MCRP MENS MF MGIH MGN MGRT MGTX MI MKLY MLGO MLTX MNDR MNY MPU MTEN MTNE MWG MZYX NA NAMM NCI NCT NHIV NNNN NPAC NSAI NTCL NTWO NU NXAT OCG OCLT OFAL OIO OMSE ORKT OWLS OXBR PAGS PAII PASW PAVS PAX PFAI PHOE PLBL PLUT PMA PN PNAQ POAS POLE POM PONO PRE RAC RAYA RCON RDAC RDAG RDGT RECT RGC RMSG RNTZ RPGL RTAC RYDE SAC SAIH SAMO SBXE SDA SFHG SFWL SGRX SHOT SIND SLGB SLXN SN SNSC SNTG SORA SOS SPHL SRL STAK STFS STNE SUGP TACO TBCV TDAC TDIC TDTH TGE THCH TLIH TLNC TMDE TNMG TOP TOYO TP TRAD TRSG TVA TWG UCAR UFG UK UPC UTSI UZX VHCP VINP VLOS VLOSU VTEX WATR WBUY WCT WENC WETO WIMI WLCO WOK WTG WXM WYFI XFLH XIII XP XPRO YAAS YCY YDDL YDES YDKG YIBO YICC YMAT YSXT YTRA ZBAO ZCMD ZDAI ZJK ZJYL ZNB ZOAR ZURA ZYBT ZYMX",LR:"RCL",LU:"AGRO ALVO AMBP ASPS ASPSZ AUNA CAAP CDRO GLOB NEXA OEC SPOT TIGO",MH:"AIOK ASC CCEC CISS CMDB CMRE CTRM DAC DHT DLNG DSX ECO EDRY EHLD ESEA GASS GLBS GNK GSL HMR ICON IMPP INSW JXG KNOP LPG NMM PSHG PXS RBNE RUBI SB SBLK SHIP STNG SVRN TOPS TORO USEA",MU:"MMYT",MX:"BWMX",NL:"ASML PHG AER CNCK CNH ESTC FER IFRX IMTX INIO JBS LYB MICC NAMS NBIS NKLR NXPI PHVS PICS PRQR QGEN QUCY QURE RACE SHMD SSM STLA WBX ZGN",PA:"BLX CPA IFS",SG:"BWLP FLEX GDTC GNS HAFN HQ KARO KEN VFS",VG:"ABTS AEHL AGMH AIOS ALP ANPA ARCO ATGL AUC AUGO AXNX BDAI BHVN BUUU CIGL CLWT CNEY CPRI CRE CRML DSWL DTSS EEIQ EHGO ELPW ESTA ETOR EUDA EZGO FCDH FDVS FGL FRGT GDEV GLE GLXG GMEX GRAN GTEC HIHO HPAI INLF INTJ KMRK KNDI LAES LKSP LNKS LOBO MASK MEGL MFI MKDW MTC NCEW NESR NIVF NOMD PETZ PMAX RDZN SAGT SAIQ SEED SJ SUPX SWVL SXTC TANH TAOP TBBB VCIG WAFU WNW WQEY WSHP WTF YFOR ZKIN ZYN"},
};
// A receipt of a foreign company in New York: its ISIN is American, the company is not.
// Found by name (Nordnet) and by a reporting currency other than the dollar (Yahoo). Not complete,
// so an American home is always marked as assumed.
const US_RECEIPTS=new Set("AACG AAPG ABEV ABVX ADAG ADSE ADXN AEG AERO AFRIW AGMB AHG AIXI AKO-A AKO-B AKTX ALAR AMBO AMBR AMRN AMTD AMX ANL API APXC ARBB ARBK ARGX ARM ASND ASR ASX ATAT ATHE ATHM ATTT AUTL AUXX AVAL AZUL BABA BAK BAOS BBAR BBD BBDO BBVA BCH BCS BCYC BDRX BEKE BHP BIDU BILI BLRX BLTE BMA BMGL BMM BMMX BNR BNTX BP BQ BRBI BSAC BSBR BTI BUD BVN BWAY BZ BZUN CAN CANF CCGWW CCM CCU CD CEPU CHA CHNR CHT CHWM CIB CIG CIG-C CLIK CLLS CMCM CMMB CMPS CNCKW CNF COE COOTW CRESY CRTO CUVL CX DAO DAVA DAVI DBVT DDI DDL DEO DFSCW DOYU DQ DRD DSC DUO DXF E EC EDN EDU EH ELPC ELVR EMBJ ENGS ENIC ENLV ENRD ENRDW EQNR ERIC EVAX EVO FEDU FENG FINV FLX FMS FMSTW FMX FOCL FOFO FOIL FORTY FRSX FUTU GDS GFI GGAL GGB GHG GIGM GMAB GMTL GOTU GPCR GRFS GRVY GSK HCM HDB HDL HEPS HERE HIMX HKD HLN HMC HMY HOLOW HOVRW HSAI HTHT HTT HUBCW HUBCZ HUIZ HUYA IBN ICG IFBD IH IHG IMCR IMMP IMOS IMRN INFY ING IONR IPHA IPX IQ IQMX IQMXW IRS ITUB IVA IX IXHL JD JEM JF JFIN JFU JG JKS JMIA JOYY JYD JZ KB KC KEP KOF KRKR KSPI KT KYIVW KZIA LANV LCFYW LEGN LFS LGHL LI LITB LKFT LND LOMA LPL LTM LU LUXE LX LXEH LYG MAAS MESO MFG MINE MLCO MNSO MNYWW MOGU MOLN MOMO MREO MRM MRNOW MSC MT MTLS MUFG MWC NAAS NAMI NBP NBTX NCNA NCTY NEXN NGG NICE NICM NIO NIU NMR NNDM NOAH NOK NPT NSTR-WT NTES NTZ NUR NVO NVS NVX NWCLW NWG NWGL NXATW OGGWZ OKYO OMAB OMSW ONC OPRA OPTH OTLY PAC PAM PASQL PAYP PBR PBR-A PCLA PDC PDD PHAR PHI PHOS PKX PLSM PMEC PPBT PRENW PSIG PSNY PSNYW PSO PSQLW PUK QFIN QH QNRX RADX RCEL RDHL RDY RELX RERE RIO RITR RLX RML ROMA RTO RYAAY RZLVW SAEN SAN SAP SBS SBSW SCAG SCNI SE SHEL SHG SHMDW SID SIFY SIM SIMO SKHY SKM SLN SMFG SMJF SMMT SNY SOGP SOHU SONY SPPL SQM SQNS SSL STG STKH STM SUIG SUPV SUZ SVRE SVREW SY TAK TAL TC TCOM TEO TGS THH TIGR TIMB TKC TKLF TLK TLSA TLX TM TME TOUR TRVG TS TSM TURB TUYA TV TX UCL UGP UL UMC UXIN VALE VALN VCRE VEON VFSWW VIOT VIPS VIST VIV VLRS VNET VOD VRSA VRXAW VSA VTMX WAVE WB WDH WDS WF WIT WPP WRD WYHG XCH XHG XNET XPEV XTLB XYF YALA YB YI YJ YMM YMT YOUL YPF YQ YRD YSG YXT ZEPP ZH ZKH ZLAB ZTO".split(" "));
// Companies in London with a British ISIN and, in the GLEIF register (2 January 2027), both the
// legal seat and the head office in Britain. Others there may be Guernsey or Jersey funds.
const LONDON_BRITISH=new Set("AAF AAL ABDN ABF ADM AGT AJB ALW ANTO AO ASC ASHM ASL ATG ATT AUTO AV AZN BA BAB BAG BARC BATS BBOX BBY BGEO BGFD BKG BLND BMY BNKR BNZL BOY BP BPT BRBY BREE BRSC BRWM BT-A BTRW BWY BYG BYIT CBG CCC CGT CHG CKN CLDN CMCX CNA COA CPI CRDA CRST CSN CTEC CTY CURY CVSG CWK CWR DGE DLN DNLM DOCS DOM DPLM DRX DSCV ECOR EDIN EDV ELM ENOG ENQ ESNT EWI EZJ FAN FCIT FCSS FDM FEV FGP FGT FOUR FRAS FSV FUTR GAMA GAW GEN GNS GPE GRG GRI GSCT GSK HAS HBR HFG HGT HICL HIK HILS HLMA HLN HMSO HOC HRI HSBA HSL HTG HTWS HWDN IBST ICG ICGT IEM IHP III IMB IMI INCH INF INVP IPO ITH ITRK ITV JAM JD JDW JEDT JFJ JMAT JMGI JUP KGF KIE KLR KNOS LAND LGEN LLOY LMP LSEG LWDB MAB MCG MEGP MGAM MGNS MKS MNDI MNG MNKS MONY MOON MRC MRO MSLH MTO MUT MYI N91 NAS NG NWG NXT OCDO ONT OSB OXB OXIG PAG PAGE PCT PETS PFD PHP PIN PNL PNN PPET PRU PSN PSON PZC QLT QQ RAT RCP REL RIO RKT RMV ROR RPI RR RS1 RSW RTO SAFE SAGA SAIN SBRY SCT SDLF SDP SEIT SGE SGRO SHC SHEL SMIN SMT SMWH SN SPX SRP SSE SSIT SSPG STAN STEM STJ SVS SVT TATE TBCG TEM TEP TLW TPK TRN TRST TRY TSCO TW UKW ULVR UTG UU VCT VLX VOD VSVS VTY WEIR WKP WOSG WTB WWH XPS ZIG".split(" "));
// Own tax rules inside an easy country (sources "reit" and "partnership").
const UK_REITS=new Set("AEWU AIRE BBOX BLND BYG CREI DLN GPE GRI HLCL HMSO HOME LAND LIVE LMP NRR PCA PHP RESI RGL RLE SAFE SGRO SHC SREI SUPR THRL TOWN UTG VIP WKP".split(" ").map(s=>s+".L").concat("SGRO.PA"));
const US_PARTNERSHIPS=new Set("ARLP BSM CAPL CQP DKL DMLP EPD ET GEL GLP HESM IEP MMLP MPLX NRP PAA SPH SUN UAN USAC WES".split(" "));
const EXCHANGE_HOME={HE:"FI",ST:"SE",CO:"DK",OL:"NO",AS:"NL",PA:"FR",BR:"BE",MI:"IT",TO:"CA"};
// Exchanges without a checked share list: the home country is only assumed.
const EXCHANGE_GUESS={DE:"DE",L:"GB",SW:"CH",MC:"ES",VI:"AT",WA:"PL",IR:"IE",LS:"PT",V:"CA",
  T:"JP",IC:"IS",TL:"EE",RG:"LV",VS:"LT",AX:"AU"};
const FOREIGN_BY_TICKER=new Map(Object.entries(FOREIGN).flatMap(([suffix,countries])=>
  Object.entries(countries).flatMap(([country,symbols])=>symbols.split(" ").map(s=>[s+(suffix&&"."+suffix),country]))));

export function listingCountry(ticker){
  const t=String(ticker||"").trim().toUpperCase();
  if(!t)return null;
  const dot=t.lastIndexOf("."),suffix=dot<0?"":t.slice(dot+1);
  if(FOREIGN_BY_TICKER.has(t))return {country:FOREIGN_BY_TICKER.get(t),assumed:false};
  // A depositary receipt says nothing about the company's own country.
  if(/-SDB\.ST$/.test(t)||US_RECEIPTS.has(t))return null;
  // Canadian trust units are not shares; no source here covers their tax.
  if(/-UN?\.(TO|V)$/.test(t))return null;
  if(suffix==="L"&&LONDON_BRITISH.has(t.slice(0,-2)))return {country:"GB",assumed:false};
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
  const tax=countryTax(found.country),code=String(ticker).trim().toUpperCase();
  if(UK_REITS.has(code))return {country:"GB",name:"Iso-Britannia · REIT",kind:"hassle",verdict:TAX_VERDICTS.hassle,assumed:false,total:"",
    text:"Kiinteistöyhtiön (REIT) kiinteistötuloon perustuvasta osingosta peritään Britanniassa 20\u00a0%. Suomi ei hyvitä sitä, vaan palautus haetaan itse HMRC:ltä."};
  if(US_PARTNERSHIPS.has(code))return {country:"US",name:"USA · partnership",kind:"check",verdict:TAX_VERDICTS.check,assumed:false,total:"",
    text:"Partnership ei ole osakeyhtiö. Voitonjaosta voidaan periä USA:ssa jopa 37\u00a0%, eikä 15 prosentin sääntö koske sitä."};
  return {...tax,...taxAdvice(tax),assumed:found.assumed};
}

// Countries where the withholding tax needs no work from the investor: nothing is
// withheld, or Finland credits all of it on an ordinary account.
export const isEasy=tax=>["both","aot"].includes(tax?.kind);
