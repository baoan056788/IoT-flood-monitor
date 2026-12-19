import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDemoNotificationPublisher} from '../../web/src/demo-notifications.js';
import {Simulation,DT} from '../../web/src/simulation.js';

const require=createRequire(import.meta.url);
const {createTelegramService}=require('../services/telegram.cjs');
const {createTelegramApi}=require('../services/telegram-api.cjs');
const {createTelegramSettings}=require('../services/telegram-settings.cjs');

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'iot-demo-telegram-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'settings.json');
  const store=createTelegramSettings({file,enabled:true});
  const messages=[];
  let time=100000;
  const service=createTelegramService({
    store,now:()=>time,token:'123:mock_only',chatId:'1234',
    fetchImpl:async(url,request)=>{
      messages.push(JSON.parse(request.body).text);
      return {ok:true,json:async()=>({ok:true,result:{message_id:messages.length}})};
    },
  });
  return {store,file,messages,service,advance:ms=>{time+=ms;},clock:()=>time};
}

for(const scenario of ['hysteresis','storm','manual']){
  test(`DEMO bridge sends actual simulation transitions in ${scenario}`,async t=>{
    const {store,messages,service,advance,clock}=fixture(t);
    assert.equal(store.save({revision:0,enabled:true,demoEnabled:true}),null);
    const config=store.snapshot();
    const sim=new Simulation();
    const packets=[];
    const publisher=createDemoNotificationPublisher({now:clock,runId:randomUUID,send:sample=>packets.push(sample)});
    publisher.configure({...config,service:{state:'READY'}});
    sim.afterTick=state=>publisher.observe(state);
    if(scenario==='manual'){
      sim.controlMode='MANUAL';
      sim.setHeight(30);
      sim.play();
      publisher.observe(sim);
      sim.setRain(100);
    }else sim.start(scenario);
    publisher.observe(sim);
    for(let i=0;i<1300;i++){
      advance(50);
      if(scenario==='manual'&&i===50){sim.manualCommand=true;sim.setHeight(61);}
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
      :scenario==='manual'?['E01','E02','E03']:['E02','E03'];
    for(const id of expected)assert.ok(messages.some(message=>message.includes(id)),id);
    assert.ok(messages.every(message=>message.startsWith('[DEMO] ')&&message.includes('Mô phỏng')&&!message.includes('LIVE')));
    assert.equal(service.status().sent,0);
    assert.equal(service.status().demo.sent,messages.length);
  });
}

test('DEMO defaults off and local endpoint enforces both toggles, CSRF, author and revision',async t=>{
  const {store,file,service}=fixture(t);
  const original=store.snapshot();
  assert.equal(original.demoEnabled,false);
  let api;
  const server=createServer((req,res)=>api(req,res,()=>res.writeHead(404).end()));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const port=server.address().port;
  api=createTelegramApi({store,telegram:service,port});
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
  assert.equal(store.save({revision:original.revision,demoEnabled:true,enabled:false}),null);
  const saved=store.snapshot();
  assert.equal(createTelegramSettings({file}).snapshot().demoEnabled,true);
  assert.equal(await response({...raw,revision:saved.revision}),'DISABLED_OR_UNAVAILABLE');
  assert.equal(store.save({revision:saved.revision,enabled:true,demoEnabled:true}),null);
  const enabled=store.snapshot();
  assert.equal((await post({...raw,revision:saved.revision})).status,409);
  assert.equal(await response({...raw,revision:enabled.revision}),'NO_EVENT');
  assert.equal(await response({...raw,revision:enabled.revision,seq:1,water:70,pump:true}),'QUEUED');
  await service.settled();
  assert.equal(service.status().demo.sent,1);
});

test('DEMO Telegram budget is shared across runs and does not spend the LIVE budget',async t=>{
  const {store,messages,service,advance}=fixture(t);
  assert.equal(store.save({revision:0,enabled:true,demoEnabled:true}),null);
  const {revision}=store.snapshot();
  for(let i=0;i<11;i++){
    const s={revision,runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'MANUAL'};
    service.observeDemo(s);
    assert.equal(service.observeDemo({...s,seq:1,water:75}).result,i<10?'QUEUED':'RATE_LIMITED');
  }
  await service.settled();
  assert.equal(messages.length,10);
  service.observe({source:'LIVE',deviceId:'esp32-01',session:'live',seq:1,water:75,pump:true,
    mode:'AUTO',receivedAt:new Date(100000).toISOString()});
  await service.settled();
  assert.match(messages.at(-1),/^\[LIVE\]/);
  advance(60001);
  const s={revision,runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'MANUAL'};
  service.observeDemo(s);
  assert.equal(service.observeDemo({...s,seq:1,water:75}).result,'QUEUED');
  await service.settled();
  assert.equal(messages.length,12);
});
test('DEMO preserves concurrent recovery and dry edges and a reset starts at baseline',async t=>{
  const {store,messages,service}=fixture(t);
  assert.equal(store.save({revision:0,enabled:true,demoEnabled:true}),null);
  const {revision}=store.snapshot();
  const sample={revision,runId:randomUUID(),seq:0,water:0,pump:false,rain:false,mode:'MANUAL'};
  assert.equal(service.observeDemo(sample).result,'NO_EVENT');
  assert.equal(service.observeDemo({...sample,seq:1,water:76}).result,'QUEUED');
  const dry={...sample,seq:2};
  assert.equal(service.observeDemo(dry).result,'QUEUED');
  assert.equal(service.observeDemo(dry).result,'DUPLICATE');
  assert.equal(service.observeDemo({...sample,runId:randomUUID()}).result,'NO_EVENT');
  await service.settled();
  assert.equal(messages.length,2);
  assert.match(messages[1],/E05[\s\S]+E04/);
});
