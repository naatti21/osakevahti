import {test,expect} from '@playwright/test';

// Synthetic data only. Every external request is answered here, so results never
// depend on the market, the date or the network.
const KEY='osakevahti.single.v1';
const NOW=Date.parse('2026-11-18T12:00:00Z'); // Wednesday 14:00 in Helsinki
// Weekdays without a bar in five years of KNEBV.HE and AAPL daily history, last two years.
// The unscheduled US day of mourning 2025-01-09 cannot be computed and is left out.
const HOLIDAYS={
  'Europe/Helsinki':['2025-01-01','2025-01-06','2025-04-18','2025-04-21','2025-05-01','2025-05-29','2025-06-20',
    '2025-12-24','2025-12-25','2025-12-26','2025-12-31','2026-01-01','2026-01-06','2026-04-03','2026-04-06',
    '2026-05-01','2026-05-14','2026-06-19','2026-12-24','2026-12-25','2026-12-31'],
  'America/New_York':['2025-01-01','2025-01-20','2025-02-17','2025-04-18','2025-05-26','2025-06-19','2025-07-04',
    '2025-09-01','2025-11-27','2025-12-25','2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25',
    '2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25']
};
const holding=(id,symbol,name,extra={})=>({id,symbol,name,quantity:10,buyPrice:50,currency:'EUR',
  account:'Synthetic',accountType:'AOT',broker:'Synthetic',accountDetailsConfirmed:true,
  assetType:'stock',trailingPct:12,riskClass:'medium',...extra});
const instrument=(symbol,price,extra={})=>({version:1,symbol,name:symbol+' Oyj',currency:'EUR',instrumentType:'EQUITY',
  quote:{status:'ok',value:{symbol,currency:'EUR',price,observedAt:NOW-60000,changePct:1.5,source:'Yahoo Finance',exchange:'Helsinki'}},
  risk:{status:'ok',atr14:2,high20:price+4,low20:price-6,trend:'NOUSU'},
  radar:{status:'unavailable',reason:'too-little-history'},dividends:{status:'unavailable',reason:'no-dividend-events'},
  news:{status:'ok',items:[]},...extra});

async function open(page,holdings,answers){
  await page.clock.install({time:NOW});
  const requested=[];
  await page.route(url=>url.hostname!=='127.0.0.1',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/instrument'){
      const symbol=url.searchParams.get('symbol');requested.push(url.search);
      const body=answers[symbol]||{version:1,symbol,quote:{status:'unavailable',reason:'unknown-symbol'}};
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
    }
    return route.fulfill({status:404,contentType:'application/json',body:'{}'});
  });
  await page.addInitScript(([key,value])=>{if(!localStorage.getItem(key))localStorage.setItem(key,value)},
    [KEY,JSON.stringify({baseCurrency:'EUR',holdings})]);
  await page.goto('/index.html');
  await page.evaluate(()=>refreshMarket(false));
  return requested;
}
const stored=(page,id)=>page.evaluate(([key,id])=>JSON.parse(localStorage.getItem(key)).holdings.find(h=>h.id===id),[KEY,id]);

test('a listing outside the shared feed gets price, risk levels and its own news',async({page})=>{
  const news={status:'ok',items:[{headline:'Synthetic order win',url:'https://example.com/a',source:'Synthetic Wire',datetime:NOW/1000-3600,focus:true},
    {headline:'Unsafe link',url:'javascript:alert(1)',source:'Synthetic Wire',datetime:NOW/1000-7200,focus:true}]};
  const requested=await open(page,[holding('a','KNEBV.HE','Synthetic Lift',{providerSymbol:'KNEBV.HE'})],
    {'KNEBV.HE':instrument('KNEBV.HE',60,{news})});
  const h=await stored(page,'a');
  expect(h.currentPrice).toBe(60);
  expect(h).toMatchObject({atr:2,high20:64,low20:54});
  await expect(page.locator('#portfolioValue')).toContainText('600');
  await page.locator('.nav[data-view="newsView"]').click();
  await expect(page.locator('#news .card')).toHaveCount(2);
  await expect(page.locator('#news a.card')).toHaveCount(1);
  await expect(page.locator('#news a.card')).toHaveAttribute('href','https://example.com/a');
  // Only the ticker leaves the device: no quantity, price or account. EUNL.DE is the market benchmark.
  expect(new Set(requested)).toEqual(new Set(['?symbol=KNEBV.HE','?symbol=EUNL.DE']));
});

test('a price in another currency is refused and the holding is named in the warning',async({page})=>{
  const usd=instrument('KNEBV.HE',60);usd.quote.value.currency='USD';usd.currency='USD';
  await open(page,[holding('a','KNEBV.HE','Synthetic Lift',{providerSymbol:'KNEBV.HE'})],{'KNEBV.HE':usd});
  expect((await stored(page,'a')).currentPrice||null).toBeNull();
  await expect(page.locator('#portfolioValue')).not.toContainText('600');
  await expect(page.locator('#portfolioView')).toContainText('Synthetic Lift');
});

test('a hand-entered price counts at once and gives way only to a newer trade',async({page})=>{
  const answers={};
  await open(page,[holding('a','ZZZZ.HE','Synthetic Unlisted',{providerSymbol:'ZZZZ.HE'})],answers);
  await page.evaluate(()=>openDlg('a'));
  await page.locator('#manualPrice').fill('42');
  await page.locator('#form button[type="submit"]').click();
  await expect(page.locator('#portfolioValue')).toContainText('420');
  expect(await stored(page,'a')).toMatchObject({currentPrice:42,quoteSource:'USER_ENTERED'});
  answers['ZZZZ.HE']=instrument('ZZZZ.HE',60); // traded before the entry
  await page.evaluate(()=>loadInstruments(true).then(()=>refreshMarket(false)));
  expect((await stored(page,'a')).currentPrice).toBe(42);
  answers['ZZZZ.HE'].quote.value.observedAt=NOW+500000;
  await page.clock.fastForward(600000);
  await page.evaluate(()=>loadInstruments(true));
  // The timer may already have a refresh running, so ask until the new trade is in.
  await expect.poll(async()=>{await page.evaluate(()=>refreshMarket(false));return (await stored(page,'a')).currentPrice}).toBe(60);
});

