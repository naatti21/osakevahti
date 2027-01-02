import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKETS, buildInsights, candidates, companyKey, dividendEligible, rank, roughDividendScore, uniqueCompanies, yahooClient } from '../scripts/build-insights.mjs';

const quote=(symbol,name,marketName,extra={})=>({symbol,longName:name,marketName,quoteType:'EQUITY',currency:'EUR',
  regularMarketPrice:10,averageDailyVolume3Month:1_000_000,trailingAnnualDividendYield:0.05,fiftyTwoWeekChangePercent:10,
  fiftyTwoWeekHighChangePercent:-0.05,fiftyDayAverageChangePercent:0.1,twoHundredDayAverageChangePercent:0.2,...extra});
const listing=(symbol,score)=>({name:symbol+' Oyj',
  dividends:{status:'ok',score,label:'SEURAA',yield_pct:5,extra_yield_pct:1.234,dividend_years:5,return_12m:10,max_drawdown:-9},
  radar:{status:'ok',score,label:'SEURAA',m1:1,m3:2,m6:3,volume_ratio:1,distance_high:-5,volatility:1.5,risk:'kohtalainen'}});
const market=(over={})=>({open:async()=>{},
  list:async m=>Array.from({length:4},(_,i)=>quote(m.name+i,`${m.name} Company ${i}`,m.name)),
  listing:async s=>listing(s,s==='Ruotsi2'?90:50),...over});

test('second listings and other share classes of one company are dropped, illiquid ones first',()=>{
  const kept=uniqueCompanies([quote('NOKIA.HE','Nokia Oyj','Suomi'),quote('NOK','Nokia Corporation','USA',{averageDailyVolume3Month:9e6}),
    quote('KESKOA.HE','Kesko Oyj','Suomi',{averageDailyVolume3Month:20_000}),quote('KESKOB.HE','Kesko Oyj','Suomi'),
    quote('TINY.HE','Tiny Oyj','Suomi',{averageDailyVolume3Month:10}),quote('ETF.HE','Fund','Suomi',{quoteType:'ETF'}),
    quote('ODD.HE','Odd Oyj','Suomi',{currency:'XXX'})],100_000);
  assert.deepEqual(kept.map(q=>q.symbol),['NOKIA.HE','KESKOB.HE']);
  assert.notEqual(companyKey(quote('A','Sampo Oyj')),companyKey(quote('B','Sanoma Oyj')));
});

test('companies without a dividend are not candidates and the home market is always represented',()=>{
  const strong=Array.from({length:200},(_,i)=>quote('S'+i,'Strong '+i,'Ruotsi'));
  const picked=candidates([...strong,quote('WEAK.HE','Weak Oyj','Suomi',{trailingAnnualDividendYield:0.01}),
    quote('NONE.HE','None Oyj','Suomi',{trailingAnnualDividendYield:0})],'dividends').map(q=>q.symbol);
  assert.equal(picked.length,91);assert.ok(picked.includes('WEAK.HE'));assert.ok(!picked.includes('NONE.HE'));
});

test('the whole market is ranked by score and the counts describe the real scan',async()=>{
  const data=await buildInsights({yahoo:market(),log:()=>{}});
  assert.equal(data.dividends[0].ticker,'Ruotsi2');assert.equal(data.rockets[0].score,90);
  assert.equal(data.dividends[0].extra_yield_pct,1.23); // the app shows the part left out of the yield
  assert.equal(data.dividend_universe_count,16);assert.equal(data.rocket_universe_count,MARKETS.filter(m=>m.rockets!==false).length*4);
  assert.equal(data.dividends.length,15);assert.equal(data.dividends_more.length,1);
  assert.ok(data.dividends.every(x=>x.listed_since===null),'nothing is "new" on the first list');
});

test('a company that enters the list later carries its own date',()=>{
  const now=new Date('2026-12-25T12:00:00Z'),old='2026-12-01T00:00:00.000Z';
  const rows=rank([{ticker:'A',score:1},{ticker:'B',score:2},{ticker:'C',score:3},null],[{ticker:'A',listed_since:null},{ticker:'B',listed_since:old}],now);
  assert.deepEqual(rows.map(x=>[x.ticker,x.listed_since]),[['C',now.toISOString()],['B',old],['A',null]]);
});

test('home market companies stay available for the market filter below the general cut',()=>{
  const rows=[...Array.from({length:200},(_,i)=>({ticker:'S'+i,market:'Ruotsi',score:50})),{ticker:'F.HE',market:'Suomi',score:1}];
  const kept=rank(rows,null,new Date());
  assert.equal(kept.length,76);assert.equal(kept.at(-1).ticker,'F.HE');
});

test('an empty market or mostly failing histories stop the scan instead of publishing a thin list',async()=>{
  await assert.rejects(buildInsights({yahoo:market({list:async()=>[]}),log:()=>{}}),/Empty list/);
  await assert.rejects(buildInsights({yahoo:market({listing:async()=>{throw new Error('HTTP 429')}}),log:()=>{}}),/could be scored/);
});

