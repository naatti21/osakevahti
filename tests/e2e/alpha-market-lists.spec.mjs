import {test,expect} from '@playwright/test';

// Synthetic data only: every external request is answered here.
const NOW=Date.parse('2026-11-18T12:00:00Z');
const row=(i,market,extra={})=>({ticker:`${market.slice(0,2).toUpperCase()}${i}${{Suomi:'.HE',Ruotsi:'.ST'}[market]}`,name:`${market} Company ${i}`,market,score:90-i,label:'SEURAA',
  yield_pct:5,dividend_years:5,return_12m:3,max_drawdown:-9,m1:1,m3:2,m6:3,volume_ratio:1,distance_high:-4,volatility:1,risk:'kohtalainen',reason:'x',listed_since:null,...extra});
const all=Array.from({length:40},(_,i)=>row(i,i%4===3?'Suomi':'Ruotsi',i===2?{listed_since:new Date(NOW-86400000).toISOString()}:{}));
const insights={generated_at:new Date(NOW).toISOString(),method_version:'3.0',dividends:all.slice(0,15),dividends_more:all.slice(15),rockets:all.slice(0,15),rockets_more:all.slice(15),
  dividend_universe_count:829,rocket_universe_count:2262,dividend_markets:['Suomi','Ruotsi'],rocket_markets:['Suomi','Ruotsi','USA']};
const ok=(symbol,name,price,atr,score)=>({version:1,symbol,name,currency:'EUR',quote:{status:'ok',value:{symbol,currency:'EUR',price,observedAt:NOW-60000,changePct:1,exchange:'Test'}},
  risk:{status:'ok',atr14:atr,high20:price,low20:price*.9,trend:'nousu'},news:{status:'ok',items:[]},
  radar:{status:'ok',score,label:'SEURAA',m1:1,m3:2,m6:3,volume_ratio:1,distance_high:-8,volatility:1,risk:'kohtalainen'},
  dividends:{status:'ok',score,label:'SEURAA',yield_pct:4,dividend_years:5,return_12m:2,max_drawdown:-9}});
const LISTINGS={'NOKIA.HE':ok('NOKIA.HE','Nokia Oyj',10,.4,75.5),TSLA:ok('TSLA','Tesla, Inc.',100,6,20),
  'KNEBV.HE':ok('KNEBV.HE','KONE Oyj',60,1.2,50),'EUNL.DE':ok('EUNL.DE','World ETF',130,1.3,33)};
const company=(symbol,longname,exchange,quote_type='EQUITY')=>({symbol,longname,exchange,quote_type,full_exchange_name:exchange});
const SEARCH={nokia:[company('NOK','Nokia Oyj','NYQ'),company('NOKIA.HE','Nokia Oyj','HEL'),company('NOKX','Nokia Fund','NAS','MUTUALFUND')],
  'storebrand japan':[company('0P0001JD44.F','Storebrand Japan A EUR','FRA','MUTUALFUND')],
  unilever:[company('UL','Unilever PLC','NYQ'),company('UNA.AS','Unilever PLC','AMS'),company('ULVR.L','Unilever PLC','LSE')],
  tesla:[company('TSLA','Tesla, Inc.','NMS'),company('TSLA.TO','Tesla, Inc.','TOR')]};

test.beforeEach(async({page})=>{
  await page.clock.install({time:NOW});
  await page.route(url=>url.hostname!=='127.0.0.1',route=>{
    const url=new URL(route.request().url()),json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(url.pathname==='/instrument'){
      const symbol=url.searchParams.get('symbol');
      return json(LISTINGS[symbol]||{version:1,symbol,quote:{status:'unavailable',reason:'unknown-symbol'}});
    }
    if(url.pathname==='/resolve')return json({candidates:SEARCH[url.searchParams.get('q').toLowerCase()]||[]});
    if(url.pathname.endsWith('insights.json'))return json(insights);
    return json({},404);
  });
  await page.addInitScript(()=>{const k='osakevahti.single.v1';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({baseCurrency:'EUR',holdings:[
    {id:'a',symbol:'KNEBV.HE',providerSymbol:'KNEBV.HE',name:'KONE',quantity:10,buyPrice:50,currency:'EUR',account:'S',accountType:'AOT',broker:'S',accountDetailsConfirmed:true,assetType:'stock',trailingPct:12}]}))});
  await page.goto('/index.html');
});
const openPanel=async(page,panel)=>{await page.locator('.nav[data-view="newsView"]').click();await page.locator(`.insightTab[data-panel="${panel}"]`).click()};

