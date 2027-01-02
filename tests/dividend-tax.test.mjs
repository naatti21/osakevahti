import test from 'node:test';
import assert from 'node:assert/strict';
import {countryTax,isEasy,listingCountry,listingTax,taxCountries,TAX_SOURCES} from '../engine/dividend-tax.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('account advice and total tax follow the withheld and the credited share',()=>{
  const cases={FI:['both',25.5,30],GB:['both',25.5,30],SE:['aot',25.5,40.5],NL:['aot',25.5,40.5],US:['aot',25.5,40.5],
    DK:['hassle',37.5,48.9],NO:['hassle',35.5,47.5],FR:['hassle',35.5,47.5],IE:['hassle',50.5,47.5],CH:['hassle',50.5,54.5]};
  for(const [code,[kind,aot,ost]] of Object.entries(cases)){
    const x=countryTax(code);assert.equal(x.kind,kind,code);near(x.aotTotal,aot);near(x.ostTotal,ost);
  }
});
test('a country without a source gets no figures',()=>{
  for(const code of ['BM','PT','GL','ZZ']){const x=countryTax(code);assert.equal(x.kind,'check');assert.equal(x.aotTotal,undefined)}
  assert.equal(countryTax('LU').kind,'partial');
  assert.ok(taxCountries().every(c=>c.kind!=='check'));
  assert.ok(TAX_SOURCES.every(s=>s.url.startsWith('https://')));
});
test('the home country decides, and an assumed one is marked',()=>{
  const home=t=>listingCountry(t)?.country;
  assert.equal(home('SSABBH.HE'),'SE');assert.equal(home('NDA-SE.ST'),'FI');assert.equal(home('UNA.AS'),'GB');
  assert.equal(home('FRO.OL'),'CY');assert.equal(home('GRLA.CO'),'GL');
  assert.deepEqual(listingCountry('ULVR.L'),{country:'GB',assumed:false});
  assert.deepEqual(listingCountry('UNKNOWN.L'),{country:'GB',assumed:true});
  assert.equal(home('GLEN.L'),'JE');assert.equal(home('EXPN.L'),'JE');assert.equal(listingCountry('FRES.L').assumed,true);assert.equal(home('ENB'),'CA');assert.equal(home('AAPL.TO'),'US');assert.equal(home('ACN'),'IE');assert.equal(home('ASML'),'NL');assert.equal(home('HSBC'),'GB');assert.deepEqual(listingCountry('KO'),{country:'US',assumed:true});assert.equal(home('ZAB.WA'),'LU');
  assert.equal(listingCountry('KNEBV.HE').assumed,false);
  for(const unknown of ['GIG-SDB.ST','ELMUF','EIA.DU','','UL','TSM','CHP-UN.TO','BBD','BBDO','MUFG'])assert.equal(listingCountry(unknown),null);
  assert.equal(listingTax('EUNL.DE','ETF').verdict,'Vain AOT');
});
test('easy means no tax work, and REITs and partnerships of an easy country are not',()=>{
  assert.deepEqual(taxCountries().filter(isEasy).map(c=>c.country),['FI','GB','SE','NL','US','CA','PL']);
  for(const t of ['LGEN.L','ENB.TO','PKN.WA','KO','TELIA1.HE'])assert.ok(isEasy(listingTax(t)),t);
  for(const t of ['LAND.L','SGRO.PA','EPD','UL','DANSKE.CO','GLEN.L'])assert.ok(!isEasy(listingTax(t)),t);
});
