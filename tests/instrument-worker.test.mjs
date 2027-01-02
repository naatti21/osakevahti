import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.js';
import {chartInstrumentData,instrumentNews,listingSymbol,yearOfDividends} from '../worker/instrument-data.mjs';

const DAY=86400000,now=Date.UTC(2026,11,23,17);
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
// 400 daily bars rising 0.1 a day; the last bar is the quote's own trading day.
function chart(change=()=>{}){
  const timestamp=Array.from({length:400},(_,i)=>(now-9*3600000-(399-i)*DAY)/1000);
  const close=timestamp.map((_,i)=>100+i/10);
  const result={
    meta:{symbol:'NEWX.HE',currency:'EUR',instrumentType:'EQUITY',regularMarketPrice:140,regularMarketTime:now/1000,
      gmtoffset:7200,chartPreviousClose:50,longName:'New X Oyj',fullExchangeName:'Helsinki'},
    timestamp,indicators:{quote:[{close,high:close.map(x=>x+1),low:close.map(x=>x-1),volume:close.map(()=>1000)}]},
    events:{dividends:{a:{date:now/1000-30*86400,amount:2},b:{date:now/1000-180*86400,amount:5}}}};
  change(result);
  return {chart:{result:[result]}};
}
const read=change=>chartInstrumentData('NEWX.HE',chart(change),now);