test('the list tells what was scanned, can be narrowed to one market and extended',async({page})=>{
  await openPanel(page,'dividendPanel');
  await expect(page.locator('#dividendScope')).toHaveText(/829 yhtiötä \(Suomi, Ruotsi\)/);
  const cards=page.locator('#dividendList .card');
  await expect(cards).toHaveCount(15);
  await expect(cards.nth(2)).toContainText('UUSI');
  await expect(cards.nth(1)).not.toContainText('UUSI');
  await page.locator('#dividendMore').click();
  await expect(cards).toHaveCount(30);
  await page.locator('#dividendMarkets .marketChip',{hasText:'Suomi'}).click();
  await expect(cards).toHaveCount(10);
  await expect(cards.first()).toHaveAttribute('data-rank','1');
  await expect(page.locator('#dividendMore')).toBeHidden();
});

test('an extra dividend is told apart from the yield, on the list and on an own company',async({page})=>{
  all[0].extra_yield_pct=2.1;LISTINGS['NOKIA.HE'].dividends.extra_yield_pct=1.75;
  await page.reload();
  await openPanel(page,'dividendPanel');
  const cards=page.locator('#dividendList .card');
  await expect(cards.first()).toContainText('ylimääräinen erä tai väliosinko, 2.1 %');
  await expect(cards.nth(1)).not.toContainText('ylimääräinen erä');
  expect(await page.evaluate(()=>METRIC_GLOSSARY.ttm[1])).toContain('lisäosinko ei ole mukana');
  await page.locator('#dividendWatchInput').fill('Nokia');
  await page.locator('#dividendWatchInput').press('Enter');
  await page.locator('#dividendWatchResults .watchPick').first().click();
  await expect(page.locator('#dividendList .card[data-ticker="NOKIA.HE"]')).toContainText('väliosinko, 1.8 %');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
});

test('a company is added by its name, Helsinki first, and lands in the ranking',async({page})=>{
  await openPanel(page,'dividendPanel');
  await page.locator('#dividendWatchInput').fill('Nokia');
  await page.locator('#dividendWatchInput').press('Enter');
  const picks=page.locator('#dividendWatchResults .watchPick');
  await expect(picks).toHaveCount(2);
  await expect(picks.first()).toContainText('NOKIA.HE');
  await picks.first().click();
  const card=page.locator('#dividendList .card[data-ticker="NOKIA.HE"]');
  await expect(card).toHaveAttribute('data-rank','16');
  await expect(card).toBeInViewport();
  await expect(page.locator('#dividendWatchFeedback')).toHaveText('Nokia Oyj lisätty listalle sijalla 16.');
});

test('adding a company that is already listed says so instead of doing nothing',async({page})=>{
  await openPanel(page,'rocketPanel');
  await page.locator('#rocketWatchInput').fill('su3.he');
  await page.locator('#rocketPanel [data-watch-add]').click();
  await expect(page.locator('#rocketWatchFeedback')).toHaveText('Suomi Company 3 on jo listalla sijalla 4.');
  await page.locator('#rocketWatchInput').fill('Zzyzx Unknown');
  await page.locator('#rocketPanel [data-watch-add]').click();
  await expect(page.locator('#rocketWatchFeedback')).toContainText('ei löytynyt');
});

test('risk comparison ranks owned and followed shares against the market',async({page})=>{
  await page.locator('.nav[data-view="riskView"]').click();
  await page.locator('#riskWatchInput').fill('Tesla');
  await page.locator('[data-watch-form="risk"] button').click();
  await page.locator('#riskWatchResults .watchPick').first().click();
  const cards=page.locator('#riskCompare .card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('Tesla');
  await expect(cards.nth(0)).toContainText('6,0 % päivässä · 6,0× markkina');
  await expect(cards.nth(1)).toContainText('SALKUSSA');
  await expect(cards.nth(2)).toContainText('Maailman osakemarkkina');
  // Following a company never adds it to the portfolio.
  expect(await page.evaluate(()=>state.holdings.length)).toBe(1);
  await page.reload();
  await page.locator('.nav[data-view="riskView"]').click();
  await expect(cards.nth(0)).toContainText('Tesla');
  await cards.nth(0).locator('[data-watch-action="remove"]').click();
  await expect(cards).toHaveCount(2);
});

test('an own company below the published list gets its points but no invented place',async({page})=>{
  await page.route('**/insights.json*',route=>route.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify({...insights,rockets_more:Array.from({length:60},(_,i)=>row(i+100,'USA',{score:40}))})}));
  await page.reload();
  await openPanel(page,'rocketPanel');
  await page.locator('#rocketWatchInput').fill('TSLA');
  await page.locator('#rocketPanel [data-watch-add]').click();
  await expect(page.locator('#rocketWatchFeedback')).toHaveText('Tesla, Inc. lisätty listalle. Pisteet eivät riitä haun 75 parhaan joukkoon.');
  await expect(page.locator('#rocketList .card')).toHaveCount(16);
  await expect(page.locator('#rocketList .card[data-ticker="TSLA"] .score')).toContainText('20');
});

