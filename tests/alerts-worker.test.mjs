import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{AlertBox} from '../worker/worker.js';
import {composeMessages,evaluate,nextCheck,readRegistration} from '../worker/alerts.mjs';
import {createVapidKeys,encryptPayload,fromBase64Url,toBase64Url,vapidHeader} from '../worker/webpush.mjs';

const MIN=60000,NOW=Date.UTC(2026,11,28,10); // Monday
const data=(price,changePct=0,{atr=.2,high=10,age=0}={})=>({quote:{status:'ok',value:{symbol:'X.HE',price,currency:'EUR',changePct,observedAt:NOW-age}},
  risk:{status:'ok',atr14:atr,high20:high}});
const item={symbol:'X.HE',name:'X Oyj',above:null,below:null,auto:true};
const texts=x=>x.reasons.map(r=>r.text);
const told=x=>Object.assign({},x.state,...x.reasons.map(r=>r.mark));

test('push body matches the RFC 8291 example',async()=>{
  const pub=fromBase64Url('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  const jwk={kty:'EC',crv:'P-256',x:toBase64Url(pub.slice(1,33)),y:toBase64Url(pub.slice(33)),d:'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'};
  const curve={name:'ECDH',namedCurve:'P-256'};
  const sender={privateKey:await crypto.subtle.importKey('jwk',jwk,curve,false,['deriveBits']),publicKey:await crypto.subtle.importKey('raw',pub,curve,true,[])};
  const body=await encryptPayload('When I grow up, I want to be a watermelon',{
    p256dh:'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',auth:'BTBZMqHH6r4Tts7J_aSIgg'},
    {sender,salt:fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw')});
  assert.equal(toBase64Url(body),'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('the VAPID token is signed for the push service',async()=>{
  const vapid=await createVapidKeys(),header=await vapidHeader('https://fcm.googleapis.com/fcm/send/abc',vapid,'https://example.com/',NOW);
  const [,token,k]=header.match(/^vapid t=(.+), k=(.+)$/),[h,c,s]=token.split('.');
  assert.equal(k,vapid.publicKey);
  assert.deepEqual(JSON.parse(atob(c)),{aud:'https://fcm.googleapis.com',exp:NOW/1000+43200,sub:'https://example.com/'});
  const key=await crypto.subtle.importKey('raw',fromBase64Url(k),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,fromBase64Url(s),new TextEncoder().encode(h+'.'+c)));
});
test('checks run every five minutes on weekdays only',()=>{
  const at=(...x)=>Date.UTC(2026,11,...x);
  assert.equal(nextCheck(NOW),NOW+5*MIN);
  assert.equal(nextCheck(at(28,21,20)),at(29,7));
  assert.equal(nextCheck(at(28,3)),at(28,7));
  assert.equal(nextCheck(at(25,21,30)),at(28,7)); // Friday evening to Monday
});
test('an own limit is told once, again after the price has turned back, and at once when it is changed',()=>{
  const i={...item,auto:false,above:11};
  assert.deepEqual(texts(evaluate(i,data(10.9),{},NOW)),[]);
  const hit=evaluate(i,data(11),{},NOW);
  assert.deepEqual(texts(hit),['Nousi ylärajaasi 11,00 EUR.']);
  assert.deepEqual(evaluate(i,data(11.5),hit.state,NOW).reasons.length,1,'undelivered message is tried again');
  const s=told(hit);
  assert.deepEqual(texts(evaluate(i,data(11.5),s,NOW)),[]);
  assert.deepEqual(texts(evaluate(i,data(10.95),s,NOW)),[]);
  assert.equal(evaluate({...i,above:11.2},data(11.5),s,NOW).reasons.length,1);
  const back=evaluate(i,data(10.8),s,NOW).state;
  assert.equal(evaluate(i,data(11.1),back,NOW).reasons.length,1);
  assert.deepEqual(texts(evaluate({...item,auto:false,below:9},data(8.5),{},NOW)),['Laski alarajaasi 9,00 EUR.']);
});
test('a day move is told when it is unusual for the share, and again when it doubles',()=>{
  const s={broken:false},calm={high:10.1};
  assert.deepEqual(texts(evaluate(item,data(10,-2.9,calm),s,NOW)),[]);
  const first=evaluate(item,data(10,-3.4,calm),s,NOW);
  assert.deepEqual(texts(first),['Laskenut tänään 3,4 %. Tavallinen päivävaihtelu on 2,0 %.']);
  assert.deepEqual(texts(evaluate(item,data(10,-5,calm),told(first),NOW)),[]);
  assert.equal(evaluate(item,data(10,-6.1,calm),told(first),NOW).reasons.length,1);
  assert.equal(evaluate(item,data(10,3.4,calm),told(first),NOW).reasons.length,1);
  // A share that swings 6 % a day needs 9 %.
  assert.deepEqual(texts(evaluate(item,data(10,-8,{atr:.6})  ,s,NOW)),[]);
});
test('the protective level is told on crossing, not when the watch begins below it',()=>{
  const start=evaluate(item,data(9.4),{},NOW);
  assert.deepEqual(texts(start),[]);assert.equal(start.state.broken,true);
  const up=evaluate(item,data(9.8),start.state,NOW).state;assert.equal(up.broken,false);
  assert.deepEqual(texts(evaluate(item,data(9.4),up,NOW)),['Alitti suojatason 9,50 EUR.']);
});
test('an old or missing price never alerts',()=>{
  const i={...item,below:20};
  for(const d of [data(5,-50,{age:46*MIN}),null,{quote:{status:'error'}}])assert.deepEqual(evaluate(i,d,{broken:false},NOW).reasons,[]);
});
test('many companies at once become one message',()=>{
  const x={name:'X',symbol:'X',price:1,currency:'EUR',changePct:-5,observedAt:NOW,reasons:[{text:'a'}]};
  assert.equal(composeMessages([x,x,x]).length,3);
  assert.deepEqual(composeMessages([x,x,x,x]).map(m=>[m.title,m.body]),[['4 osaketta ylitti rajan','X −5,0 %, X −5,0 %, X −5,0 %, X −5,0 %']]);
  assert.equal(composeMessages([{...x,price:9.4}])[0].body,'a Kurssi 9,40 EUR klo 12.00.');
});

const ID='a'.repeat(64),ID2='b'.repeat(64);
async function browser(name='one'){
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  return {endpoint:'https://fcm.googleapis.com/fcm/send/'+name,keys:{p256dh:toBase64Url(await crypto.subtle.exportKey('raw',pair.publicKey)),auth:toBase64Url(new Uint8Array(16))}};
}
test('only real push services and valid listings are accepted',async()=>{
  const subscription=await browser(),ok={id:ID,subscription,items:[{symbol:'nokia.he',name:'Nokia'}]};
  assert.deepEqual(readRegistration(ok).items,[{symbol:'NOKIA.HE',name:'Nokia',above:null,below:null,auto:true}]);
  for(const endpoint of ['http://fcm.googleapis.com/x','https://evil.example/x','https://evilfcm.googleapis.com.evil.io/x','https://notfcm.googleapis.com/x'.replace('notfcm.','notfcm-'),'https://fcm.googleapis.com:8443/x'])
    assert.equal(readRegistration({...ok,subscription:{...subscription,endpoint}}),null,endpoint);
  for(const bad of [{id:'x'},{items:[{symbol:'a b'}]},{items:[{symbol:'A',above:-1}]},{items:[{symbol:'A',above:'5'}]},{items:Array(31).fill({symbol:'A'})}])
    assert.equal(readRegistration({...ok,...bad}),null);
});

// A minimal stand-in for Durable Object storage and the outside world.
async function setup(t){
  const map=new Map(),world={price:10,push:201,yahoo:200,sent:[],alarm:null,now:NOW};
  const clone=x=>x===undefined?x:structuredClone(x);
  const storage={get:async k=>clone(map.get(k)),put:async(k,v)=>void map.set(k,clone(v)),
    delete:async k=>{for(const x of [k].flat())map.delete(x)},
    list:async({prefix})=>new Map([...map].filter(([k])=>k.startsWith(prefix)).sort().map(([k,v])=>[k,clone(v)])),
    setAlarm:async x=>{world.alarm=x},getAlarm:async()=>world.alarm,deleteAlarm:async()=>{world.alarm=null}};
  let ready;const box=new AlertBox({storage,blockConcurrencyWhile:f=>(ready=f())});await ready;
  t.mock.method(Date,'now',()=>world.now);
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(String(url).startsWith('https://query1')){
      const symbol=decodeURIComponent(new URL(url).pathname.split('/').pop()),n=100;
      if(world.yahoo!==200)return new Response('',{status:world.yahoo});
      const timestamp=Array.from({length:n},(_,i)=>(world.now-(n-1-i)*86400000)/1000),close=timestamp.map(()=>10);close[n-1]=world.price;
      return Response.json({chart:{result:[{meta:{symbol,currency:'EUR',instrumentType:'EQUITY',regularMarketPrice:world.price,regularMarketTime:world.now/1000,gmtoffset:7200},
        timestamp,indicators:{quote:[{close,high:close.map(x=>x+.1),low:close.map(x=>x-.1),volume:close.map(()=>1)}]}}]}});
    }
    world.sent.push({url:String(url),init});await world.during?.();
    return new Response(null,{status:world.push});
  });
  const env={ALERTS:{idFromName:x=>x,get:()=>({fetch:(u,i)=>box.fetch(new Request(u,i))})}};
  const call=async(action,body,{origin='https://osakevahti-alpha-naatti21.pages.dev',method}={})=>{
    const r=await worker.fetch(new Request('https://w.example/alerts/'+action,{method:method||(body?'POST':'GET'),headers:{Origin:origin},body:body&&JSON.stringify(body)}),env,{});
    return {status:r.status,body:r.status===204?null:await r.json(),headers:r.headers};
  };
  const tick=async()=>{world.now+=5*MIN;await box.alarm()};
  return {world,map,box,call,tick};
}
const nokia=(extra={})=>[{symbol:'NOKIA.HE',name:'Nokia',...extra}];

test('a saved device is checked and gets one message per crossing',async t=>{
  const {world,call,tick}=await setup(t),subscription=await browser();
  assert.equal(fromBase64Url((await call('key')).body.publicKey).length,65);
  const saved=await call('save',{id:ID,subscription,items:nokia({below:9})});
  assert.equal(saved.body.registered,true);assert.equal(world.alarm,NOW+1000);
  await tick();assert.equal(world.sent.length,0);
  assert.equal((await call('status',{id:ID})).body.last['NOKIA.HE'].price,10);
  world.price=8.9;world.push=500;await tick();assert.equal(world.sent.length,1);
  assert.equal((await call('status',{id:ID})).body.log.length,0);
  world.push=201;await tick();await tick();
  assert.equal(world.sent.length,2,'retried once after the failure, then silent');
  assert.equal(world.sent[1].init.headers['Content-Encoding'],'aes128gcm');
  const {log}=(await call('status',{id:ID})).body;
  assert.equal(log.length,1);assert.match(log[0].body,/^Laski alarajaasi 9,00 EUR\. Laskenut tänään 11,0 %.*Kurssi 8,90 EUR klo 12\.15\.$/);
});
test('a dropped subscription is forgotten and the timer stops',async t=>{
  const {world,map,call,tick}=await setup(t);
  await call('save',{id:ID,subscription:await browser(),items:nokia({below:11})});
  world.push=410;await tick();
  assert.deepEqual([...map.keys()],['vapid']);assert.equal(world.alarm,null);
});
test('a save during a check is kept',async t=>{
  const {world,map,call,tick}=await setup(t),subscription=await browser();
  await call('save',{id:ID,subscription,items:nokia({below:11})});
  world.during=()=>call('save',{id:ID,subscription,items:nokia({below:7})});
  await tick();
  assert.equal(map.get('d:'+ID).items[0].below,7);
});
test('silence is told: a long price outage sends one message',async t=>{
  const {world,call,tick}=await setup(t);
  await call('save',{id:ID,subscription:await browser(),items:nokia()});
  world.yahoo=429;for(let i=0;i<12;i++)await tick();
  assert.equal(world.sent.length,1);
  assert.equal((await call('status',{id:ID})).body.log[0].title,'Osakevahti ei saa kursseja');
});
test('other sites, other ids and too many devices are refused',async t=>{
  const {call}=await setup(t),items=nokia();
  assert.equal((await call('save',{id:ID,subscription:await browser(),items},{origin:'https://evil.example'})).status,403);
  assert.equal((await call('save',undefined,{method:'OPTIONS'})).status,204);
  for(let i=0;i<5;i++)assert.equal((await call('save',{id:String(i).repeat(64),subscription:await browser('d'+i),items})).status,200);
  assert.deepEqual((await call('save',{id:ID,subscription:await browser('new'),items})).body,{error:'too-many-devices'});
  assert.equal((await call('save',{id:ID,subscription:await browser('d3'),items})).status,200,'same browser with a new id replaces its old entry');
  assert.equal((await call('status',{id:'3'.repeat(64)})).body.registered,false);
  assert.equal((await call('status',{id:ID2})).body.registered,false);
  assert.equal((await call('test',{id:ID})).body.result,'sent');
  await call('remove',{id:ID});assert.equal((await call('test',{id:ID})).status,404);
});
