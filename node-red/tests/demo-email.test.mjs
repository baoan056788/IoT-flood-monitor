import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDemoEmailPublisher} from '../../web/src/demo-email.js';
import {Simulation,DT} from '../../web/src/simulation.js';

const require=createRequire(import.meta.url);
const {createEmailService}=require('../services/email.cjs');
const {createSettingsApi}=require('../services/notification-settings-api.cjs');
const {createSettingsStore}=require('../services/notification-settings.cjs');
const email='local@example.test';

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'iot-demo-email-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'settings.json');
  const store=createSettingsStore({file,initialEmail:email,initialEnabled:true});
  const mail=[];
  let time=100000;
  const service=createEmailService({
    settingsStore:store,now:()=>time,env:{SMTP_USER:email,SMTP_APP_PASSWORD:'abcdefghijklmnop'},
    createTransport:()=>({async sendMail(message){mail.push(message);return {accepted:message.envelope.to,rejected:[]};}}),
  });
  return {store,file,mail,service,advance:ms=>{time+=ms;},clock:()=>time};
}

for(const scenario of ['hysteresis','storm','manual']){
  test(`DEMO bridge sends actual simulation transitions in ${scenario}`,async t=>{
    const {store,mail,service,advance,clock}=fixture(t);
    const config=store.save({...store.snapshot(),demoEnabled:true});
    const sim=new Simulation();
    const packets=[];
    const publisher=createDemoEmailPublisher({now:clock,runId:randomUUID,send:sample=>packets.push(sample)});
    publisher.configure({...config,service:{state:'READY'}});
    sim.afterTick=state=>publisher.observe(state);
    if(scenario==='manual'){
      sim.controlMode='MANUAL';
      sim.setLevel(0);
      sim.play();
      publisher.observe(sim);
      sim.setRain(100);
    }else sim.start(scenario);
    publisher.observe(sim);
    for(let i=0;i<1300;i++){
      advance(50);
      if(scenario==='manual'&&i===50)sim.manualCommand=true;
      if(scenario==='manual'&&i===430){sim.manualCommand=false;sim.setRain(0);}
      sim.advance(DT);
      publisher.observe(sim);
      await publisher.settled();
    }
    assert.ok(packets.length<20);
    const results=packets.map(sample=>service.observeDemo(sample));
    assert.equal(results.filter(r=>r.error).length,0);
    assert.equal(service.observeDemo(packets.at(-1)).result,'DUPLICATE');
    await service.settled();
    const expected=scenario==='storm'?['E01','E02','E03','E04','E05']
      :scenario==='manual'?['E01','E02','E03']:['E01','E02','E03','E05'];
    for(const id of expected)assert.ok(mail.some(message=>message.subject.includes(id)),id);
    assert.ok(mail.every(message=>message.subject.startsWith('[DEMO] ')&&message.text.includes('Mô phỏng')&&!message.text.includes('LIVE')));
    assert.equal(service.status().sent,0);
    assert.ok(service.status().receipts.every(receipt=>receipt.source==='DEMO'));
  });
}

test('DEMO setting migrates off and local endpoint enforces both toggles, CSRF, author and revision',async t=>{
  const {store,file,service}=fixture(t);
  const original=store.snapshot();
  const {demoEnabled,...legacy}=original;
  writeFileSync(file,JSON.stringify(legacy));
  assert.equal(createSettingsStore({file}).snapshot().demoEnabled,false);
  let api;
  const server=createServer((req,res)=>api(req,res,()=>res.writeHead(404).end()));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const port=server.address().port;
  api=createSettingsApi({store,email:service,port});
  const base=`http://127.0.0.1:${port}/api/notifications`;
  const local={'Origin':'http://127.0.0.1:5173','X-Iot-Admin':'1'};
  const csrf=(await (await fetch(base+'/settings',{headers:local})).json()).csrfToken;
  const headers={...local,'Content-Type':'application/json','X-CSRF-Token':csrf};
  const raw={runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'AUTO',autoStrategy:'DRAIN'};
  const post=(body,custom=headers)=>fetch(base+'/demo',{method:'POST',headers:custom,body:JSON.stringify(body)});
  const response=async(body)=>(await (await post(body)).json()).result;
  assert.equal((await post(raw,{...headers,Origin:'https://example.test'})).status,403);
  assert.equal((await post(raw,{...headers,'X-CSRF-Token':'bad'})).status,403);
  assert.equal((await post({...raw,source:'LIVE'})).status,400);
  assert.equal(await response({...raw,revision:original.revision}),'DISABLED_OR_UNAVAILABLE');
  const saved=store.save({...original,demoEnabled:true,enabled:false});
  assert.equal(createSettingsStore({file}).snapshot().demoEnabled,true);
  assert.equal(await response({...raw,revision:saved.revision}),'DISABLED_OR_UNAVAILABLE');
  const enabled=store.save({...saved,enabled:true});
  assert.equal((await post({...raw,revision:saved.revision})).status,409);
  assert.equal(await response({...raw,revision:enabled.revision}),'NO_EVENT');
  assert.equal(await response({...raw,revision:enabled.revision,seq:1,water:70,pump:true}),'QUEUED');
  await service.settled();
  assert.equal(service.status().demo.sent,1);
});

test('DEMO mail budget is shared across runs and does not spend the LIVE budget',async t=>{
  const {store,mail,service,advance}=fixture(t);
  const {revision}=store.save({...store.snapshot(),demoEnabled:true});
  for(let i=0;i<11;i++){
    const s={revision,runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'MANUAL'};
    service.observeDemo(s);
    assert.equal(service.observeDemo({...s,seq:1,water:75}).result,i<10?'QUEUED':'RATE_LIMITED');
  }
  await service.settled();
  assert.equal(mail.length,10);
  service.observe({source:'LIVE',deviceId:'esp32-01',session:'live',seq:1,water:75,pump:true,
    mode:'AUTO',receivedAt:new Date(100000).toISOString()});
  await service.settled();
  assert.match(mail.at(-1).subject,/^\[LIVE\]/);
  advance(60001);
  const s={revision,runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'MANUAL'};
  service.observeDemo(s);
  assert.equal(service.observeDemo({...s,seq:1,water:75}).result,'QUEUED');
  await service.settled();
  assert.equal(mail.length,12);
});
