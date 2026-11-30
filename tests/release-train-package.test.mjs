import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {join} from 'node:path';

const alpha='dist-alpha';
test('one Alpha preview contains linked dividend, scenario and new-stock modules',async()=>{
 const html=await readFile(join(alpha,'index.html'),'utf8');
 for(const marker of ['id="stockInspectionPanel"','id="accountComparison"',
  'id="fiDividendIssuerList"','engine/stock-inspection.mjs',
  'engine/account-tax.mjs','engine/fi-dividend-decisions.mjs']){
  assert.ok(html.includes(marker),'Missing integrated release capability: '+marker);
 }
 const offline=await readFile(join(alpha,'sw.js'),'utf8');
 for(const path of ['engine/stock-inspection.mjs','engine/account-tax.mjs','engine/fi-dividend-decisions.mjs']){
  await access(join(alpha,path));
  assert.ok(offline.includes('./'+path),'Missing offline module: '+path);
 }
});
test('research-only financial scraper code never ships in Alpha static package',async()=>{
 for(const forbidden of [
  'engine/official-filings-pilot.mjs',
  'engine/issuer-ir-tables-pilot.mjs',
  'engine/generic-statement-tables.mjs',
  'engine/filings-evidence-gate.mjs',
  'engine/html-statement-unit-evidence.mjs',
  'scripts/run-official-filings-pilot.mjs'
 ]){
  await assert.rejects(access(join(alpha,forbidden)),{code:'ENOENT'},
   'Unsafe research-only source unexpectedly included in Alpha package: '+forbidden);
 }
 const sw=await readFile(join(alpha,'sw.js'),'utf8');
 assert.doesNotMatch(sw,/official-filings-pilot|html-statement-unit-evidence|filings-evidence-gate/);
});
test('release board records unresolved market-data and no-production gates',async()=>{
 const board=await readFile('docs/OSAKEVAHTI-NOW.md','utf8');
 for(const marker of ['PR #105','NO-GO','/instrument','75/80','0/80','#95–96']){
  assert.ok(board.includes(marker),'Untracked release dependency: '+marker);
 }
});