test('any listing gets a dated price, day change from the previous session, risk levels and scores',()=>{
  const x=read();
  assert.equal(x.quote.status,'ok');
  assert.equal(x.quote.value.observedAt,now);
  near(x.quote.value.changePct,(140/139.8-1)*100); // bar 398, not chartPreviousClose
  near(x.risk.atr14,2);near(x.risk.high20,140.9);near(x.risk.low20,137);assert.equal(x.risk.trend,'nousu');
  near(x.radar.m1,(139.9/137.8-1)*100);near(x.radar.volume_ratio,1);near(x.radar.distance_high,0);
  assert.equal(x.dividends.amount,7);near(x.dividends.yield_pct,7/139.9*100);
});
test('scores follow the formula of the scheduled lists',()=>{
  const x=read(),d=x.dividends;
  const r12=(139.9/114.7-1)*100;
  near(d.score,(7/139.9*100/7)*35+d.dividend_years/5*30+(r12+25)/55*20+15);
  const {m1,m3,m6}=x.radar;
  near(x.radar.score,(m1+10)/40*25+(m3+15)/75*25+(m6+20)/120*20+.2/1.7*12+13+5);
});
test('empty bars are skipped but a broken or holey history is refused',()=>{
  assert.equal(read(r=>{r.indicators.quote[0].close[50]=null}).radar.status,'ok');
  for(const change of [r=>{for(let i=0;i<40;i++)r.indicators.quote[0].close[i]=null},r=>{r.indicators.quote[0].close[9]=-1},r=>{r.timestamp[9]=r.timestamp[8]}]){
    const x=read(change);
    assert.equal(x.quote.status,'ok');assert.equal(x.quote.value.changePct,null);
    for(const part of [x.risk,x.radar,x.dividends])assert.equal(part.status,'unavailable');
  }
});
test('a year of dividends never holds two financial years or the same season twice',()=>{
  const at=Date.parse('2026-12-31T12:00:00Z');
  const year=(text,time=at)=>{
    const {amount,extra}=yearOfDividends(text.split(' ').map(x=>{const [day,sum]=x.split(':');return {date:Date.parse(day)/1000,amount:+sum}}),time);
    return [+amount.toFixed(4),+extra.toFixed(4)];
  };
  const first='2024-03-22:0.92 2025-03-21:0.94 2026-03-25:0.96 2026-08-05:0.34';
  assert.deepEqual(year(first),[.96,.34]); // first interim dividend on top of a full yearly one
  assert.deepEqual(year(first+' 2027-03-24:0.55',Date.parse('2027-04-01')),[.89,0]); // the yearly part shrinks
  assert.deepEqual(year(first+' 2027-03-24:0.55 2027-08-04:0.36',Date.parse('2027-12-31')),[.91,0]);
  // An extra payment near the regular one, before or after it, never takes its place.
  for(const extra of ['2026-02-20:0.34 2026-03-20:1','2026-03-20:0.34 2026-04-10:1','2026-03-20:1 2026-04-10:0.34'])
    assert.deepEqual(year('2024-03-22:1 2025-03-21:1 '+extra),[1,.34],extra);
  // Two payments split into four: nothing is extra.
  assert.deepEqual(year('2024-03-14:0.41 2024-09-13:0.41 2025-03-13:0.42 2025-09-10:0.42 2026-03-12:0.21 2026-06-03:0.21 2026-09-10:0.21 2026-12-04:0.21'),[.84,0]);
  // Uneven quarterly payments with moving dates are all regular.
  assert.deepEqual(year('2024-03-08:7 2024-06-04:11 2024-08-20:11 2024-11-15:4 2025-02-28:3 2025-06-02:3 2025-08-21:7 2025-12-01:7 2026-03-02:15 2026-05-27:20 2026-08-13:52 2026-11-20:70'),[157,0]);
  // A company that started paying recently has no regular year to compare with.
  assert.deepEqual(year('2025-09-10:1 2025-12-10:1 2026-03-10:1 2026-06-10:1 2026-09-10:1 2026-12-10:1'),[4,0]);
  // Yearly payment one day earlier than last year: 364 days apart, counted once.
  assert.deepEqual(year('2024-05-08:7.9 2025-05-08:9 2026-05-07:11.25',Date.parse('2026-05-07T12:00:00Z')),[11.25,0]);
  // Twelve monthly payments of one year, 352 days from first to last, are twelve different ones.
  const monthly=y=>Array.from({length:11},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}-02:1`).join(' ')+` ${y}-12-20:1`;
  assert.deepEqual(year(monthly(2026)),[12,0]);
  assert.deepEqual(year([2024,2025,2026].map(monthly).join(' ')),[12,0]);
  // One payment is split while the other grows: the split part is not extra.
  assert.deepEqual(year('2024-03-20:1 2024-09-20:1 2025-03-20:1 2025-09-20:1 2026-03-20:0.5 2026-06-20:0.5 2026-09-20:1.5'),[2.5,0]);
  // An extra payment just before the yearly one: the yearly one stays, from the day the extra arrives.
  const early='2024-03-22:1 2025-03-21:1 2026-02-20:0.34';
  assert.deepEqual(year(early,Date.UTC(2026,1,21)),[1,.34]);
  assert.deepEqual(year('2023-03-22:1 '+early,Date.UTC(2026,1,21)),[1,.34]);
  assert.deepEqual(year('2023-03-22:1 '+early+' 2026-03-20:1',Date.UTC(2026,2,20,12)),[1,.34]);
  // A cut yearly dividend a day or two weeks earlier than last year replaces the old one at once.
  for(const day of ['2026-03-20','2026-03-07'])
    assert.deepEqual(year(`2024-03-22:1 2025-03-21:1 ${day}:0.5`,Date.parse(day)+43200000),[.5,0]);
  // The same season paid early but not reduced is still a repeat.
  assert.deepEqual(year('2024-03-22:1 2025-03-21:1 2026-02-20:1.1',Date.UTC(2026,1,21)),[1.1,0]);
  assert.deepEqual(year('2024-03-22:1'),[0,0]);
});
test('an extra dividend is reported apart from the yield',()=>{
  const day=n=>now/1000-n*86400;
  const x=read(r=>{r.events.dividends=[[1010,4],[645,4],[280,4],[100,1]].map(([n,amount])=>({date:day(n),amount}))}).dividends;
  assert.equal(x.amount,4);near(x.yield_pct,4/139.9*100);near(x.extra_yield_pct,1/139.9*100);
});
test('the turn of the year does not take a dividend year away',()=>{
  const at=(time,years)=>{const shift=time-now;
    const data=chart(r=>{r.meta.regularMarketTime+=shift/1000;r.timestamp=r.timestamp.map(t=>t+shift/1000);
      r.events.dividends=Object.fromEntries(years.map(y=>[y,{date:Date.UTC(y,3,10)/1000,amount:1}]))});
    return chartInstrumentData('NEWX.HE',data,time).dividends.dividend_years};
  const five=[2022,2023,2024,2025,2026];
  assert.equal(at(Date.UTC(2026,11,31,17),five),5);
  assert.equal(at(Date.UTC(2027,0,1,17),five),5);
  assert.equal(at(Date.UTC(2027,3,11,17),[...five,2027]),5);
  assert.equal(at(Date.UTC(2027,0,1,17),[2022,2023,2024,2026]),4); // a year without a dividend is still missing
  assert.equal(at(Date.UTC(2028,0,1,17),five),4);
});
test('missing or invalid dividends are never scored as zero',()=>{
  assert.equal(read(r=>{delete r.events}).dividends.reason,'no-dividend-events');
  assert.equal(read(r=>{r.events.dividends.a.amount=-2}).dividends.status,'error');
  assert.equal(read(r=>{r.events.dividends.a.currency='USD'}).dividends.status,'error');
});
test('London pence become pounds everywhere, and ratios do not change',()=>{
  const plain=read(),x=read(r=>{r.meta.currency='GBp';r.events.dividends.a.currency='GBp'});
  assert.equal(x.quote.status,'ok');assert.equal(x.quote.value.currency,'GBP');assert.equal(x.currency,'GBP');
  near(x.quote.value.price,1.4);near(x.quote.value.changePct,plain.quote.value.changePct);
  near(x.risk.atr14,plain.risk.atr14/100);near(x.risk.high20,plain.risk.high20/100);near(x.risk.low20,plain.risk.low20/100);
  near(x.dividends.amount,.07);near(x.dividends.yield_pct,plain.dividends.yield_pct);near(x.dividends.score,plain.dividends.score);
  near(x.radar.score,plain.radar.score);
  // A dividend that already is in pounds is not divided again.
  near(read(r=>{r.meta.currency='GBp';r.events.dividends.a={date:now/1000-30*86400,amount:.02,currency:'GBP'}}).dividends.amount,.07);
});
test('wrong identity, other fractional units, bad prices and future times are refused',()=>{
  for(const meta of [{symbol:'OTHER'},{currency:'ZAc'},{regularMarketPrice:0},{regularMarketPrice:null},{regularMarketTime:null},{regularMarketTime:now/1000+7200}])
    assert.equal(read(r=>Object.assign(r.meta,meta)).quote.status,'error',JSON.stringify(meta));
  assert.equal(read(r=>{r.meta.instrumentType='INDEX'}).quote.status,'unavailable');
  assert.equal(read(r=>{r.meta.regularMarketTime-=5*86400}).quote.status,'stale');
  assert.equal(listingSymbol('https://attacker.test'),'');
});
test('news must be linked to the listing, have a safe address and a real date',()=>{
  const item={relatedTickers:['NEWX.HE'],title:'Results',publisher:'P',link:'https://example.test/a',providerPublishTime:now/1000};
  const x=instrumentNews('NEWX.HE',{news:[item,item,{...item,relatedTickers:['OTHER'],link:'https://example.test/b'},
    {...item,link:'javascript:alert(1)'},{...item,link:'https://example.test/c',providerPublishTime:0}]},now);
  assert.equal(x.items.length,1);
  assert.equal(instrumentNews('NEWX.HE',{},now).status,'unavailable');
});

async function call(path,upstream){
  const original=globalThis.fetch,calls=[];
  globalThis.fetch=async url=>{calls.push(new URL(url));return upstream(new URL(url))};
  try{
    const response=await worker.fetch(new Request('https://worker.test'+path),{}, {waitUntil(){}});
    return {response,data:await response.json(),calls};
  }finally{globalThis.fetch=original}
}
test('endpoint searches news by company name and keeps the quote when news fails',async()=>{
  const real=Date.now;Date.now=()=>now;
  try{
    const {response,data,calls}=await call('/instrument?symbol=NEWX.HE',url=>url.pathname.includes('/search')?new Response('',{status:429}):Response.json(chart()));
    assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(data.quote.value.price,140);assert.equal(data.news.status,'error');
    assert.equal(calls[1].searchParams.get('q'),'New X Oyj');
  }finally{Date.now=real}
});
test('unknown and malformed symbols',async()=>{
  const unknown=await call('/instrument?symbol=NOPE.HE',()=>new Response('{}',{status:404}));
  assert.equal(unknown.data.quote.reason,'unknown-symbol');assert.equal(unknown.calls.length,1);
  for(const symbol of ['https://other.test','nokia.he','']){
    const bad=await call('/instrument?symbol='+encodeURIComponent(symbol),()=>assert.fail('no request expected'));
    assert.equal(bad.response.status,400);
  }
});
test('the old status feed still answers on the root path',async()=>{
  globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
  const {data}=await call('/?fresh=1',()=>new Response('',{status:500})).finally(()=>{delete globalThis.caches});
  assert.equal(data.schema_version,'worker-v1.2');assert.equal(data.health.failed,7);
});
