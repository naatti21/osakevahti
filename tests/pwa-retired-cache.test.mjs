import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
// Regression transferred from Issue #77 draft PR #95: the worker may
// receive a late request after activate has deleted its old cache.
// Runtime fetch must never re-create that obsolete namespace.
const source=await readFile(new URL('../sw.js',import.meta.url),'utf8');
for(const offline of [false,true]){
 test('retired worker does not recreate a deleted shell cache ('+(offline?'offline':'online')+')',async()=>{
  const handlers={},opened=[],writes=[];let result,finished;
  const ctx={
   self:{location:{origin:'https://example.test',href:'https://example.test/sw.js'},
     addEventListener:(name,fn)=>handlers[name]=fn},
   caches:{open:async name=>{opened.push(name);return {match:async()=>undefined,
       put:async()=>writes.push(true)}},match:async()=>undefined},
   fetch:async()=>{if(offline)throw Error('offline');return new Response('online')},
   URL,Response
  };
  vm.runInNewContext(source,ctx);
  handlers.fetch({request:{method:'GET',url:'https://example.test/index.html',mode:'navigate'},
   respondWith:p=>{result=p},waitUntil:p=>{finished=p}});
  const res=await result;await finished;
  assert.equal(res.status,offline?0:200);
  assert.deepEqual(opened,[]);
  assert.deepEqual(writes,[]);
 });
}
