import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkAlphaInstrumentRoute,ALPHA_ORIGIN} from '../scripts/qa/check-alpha-instrument-route.mjs';
const now=Date.UTC(2026,10,30,7);
const body={version:1,symbol:'NOKIA.HE',
 quote:{status:'ok',value:{price:5,currency:'EUR',observedAt:now-3600000,source:'official-test-fixture'}}};
const reply=(payload=body,{status=200,cors='*',contentType='application/json'}={})=>
 new Response(JSON.stringify(payload),{status,headers:{'Content-Type':contentType,
  'Access-Control-Allow-Origin':cors}});
test('exact symbol + recent dated EUR quote + Alpha CORS passes, without portfolio payload',async()=>{
 let requested;
 const res=await checkAlphaInstrumentRoute({now,fetchImpl:async(url,opts)=>{requested={url,opts};return reply()}});
 assert.equal(res.status,'PASS');assert.equal(res.cors,true);assert.equal(res.quote,true);
 assert.equal(requested.url.endsWith('symbol=NOKIA.HE'),true);
 assert.equal(requested.opts.headers.Origin,ALPHA_ORIGIN);
 assert.equal(requested.opts.body,undefined);
});
test('missing route, CORS, wrong company, absent date and stale quote fail closed',async()=>{
 for(const res of [
  reply({error:'not found'},{status:404}),
  reply(body,{cors:'https://unrelated.test'}),
  reply({...body,symbol:'WRONG.HE'}),
  reply({...body,quote:{status:'ok',value:{price:5,currency:'EUR',source:'test'}}}),
  reply({...body,quote:{status:'ok',value:{price:5,currency:'EUR',observedAt:now-180*3600000,source:'test'}}})
 ]){
  const result=await checkAlphaInstrumentRoute({now,fetchImpl:async()=>res});
  assert.equal(result.status,'NO_GO');
 }
});
