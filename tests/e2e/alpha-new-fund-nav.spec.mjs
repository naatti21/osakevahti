import {test,expect} from '@playwright/test';

const KEY='osakevahti.single.v1';
const DAY=new Date(Date.now()-86400000).toISOString().slice(0,10);
const NAV_FEED='https://rahastoraportti-backend.app.sijoitustutkimus.fi/FUND_CLOSING_PRICES_JSON/Fund_ClosingPrices_LATEST.json';
async function prepare(page){
 let reads=0;
 await page.addInitScript(key=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
     baseCurrency:'EUR',holdings:[],apiKey:'',news:[],riskBudgetPct:1.25
   }));
 },KEY);
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
   if(route.request().url().startsWith(NAV_FEED)){
     reads++;
     return route.fulfill({status:200,contentType:'application/octet-stream',
       body:JSON.stringify([
         {ISIN:'SE0005993102',companyNameFi:'Nordnet Suomi Indeksi',
           class:{fi:'Osakerahastot Suomi'},currency:'EUR',
           closePrice:'361.67',closePriceDate:DAY.replaceAll('-','')}
       ])});
   }
   return route.fulfill({status:200,contentType:'application/json',body:'{"assets":{},"quotes":{}}'});
 });
 await page.goto('/');
 return ()=>reads;
}
function newFund(){
 return {
  id:'new-fund-1',assetType:'fund',name:'Nordnet Suomi Indeksi',
  instrument:{isin:'',identification:'unverified',assetType:'fund',currency:'EUR'},
  currency:'EUR',quantity:0.37,buyPrice:200.25,manualPrice:349.99,currentPrice:350.01,
  account:'Nordnet Fund 1',accountType:'FUND',broker:'Nordnet',accountLabel:'Test',
  accountDetailsConfirmed:true
 };
}
test('saving a new fund immediately searches NAV candidates, opens review but NEVER auto binds',async({page})=>{
 const reads=await prepare(page);
 await page.evaluate((h)=>{
   const before=state.holdings.length;
   state.holdings.push(h);save();render();
   if(state.holdings.length!==before+1)throw Error('test fixture insertion failed');
   onNewFundsSaved([h.id]);
 },newFund());
 await expect(page.locator('#settingsView')).toHaveClass(/active/);
 await expect(page.locator('#navLinkPanel')).toHaveAttribute('open','');
 await expect(page.locator('#navLinkStatus')).toContainText('1/1 rahastolle löytyi ehdokkaita',{timeout:18000});
 await expect(page.locator('#navLinkList')).toContainText('Nordnet Suomi Indeksi');
 await expect(page.locator('#navLinkList button')).toHaveText('Tarkista ehdotus');
 const after=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).holdings[0],KEY);
 expect(after.navOptIn).toBeUndefined();
 expect(after.navBinding).toBeUndefined();
 expect(after.quantity).toBe(.37);
 expect(after.buyPrice).toBe(200.25);
 expect(after.account).toBe('Nordnet Fund 1');
 expect(reads()).toBe(1);
 await page.locator('#navLinkList button').click();
 await expect(page.locator('#navLinkDlg')).toBeVisible();
 await expect(page.locator('#navLinkCandidates button').first()).toContainText('Nordnet Suomi Indeksi');
 await page.locator('#navLinkLater').click();
 expect((await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).holdings[0],KEY)).navBinding).toBeUndefined();
});
test('repeated new-fund hook is safe for already bound holding or for a stock',async({page})=>{
 const reads=await prepare(page);
 await page.evaluate(()=>{
   state.holdings.push({id:'new-stock',name:'Stock',assetType:'stock',quantity:3,
    buyPrice:100,currency:'EUR',account:'AOT'});
   save();render();onNewFundsSaved(['new-stock']);
 });
 await expect(page.locator('#navLinkDlg')).not.toBeVisible();
 expect(reads()).toBe(0);
});

const STOREBRAND_FEED={generated_at:new Date().toISOString(),quotes:{},fund_quotes:{STOREBRAND_JAPAN_A_EUR:
  {price:219.79,timestamp:Date.now()-3600000,provider:'Nordnet fund page',realtime:false,change_pct:0,nav_date:`${+DAY.slice(8)}.${+DAY.slice(5,7)}.`}}};
