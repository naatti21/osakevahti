// Exact-listing Alpha live-readiness probe. No credentials or portfolio data.
// This is a release dependency check, NOT a market-data license grant.
import {appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export const ALPHA_ORIGIN='https://osakevahti-alpha-naatti21.pages.dev';
export const WORKER_ORIGIN='https://osakevahti-market-ed59.teemu-natunen84.workers.dev';
const SYMBOL='NOKIA.HE';
const allowedOrigin=(value)=>value==='*'||value===ALPHA_ORIGIN;
export async function checkAlphaInstrumentRoute({fetchImpl=fetch,now=Date.now(),endpoint=WORKER_ORIGIN}={}){
 const result={symbol:SYMBOL,worker:endpoint,status:'NO_GO',route:false,cors:false,
  quote:false,reason:'unavailable'};
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),22000);
 try{
  const url=endpoint+'/instrument?symbol='+encodeURIComponent(SYMBOL);
  const res=await fetchImpl(url,{signal:controller.signal,redirect:'error',
   headers:{'Origin':ALPHA_ORIGIN,'Accept':'application/json'}});
  result.httpStatus=res.status;
  result.cors=allowedOrigin(res.headers.get('access-control-allow-origin'));
  if(!res.ok){result.reason='instrument-endpoint-http-'+res.status;return result}
  if(!result.cors){result.reason='alpha-origin-cors-missing';return result}
  if(!String(res.headers.get('content-type')||'').includes('application/json')){
   result.reason='response-not-json';return result;
  }
  const bytes=await res.text();
  if(bytes.length>1000000){result.reason='instrument-response-too-large';return result}
  const body=JSON.parse(bytes);
  if(body.symbol!==SYMBOL||body.version!==1){result.reason='symbol-or-schema-mismatch';return result}
  result.route=true;
  const q=body.quote;
  if(!['ok','stale'].includes(q?.status)||typeof q?.value?.price!=='number'||
    !Number.isFinite(q.value.price)||q.value.price<=0||
    q.value.currency!=='EUR'||typeof q.value.observedAt!=='number'||
    !Number.isFinite(q.value.observedAt)||q.value.observedAt>now+60000||
    !q.value.source){
   result.reason='quote-missing-invalid-or-unsupported';return result;
  }
  const ageHours=(now-q.value.observedAt)/3600000;
  result.quoteObservedAt=new Date(q.value.observedAt).toISOString();
  result.ageHours=Math.round(ageHours*10)/10;
  if(ageHours<0||ageHours>96){result.reason='quote-too-old-to-verify-route';return result}
  result.quote=true;result.status='PASS';result.reason='exact-listing-route-and-cors-verified';
  return result;
 }catch(error){
  result.reason=error?.name==='AbortError'?'request-timeout':
   String(error?.message||error).slice(0,180);
  return result;
 }finally{clearTimeout(timer)}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const result=await checkAlphaInstrumentRoute();
 console.log('ALPHA_INSTRUMENT_READINESS '+JSON.stringify(result));
 if(process.env.GITHUB_STEP_SUMMARY){
  await appendFile(process.env.GITHUB_STEP_SUMMARY,
   '## Alpha /instrument live gate\n\n'+
   '**'+result.status+'** — '+result.reason+'\n\n'+
   'Tarkka listaus: '+result.symbol+'. CORS: '+result.cors+
   '. Havaintoaika: '+(result.quoteObservedAt||'ei saatavilla')+
   '. Ei API-avainta, ei omistuksia, ei kauppoja.\n\n'+
   'Lähteen käyttöehdot ja Android-hyväksyntä jäävät erillisiksi porteiksi.\n');
 }
 if(result.status!=='PASS')process.exitCode=1;
}
