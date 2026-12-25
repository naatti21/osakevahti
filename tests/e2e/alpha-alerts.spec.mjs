import {test,expect} from '@playwright/test';

// The Worker, the push service and the browser's push support are all simulated here.
const NOW=Date.parse('2026-12-28T10:00:00Z');
const holding=(symbol,name)=>({id:symbol,symbol,providerSymbol:symbol,name,quantity:1234,buyPrice:50,currency:'EUR',account:'S',accountType:'AOT',broker:'S',accountDetailsConfirmed:true,assetType:'stock',trailingPct:12});

async function open(page,{permission='granted',worker='new'}={}){
  const calls=[],server={device:null,log:[]};
  await page.clock.install({time:NOW});
  await page.route(url=>url.hostname!=='127.0.0.1',async route=>{
    const url=new URL(route.request().url()),json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(!url.pathname.startsWith('/alerts/'))return json({},404);
    if(worker==='old')return json({schema_version:'worker-v1.2',assets:{}});
    const action=url.pathname.split('/')[2],body=route.request().postDataJSON();
    calls.push({action,body});
    const status=()=>server.device?{version:1,registered:true,items:server.device.items,last:{'KNEBV.HE':{price:60.5,currency:'EUR'}},log:server.log,checkedAt:NOW-120000,failedChecks:0,nextCheckAt:NOW+180000}:{version:1,registered:false};
    if(action==='key')return json({version:1,publicKey:'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'});
    if(action==='save')server.device=body;
    if(action==='remove')server.device=null;
    if(action==='test')return json({version:1,result:'sent'});
    return json(status());
  });
  await page.addInitScript(({permission,state})=>{
    const k='osakevahti.single.v1';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(state));
    let sub=null;const make=()=>({unsubscribe:async()=>{sub=null;return true},toJSON:()=>({endpoint:'https://fcm.googleapis.com/fcm/send/x',keys:{p256dh:'p',auth:'a'}})});
    const reg={pushManager:{getSubscription:async()=>sub,subscribe:async()=>sub=make()}};
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{ready:Promise.resolve(reg),register:async()=>reg,getRegistration:async()=>reg,addEventListener(){}}});
    window.PushManager=window.PushManager||function(){};
    window.Notification={permission,requestPermission:async()=>permission};
  },{permission,state:{baseCurrency:'EUR',holdings:[holding('KNEBV.HE','KONE'),holding('NOKIA.HE','Nokia')]}});
  await page.goto('/index.html');
  await page.locator('.nav[data-view="riskView"]').click();
  return {calls,server,saves:()=>calls.filter(c=>c.action==='save')};
}

test('alerts are off until asked for and send only tickers, names and limits',async({page})=>{
  const {calls,saves}=await open(page);
  await expect(page.locator('#alertsLimits')).toBeHidden();
  expect(calls).toHaveLength(0);
  await page.locator('#alertsOn').click();
  await expect(page.locator('#alertsStatus')).toContainText('Hälytykset ovat päällä');
  await expect(page.locator('#alertsStatus')).toContainText('Vahdissa 2 osaketta. Tarkistettu 2 min sitten.');
  const {body}=saves()[0];
  expect(Object.keys(body).sort()).toEqual(['id','items','subscription']);
  expect(body.id).toMatch(/^[a-f0-9]{64}$/);
  expect(body.items).toEqual([{symbol:'KNEBV.HE',name:'KONE',above:null,below:null},{symbol:'NOKIA.HE',name:'Nokia',above:null,below:null}]);
  expect(JSON.stringify(body)).not.toContain('1234');
  await page.locator('#alertsTest').click();
  await expect(page.locator('#alertsFeedback')).toContainText('Ilmoitus lähetetty');
});

test('a limit is saved with a comma, refused when it is not a number, and survives a reload',async({page})=>{
  const {saves}=await open(page);
  await page.locator('#alertsOn').click();
  await page.locator('#alertsLimits summary').click();
  const below=page.getByLabel('KONE: alaraja');
  await below.fill('abc');await below.press('Tab');
  await expect(page.locator('#alertsFeedback')).toContainText('Raja on oltava luku');
  await below.fill('55,5');await below.press('Tab');
  await expect(page.locator('#alertsFeedback')).toHaveText('Raja tallennettu.');
  await page.clock.runFor(1000);
  await expect.poll(()=>saves().at(-1).body.items[0].below).toBe(55.5);
  const id=saves()[0].body.id,count=saves().length;
  await page.reload();
  await expect.poll(()=>saves().length).toBeGreaterThan(count);
  expect(saves().at(-1).body.id).toBe(id);
  await page.locator('.nav[data-view="riskView"]').click();
  await page.locator('#alertsLimits summary').click();
  await expect(below).toHaveValue('55,5');
});

test('sent alerts are listed as text and stopping removes the device',async({page})=>{
  const {calls,server}=await open(page);
  server.log=[{at:NOW-60000,title:'KONE <b>',body:'Laski alarajaasi 55,50 EUR.'}];
  await page.locator('#alertsOn').click();
  await page.locator('#alertsHistory summary').click();
  await expect(page.locator('#alertLog')).toContainText('KONE <b>');
  await page.locator('#alertsOff').click();
  await expect(page.locator('#alertsStatus')).toContainText('pois päältä');
  await expect(page.locator('#alertsOn')).toBeVisible();
  expect(calls.at(-1).action).toBe('remove');
  const before=calls.length;await page.reload();await page.clock.runFor(2000);
  expect(calls.length).toBe(before);
});

for(const [name,options,text] of [['a blocked permission',{permission:'denied'},'ilmoituksia ei sallittu'],['an older Worker',{worker:'old'},'ei vielä tue hälytyksiä']])
  test(name+' is explained and leaves alerts off',async({page})=>{
    await open(page,options);
    await page.locator('#alertsOn').click();
    await expect(page.locator('#alertsFeedback')).toContainText(text);
    await expect(page.locator('#alertsOn')).toBeEnabled();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('osakevahti.alpha.alerts.v1')||'{}').id||'')).toBe('');
  });

test('the alert card fits narrow phones',async({page})=>{
  await open(page);await page.locator('#alertsOn').click();await page.locator('#alertsLimits summary').click();
  for(const width of [360,390,1280]){
    await page.setViewportSize({width,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  }
});