const feed=page=>page.route('**/market-data.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(STOREBRAND_FEED)}));
const stored=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).holdings[0],KEY);
test('Storebrand Japan is found by name, linked after a yes and gets its euro NAV',async({page})=>{
 await prepare(page);await feed(page);
 const h={...newFund(),id:'storebrand-new',name:'Storebrand Japan',currentPrice:209.34,manualPrice:null};
 await page.evaluate(h=>{state.holdings.push(h);save();render();onNewFundsSaved([h.id])},h);
 await expect(page.locator('#navLinkStatus')).toContainText('1/1 rahastolle löytyi ehdokkaita',{timeout:18000});
 await page.locator('#navLinkList button').click();
 await page.locator('#navLinkQuery').fill('SE0013801479');
 await page.locator('#navLinkSearch').click();
 const pick=page.locator('#navLinkCandidates button').first();
 await expect(pick).toContainText('NAV Nordnetin rahastosivulta');
 page.once('dialog',d=>d.dismiss());
 await pick.click();
 expect((await stored(page)).fundQuoteKey).toBeUndefined();
 page.once('dialog',d=>{expect(d.message()).toContain('SE0013801479');d.accept()});
 await pick.click();
 await expect(page.locator('#navLinkList')).toContainText('NAV päivittyy automaattisesti');
 await expect.poll(async()=>(await stored(page)).currentPrice).toBe(219.79);
 const saved=await stored(page);
 expect(saved).toMatchObject({fundQuoteKey:'STOREBRAND_JAPAN_A_EUR',isin:'SE0013801479',quantity:.37,buyPrice:200.25,account:'Nordnet Fund 1',name:'Storebrand Japan'});
 await expect(page.locator('#navLinkStatus')).toContainText('0 vahvistamatta');
 // The short name stays, so later edits must be accepted by the same ISIN, and only by it.
 const edit=async(quantity,isin)=>{
  await page.evaluate(id=>openDlg(id),h.id);
  await page.locator('#qty').fill(quantity);if(isin!==undefined)await page.locator('#fundIsin').fill(isin);
  await page.locator('#form button[type="submit"]').click();
 };
 await edit('0.5');
 await expect.poll(async()=>(await stored(page)).quantity).toBe(.5);
 expect(await stored(page)).toMatchObject({fundQuoteKey:'STOREBRAND_JAPAN_A_EUR',isin:'SE0013801479',name:'Storebrand Japan'});
 const messages=[];page.on('dialog',d=>{messages.push(d.message());d.accept()});
 await edit('0.7','SE0013801487');
 await expect.poll(()=>messages.at(-1)).toContain('ei vastaa NAV-lähdettä');
 expect(await stored(page)).toMatchObject({quantity:.5,isin:'SE0013801479'});
});
test('a krona holding can not be linked to the euro NAV',async({page})=>{
 await prepare(page);await feed(page);
 const h={...newFund(),name:'Storebrand Japan A',currency:'SEK',instrument:{isin:'',currency:'SEK',assetType:'fund'}};
 await page.evaluate(h=>{state.holdings.push(h);save();render();openLegacyNavConsent(h.id)},h);
 await page.locator('#navLinkQuery').fill('Storebrand Japan');
 await page.locator('#navLinkSearch').click();
 await expect(page.locator('#navLinkCandidates button').first()).toBeDisabled();
});
test('a fund picked in the add form becomes a fund, not a share without a price',async({page})=>{
 await prepare(page);
 await page.route('**/resolve?*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[
  {symbol:'0P0001JD44.F',longname:'Storebrand Japan A EUR',exchange:'FRA',quote_type:'MUTUALFUND',currency:'EUR',full_exchange_name:'Frankfurt'}]})}));
 await page.locator('#addBtn').click();
 await page.locator('#openInstrumentLookup').click();
 await page.locator('#instrumentSearchQuery').fill('storebrand japan');
 await page.locator('#instrumentSearchRun').click();
 await expect(page.locator('#instrumentSearchResults button')).toContainText('Rahasto');
 await page.locator('#instrumentSearchResults button').click();
 await expect(page.locator('#newHoldingType')).toHaveValue('fund');
 await expect(page.locator('#name')).toHaveValue('Storebrand Japan A EUR');
 await expect(page.locator('#fundIsin')).toHaveValue('SE0013801479');
 await expect(page.locator('#currency')).toHaveValue('EUR');
 await expect(page.locator('#holdingTickerSection')).toBeHidden();
});

test('a real manually added fund needs no ticker and opens candidate review immediately',async({page})=>{
 const reads=await prepare(page);
 await page.locator('#addBtn').click();
 await expect(page.locator('#newHoldingType')).toHaveValue('stock');
 await page.locator('#newHoldingType').selectOption('fund');
 await expect(page.locator('#holdingTickerSection')).toBeHidden();
 await expect(page.locator('#fundIsinEditor')).toBeVisible();
 await page.locator('#name').fill('Nordnet Suomi Indeksi');
 await page.locator('#qty').fill('0.37');
 await page.locator('#buy').fill('200.25');
 await page.locator('#currency').selectOption('EUR');
 await page.locator('#accountType').selectOption('FUND');
 await page.locator('#brokerSelect').selectOption('Nordnet');
 await page.locator('#accountLabel').fill('Testitili');
 await page.locator('#manualPrice').fill('349.99');
 await page.locator('#form button[type="submit"]').click();
 await expect(page.locator('#dlg')).not.toBeVisible();
 await expect(page.locator('#settingsView')).toHaveClass(/active/);
 await expect(page.locator('#navLinkStatus')).toContainText('1/1 rahastolle löytyi ehdokkaita',{timeout:18000});
 await expect(page.locator('#navLinkList')).toContainText('Nordnet Suomi Indeksi');
 const holdings=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).holdings,KEY);
 expect(holdings).toHaveLength(1);
 expect(holdings[0]).toMatchObject({assetType:'fund',quantity:0.37,buyPrice:200.25,
   manualPrice:349.99,currency:'EUR',broker:'Nordnet',accountType:'FUND'});
 expect(holdings[0].symbol).toBe('');
 expect(holdings[0].navBinding).toBeUndefined();
 expect(reads()).toBe(1);
});