test('the client pages through a market and stops when Yahoo refuses the session',async()=>{
  const offsets=[];
  const reply=(body,status=200)=>new Response(typeof body==='string'?body:JSON.stringify(body),{status});
  const client=yahooClient(async(url,options={})=>{
    if(url.includes('fc.yahoo'))return new Response('',{status:404,headers:{'set-cookie':'A=1; Path=/'}});
    if(url.includes('getcrumb')){assert.equal(options.headers.Cookie,'A=1');return reply('token')}
    const {offset}=JSON.parse(options.body);offsets.push(offset);
    return reply({finance:{result:[{total:300,quotes:Array.from({length:offset?50:250},(_,i)=>({symbol:'S'+(offset+i)}))}]}});
  });
  await client.open();
  assert.equal((await client.list(MARKETS[0])).length,300);assert.deepEqual(offsets,[0,250]);
  await assert.rejects(yahooClient(async()=>reply('Unauthorized',401)).open(),/crumb HTTP 401/);
});

test('a company is taken from its home exchange, and foreign listings do not pass for home companies',()=>{
  const gb={currency:'GBp',regularMarketPrice:1000},ca={currency:'CAD'},pl={currency:'PLN',financialCurrency:'PLN'};
  assert.deepEqual(uniqueCompanies([quote('ENB','Enbridge Inc.','USA',{currency:'USD',averageDailyVolume3Month:9e6}),quote('ENB.TO','Enbridge Inc.','Kanada',ca),
    quote('AAPL','Apple Inc.','USA',{currency:'USD'}),quote('AAPL.TO','Apple Inc.','Kanada',ca),
    quote('TELIA1.HE','Telia Company AB','Suomi'),quote('TELIA.ST','Telia Company AB','Ruotsi',{currency:'SEK'})],1).map(q=>q.symbol),['ENB.TO','AAPL','TELIA1.HE']);
  const ok=(...x)=>dividendEligible(quote(...x));
  for(const x of [['ULVR.L','Unilever PLC','Iso-Britannia',gb],['ENB.TO','Enbridge Inc.','Kanada',ca],['PKN.WA','Orlen S.A.','Puola',pl],['KO','Coca-Cola','USA',{financialCurrency:'USD'}],['INGA.AS','ING','Alankomaat'],['TELIA.ST','Telia','Ruotsi']])assert.ok(ok(...x),x[0]);
  for(const [why,...x] of [['a receipt','UL','Unilever PLC','USA',{financialCurrency:'USD'}],['an unlisted receipt','ZZZ','Foreign S.A.','USA',{financialCurrency:'BRL'}],['Jersey','GLEN.L','Glencore plc','Iso-Britannia',gb],['unchecked country','XXXX.L','Some Fund Ltd','Iso-Britannia',gb],
    ['Jersey behind a British ISIN','EXPN.L','Experian plc','Iso-Britannia',gb],['investment trust','CTY.L','The City of London Investment Trust plc','Iso-Britannia',gb],['investment trust','HICL.L','HICL Infrastructure PLC Ord','Iso-Britannia',gb],
    ['dollar line','ULVR.L','Unilever PLC','Iso-Britannia',{currency:'USD'}],['REIT has its own tax','LAND.L','Land Securities','Iso-Britannia',gb],['partnership','EPD','Enterprise Products Partners L.P.','USA',{financialCurrency:'USD'}],
    ['US receipt in Toronto','AAPL.TO','Apple Inc.','Kanada',ca],['foreign in Warsaw','AAPL.WA','Apple Inc.','Puola',{currency:'PLN',financialCurrency:'USD'}],['Luxembourg','ZAB.WA','Zabka Group S.A.','Puola',pl],
    ['fund','PTY','PIMCO Corporate & Income Opportunity Fund','USA',{financialCurrency:'USD'}],['split fund','LBS.TO','Life & Banc Split Corp.','Kanada',ca],['preferred share','PWF-PT.TO','Power Financial','Kanada',ca],['no dividend list','MC.PA','LVMH','Ranska']])assert.ok(!ok(...x),why);
});

test('London yields are read from pounds over pence',()=>{
  assert.equal(roughDividendScore(quote('LGEN.L','Legal & General','Iso-Britannia',{currency:'GBp',trailingAnnualDividendYield:0.0005})),roughDividendScore(quote('X','X','USA',{trailingAnnualDividendYield:0.05})));
});

test('every dividend market keeps its best companies for the country filter',()=>{
  const rows=[...Array.from({length:200},(_,i)=>({ticker:'S'+i,market:'Ruotsi',score:50})),...Array.from({length:30},(_,i)=>({ticker:`P${i}.WA`,market:'Puola',score:30-i}))];
  assert.deepEqual(rank(rows,null,new Date(),['Puola']).slice(75).map(x=>x.ticker),Array.from({length:20},(_,i)=>`P${i}.WA`));
  const strong=Array.from({length:200},(_,i)=>quote('S'+i,'Strong '+i,'Ruotsi')),weak=quote('PKN.WA','Orlen','Puola',{trailingAnnualDividendYield:.01});
  assert.ok(candidates([...strong,weak],'dividends').includes(weak));assert.ok(!candidates([...strong,{...weak,fiftyDayAverageChangePercent:-.06,twoHundredDayAverageChangePercent:-.09}],'rockets').includes(weak));
});