test('changing the ticker drops the old listing price and fetches the new one',async({page})=>{
  await open(page,[holding('a','KNEBV.HE','Synthetic Lift',{providerSymbol:'KNEBV.HE'})],
    {'KNEBV.HE':instrument('KNEBV.HE',60),'QTCOM.HE':instrument('QTCOM.HE',12)});
  await page.evaluate(()=>openDlg('a'));
  await page.locator('#symbol').fill('QTCOM.HE');
  await page.locator('#providerSymbol').fill('QTCOM.HE');
  await page.locator('#form button[type="submit"]').click();
  await expect.poll(async()=>(await stored(page,'a')).currentPrice).toBe(12);
  const h=await stored(page,'a');
  expect(h.highWatermark).toBe(12);
  expect(h.high20).toBe(16);
});

test('the protection level stays below the recent high and a crash still raises the alarm',async({page})=>{
  await open(page,[holding('a','KNEBV.HE','Synthetic Lift',{providerSymbol:'KNEBV.HE'})],{});
  const risk=await page.evaluate(()=>{
    const base={...state.holdings[0],atr:2,high20:100,low20:90,highWatermark:100,quoteTimestamp:Date.now(),quoteSource:'WORKER',manualStop:null};
    const at=price=>evaluateRisk({...base,currentPrice:price},1000,1);
    return {calm:at(99),slide:at(94),crash:at(50)};
  });
  expect(risk.calm.atrStop).toBe(95);
  expect(risk.slide.atrStop).toBe(95);
  for(const r of [risk.slide,risk.crash]){
    expect(r.activeStop).toBeGreaterThan(0);
    expect(r.distancePct).toBeLessThan(0);
  }
});

test('exchange holidays match the days without trading in 2025-2026',async({page})=>{
  await open(page,[],{});
  const closed=await page.evaluate(()=>Object.fromEntries(['Europe/Helsinki','America/New_York'].map(tz=>{
    const days=[];
    for(let t=Date.UTC(2025,0,1);t<Date.UTC(2027,0,1);t+=86400000){
      const d=new Date(t);
      if(d.getUTCDay()%6&&marketClosedDay(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),tz))days.push(d.toISOString().slice(0,10));
    }
    return [tz,days];
  })));
  expect(closed).toEqual(HOLIDAYS);
});

test('protection levels stay visible when another holding has no price',async({page})=>{
  await open(page,[holding('a','KNEBV.HE','Synthetic Lift',{providerSymbol:'KNEBV.HE'}),
    holding('b','','Synthetic Unlinked Fund',{assetType:'fund',accountType:'FUND'})],{'KNEBV.HE':instrument('KNEBV.HE',60)});
  await page.locator('.nav[data-view="riskView"]').click();
  await expect(page.locator('#riskSummary')).toContainText('ei laskettavissa');
  const card=page.locator('#risks .card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.riskMetrics5')).toContainText('59,00');
  await expect(card).toContainText('paino ei tiedossa');
  await expect(card).not.toContainText('Riskibudjetista käytetty');
});

test('the latest closing price is current while the market is closed',async({page})=>{
  await open(page,[],{});
  const cases=[
    // now, quote, currency, isLastClose (Helsinki +2, New York -5 in winter)
    ['2026-11-18T21:00:00Z','2026-11-18T16:29:00Z','EUR',true],
    ['2026-11-18T21:00:00Z','2026-11-17T16:29:00Z','EUR',false],
    ['2026-11-18T21:00:00Z','2026-11-18T10:00:00Z','EUR',false],
    ['2026-11-18T06:00:00Z','2026-11-17T16:29:00Z','EUR',true],
    ['2026-11-18T12:00:00Z','2026-11-17T16:29:00Z','EUR',false],
    ['2026-12-26T12:00:00Z','2026-12-23T16:29:00Z','EUR',true],
    ['2026-12-26T12:00:00Z','2026-12-24T18:00:00Z','USD',true],
    ['2026-12-26T12:00:00Z','2026-12-23T21:00:00Z','USD',false]
  ];
  for(const [now,quote,currency,expected] of cases){
    await page.clock.setFixedTime(new Date(now));
    expect(await page.evaluate(([quote,currency])=>quoteIsLastClose({symbol:currency==='USD'?'AAPL':'KNEBV.HE',currency,assetType:'stock',
      quoteTimestamp:Date.parse(quote)}),[quote,currency]),`${now} / ${quote} ${currency}`).toBe(expected);
  }
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
  expect(await page.evaluate(()=>marketPhase())).toBe('Helsinki kiinni tänään · USA kiinni tänään');
  await page.clock.setFixedTime(new Date('2026-11-18T15:00:00Z'));
  expect(await page.evaluate(()=>marketPhase())).toBe('Helsinki auki · USA auki');
});

test('an empty context in the status feed does not wipe the market context',async({page})=>{
  await open(page,[],{});
  await page.route('**/market-context.json*',route=>route.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify({assets:{HELSINKI:{price:6000,day_change_pct:1.25}}})}));
  await page.route('**/portfolio-status.json*',route=>route.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify({market_context:{},assets:{}})}));
  await page.evaluate(()=>loadMarketContext().then(()=>loadSharedStatus()));
  await expect(page.locator('#marketContext')).toContainText('+1.25 %');
});
