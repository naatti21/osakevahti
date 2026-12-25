import test from 'node:test';
import assert from 'node:assert/strict';
import {createInstrumentClient} from '../engine/instrument-client.mjs';
const now=1798000000000;
const good=symbol=>({version:1,symbol,quote:{status:'ok',value:{symbol,currency:'EUR',price:12,observedAt:now}},news:{status:'ok',items:[]}});
const make=(fetchImpl,clock=()=>now)=>createInstrumentClient({origin:'https://worker.test',fetchImpl,now:clock});
const symbolOf=url=>new URL(url).searchParams.get('symbol');

test('one request per listing, three at a time, only the symbol is sent',async()=>{
  let active=0,max=0;const urls=[];
  const client=make(async(url,options)=>{
    urls.push(url);assert.equal(options.credentials,'omit');max=Math.max(max,++active);
    await new Promise(r=>setTimeout(r,5));active--;return Response.json(good(symbolOf(url)));
  });
  await Promise.all(['A','A','B','C','D','E'].map(s=>client.lookup(s)));await client.lookup('A');
  assert.equal(urls.length,5);assert.equal(max,3);
  assert.ok(urls.every(url=>[...new URL(url).searchParams.keys()].join()==='symbol'));
});
test('an old Worker, a wrong symbol or a bad price is an error',async()=>{
  for(const body of [{assets:{A:{price:12}}},good('B'),{...good('A'),quote:{status:'ok',value:{...good('A').quote.value,price:-1}}},
    {...good('A'),quote:{status:'ok',value:{...good('A').quote.value,observedAt:now+3600000}}}]){
    const x=await make(async()=>Response.json(body)).lookup('A');
    assert.equal(x.quote.status,'error');assert.deepEqual(x.news.items,[]);
  }
});
test('a failure is retried but does not erase the last good answer',async()=>{
  let time=now,ok=true,calls=0;
  const client=make(async()=>{calls++;return ok?Response.json(good('A')):new Response('',{status:502})},()=>time);
  await client.lookup('A');ok=false;time+=600000;
  assert.equal((await client.lookup('A')).quote.status,'error');
  assert.equal(client.peek('A').quote.status,'ok');
  await client.lookup('A');assert.equal(calls,3);
});