test('every dividend company shows the tax by its home country, not by its exchange',async({page})=>{
  await page.route('**/insights.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...insights,
    dividends:['KNEBV.HE','TELIA1.HE','DANSKE.CO','TRMD-A.CO','OTL.OL'].map((ticker,i)=>({...row(i,'Suomi'),ticker})),dividends_more:[]})}));
  await page.reload();
  await openPanel(page,'dividendPanel');
  const note=t=>page.locator(`#dividendList .card[data-ticker="${t}"] .taxNote`);
  await expect(note('KNEBV.HE')).toContainText('Molemmat tilit käyvät');
  await expect(note('TELIA1.HE')).toContainText('AOT on parempi');
  await expect(note('TELIA1.HE')).toContainText('AOT 25,5 %, OST 40,5 %');
  await expect(note('DANSKE.CO')).toContainText('loput 12 % haetaan itse');
  await expect(note('TRMD-A.CO')).toContainText('Iso-Britannia');
  await expect(note('OTL.OL')).toContainText('Tarkista verotus');
  await page.locator('#taxGuide summary').click();
  await expect(page.locator('#taxGuideBody tr',{hasText:'Alankomaat'})).toHaveText('Alankomaat151525,540,5');
  await expect(page.locator('#taxGuideSources a')).toHaveCount(6);
  for(const width of [360,390]){await page.setViewportSize({width,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0)}
});
test('searching a fund in a share list tells where funds belong',async({page})=>{
  await openPanel(page,'dividendPanel');
  await page.locator('#dividendWatchInput').fill('Storebrand Japan');
  await page.locator('#dividendWatchInput').press('Enter');
  await expect(page.locator('#dividendWatchFeedback')).toContainText('Storebrand Japan A EUR on rahasto');
});

test('dividends are filtered by home country, and the easy countries have one button',async({page})=>{
  const list=['LGEN.L Iso-Britannia','LAND.L Iso-Britannia','ENB.TO Kanada','PKN.WA Puola','MO USA','INGA.AS Alankomaat','TELIA1.HE Suomi','DANSKE.CO Tanska','GRLA.CO Tanska']
    .map((x,i)=>{const [ticker,market]=x.split(' ');return row(i,market,{ticker,name:ticker})});
  await page.route('**/insights.json*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...insights,dividends:list,dividends_more:[]})}));
  await page.setViewportSize({width:360,height:800});await page.reload();
  await openPanel(page,'dividendPanel');
  const chips=page.locator('#dividendMarkets .marketChip'),cards=page.locator('#dividendList .card');
  const tickers=()=>cards.evaluateAll(x=>x.map(y=>y.dataset.ticker));
  await expect(chips).toHaveText(['Kaikki','Helpot maat','Alankomaat','Iso-Britannia','Kanada','Puola','Ruotsi','USA','Tanska','Muut maat']);
  await chips.filter({hasText:'Helpot maat'}).click();
  expect(await tickers()).toEqual(['LGEN.L','ENB.TO','PKN.WA','MO','INGA.AS','TELIA1.HE']);
  await chips.filter({hasText:'Iso-Britannia'}).click();
  expect(await tickers()).toEqual(['LGEN.L','LAND.L']);
  await expect(cards.nth(1)).toContainText('peritään Britanniassa 20');
  await chips.filter({hasText:'Ruotsi'}).click();
  expect(await tickers()).toEqual(['TELIA1.HE']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
});

test('the dividend search offers the home listing before receipts and tells the home country',async({page})=>{
  await openPanel(page,'dividendPanel');
  await page.locator('#dividendWatchInput').fill('Unilever');
  await page.locator('#dividendWatchInput').press('Enter');
  const picks=page.locator('#dividendWatchResults .watchPick');
  await expect(picks.first()).toContainText('ULVR.L');await expect(picks.first()).toContainText('Iso-Britannia');
  await expect(picks.filter({hasText:'NYQ'})).toContainText('Kotimaa ei tiedossa');
});
