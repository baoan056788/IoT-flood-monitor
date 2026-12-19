import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {createTelegramService}=createRequire(import.meta.url)('../services/telegram.cjs');
const success={ok:true,result:{message_id:1}};
const result=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});
function runtime(extra={}){
 let clock=Date.UTC(2026,11,5,2,0);
 const sent=[],delays=[];
 const service=createTelegramService({enabled:true,token:'123:mock_only',chatId:'-1234',
   now:()=>clock,wait:async ms=>{delays.push(ms);clock+=ms;},
   fetchImpl:async(url,opts)=>{sent.push({url,...JSON.parse(opts.body)});return result(200,success);},...extra});
 return {service,sent,delays,advance:ms=>{clock+=ms;},read(seq,water,pump,overflow={},authorized){
  clock+=1000;
  return service.observe({source:'LIVE',deviceId:'esp32-01',session:'session-1',
   seq,water,pump,rain:true,mode:'AUTO',autoStrategy:'DRAIN',
   receivedAt:new Date(clock).toISOString(),...overflow},authorized);
 }};
}

test('LIVE E01–E05: dwell, debounced edges, rearm and UTF-8 message',async()=>{
 const r=runtime();
 async function read(...args){const events=r.read(...args);await r.service.settled();return events;}
 assert.deepEqual(await read(1,0,false),[]);
 await read(2,5,true);
 assert.deepEqual(await read(3,5,true),['Bơm BẬT']);
 assert.deepEqual(await read(4,70,true),['CẢNH BÁO NGẬP']);
 for(let i=5;i<30;i++)assert.deepEqual(await read(i,71,true),[]);
 assert.deepEqual(await read(30,69,true),[]);
 assert.deepEqual(await read(31,40,true,{autoStrategy:'HYSTERESIS'}),['Mực nước đã về vùng an toàn']);
 await read(32,0,false,{mode:'MANUAL'});
 assert.deepEqual(await read(33,0,false,{mode:'MANUAL'}),['Bơm TẮT','Tầng hầm đã hết nước']);
 assert.deepEqual(await read(34,0,false,{mode:'MANUAL'}),[]);
 assert.deepEqual(await read(35,75,false),['CẢNH BÁO NGẬP']);
 for(const id of ['E01','E02','E03','E04','E05'])assert.ok(r.sent.some(m=>m.text.includes(id)),id);
 assert.match(r.sent[1].text,/\[LIVE\][\s\S]+Mực nước: 70%[\s\S]+Có mưa[\s\S]+05\/12\/2026 09:00:04/);
 assert.match(r.sent[3].text,/E03.+\n.+E04/);
 assert.equal(r.sent.length,5);
 assert.equal(r.sent[0].chat_id,'-1234');
 assert.equal(r.service.status().sent,5);
 assert.equal(r.service.status().detected,6);
});

test('Only fresh authenticated LIVE samples with unique sequence; stable reconnect does not resend',async()=>{
 const r=runtime();
 for(const x of [{source:'DEMO'},{deviceId:'wrong'},{session:null},{receivedAt:new Date(0)},
   {water:NaN},{pump:'ON'}])assert.deepEqual(r.read(1,75,true,x),[]);
 assert.deepEqual(r.read(1,75,true,{},()=>false),[]);
 r.read(1,0,false);r.read(2,75,true);r.read(3,75,true);
 await r.service.settled();
 for(let i=0;i<10;i++)assert.deepEqual(r.read(3,75,true),[]);
 assert.deepEqual(r.read(1,75,true,{session:'new-session'}),[]);
 assert.deepEqual(r.read(0,75,true,{session:'new-session'}),[]);
 await r.service.settled();
 assert.equal(r.sent.length,2);
});

test('Queued LIVE whose login became invalid or sample became stale is discarded',async()=>{
 for(const invalidate of ['auth','age']){
  const r=runtime();
  let valid=true;
  r.read(1,75,true,{},()=>valid);
  if(invalidate==='auth')valid=false;
  else r.advance(11_000);
  await r.service.settled();
  assert.equal(r.sent.length,0);
  assert.equal(r.service.status().lastResult,'STALE_OR_SESSION_CHANGED');
 }
});

test('Missing or invalid credentials and disabled mode never call HTTPS',async()=>{
 for(const [extra,expected] of [[{token:''},'NOT_CONFIGURED'],[{chatId:''},'NOT_CONFIGURED'],
  [{chatId:'@arbitrary_group'},'NOT_CONFIGURED'],[{token:'wrong'},'NOT_CONFIGURED'],[{enabled:false},'DISABLED']]){
   const r=runtime(extra);r.read(1,75,true);
   await r.service.settled();assert.equal(r.sent.length,0);
   assert.equal(r.service.status().deliveryState,expected);
   assert.equal(r.service.test().result,expected);
 }
});

test('HTTP 400/401/403 and ok=false fail once and do not expose remote descriptions',async()=>{
 for(const status of [400,401,403,200]){
  let attempts=0;
  const r=runtime({fetchImpl:async()=>{attempts++;return result(status,{ok:false,description:'leaked mock token'});}});
  r.read(1,75,true);await r.service.settled();
  assert.equal(attempts,1);assert.equal(r.service.status().failed,1);assert.equal(r.service.status().sent,0);
  assert.equal(r.service.status().lastError,status===200?'TELEGRAM_REJECTED':'HTTP_'+status);
  assert.doesNotMatch(JSON.stringify(r.service.status()),/leaked mock token|mock_only/);
 }
});

test('429 respects retry_after and long cooldown suppresses queued API requests',async()=>{
 let calls=0;
 const r=runtime({fetchImpl:async()=>++calls===1?result(429,{ok:false,parameters:{retry_after:2}}):result(200,success)});
 r.read(1,75,true);await r.service.settled();
 assert.deepEqual(r.delays,[2000]);assert.equal(calls,2);assert.equal(r.service.status().sent,1);
 calls=0;
 const limited=runtime({fetchImpl:async()=>{calls++;return result(429,{ok:false,parameters:{retry_after:30}});}});
 limited.read(1,75,true);await limited.service.settled();
 assert.equal(limited.service.test().result,'RATE_LIMITED');
 assert.equal(limited.service.status().lastError,'RATE_LIMITED');assert.equal(calls,1);
});

test('Explicit 5xx rejects retry with backoff, ambiguous 5xx is not retried',async()=>{
 let calls=0;
 const r=runtime({fetchImpl:async()=>++calls<=2?result(500,{ok:false}):result(200,success)});
 r.read(1,75,true);await r.service.settled();
 assert.deepEqual(r.delays,[250,500]);assert.equal(calls,3);assert.equal(r.service.status().sent,1);
 for(const status of [500,200]){
  calls=0;
  const broken=runtime({fetchImpl:async()=>{calls++;return result(status,{});}});
  broken.read(1,75,true);await broken.service.settled();
  assert.equal(calls,1);assert.equal(broken.service.status().unknown,1);
 }
});

test('Timeout is delivery unknown, releases the queue and does not expose an API URL',async()=>{
 let calls=0,signal;
 const r=runtime({timeoutMs:15,fetchImpl:async(url,opts)=>{
  calls++;signal=opts.signal;
  return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error(url)),{once:true}));
 }});
 const keepAlive=setTimeout(()=>{},100);
 try{
  r.read(1,75,true);await r.service.settled();
 }finally{clearTimeout(keepAlive);}
 assert.equal(calls,1);assert.ok(signal.aborted);assert.equal(r.service.status().unknown,1);
 assert.equal(r.service.status().pending,0);assert.equal(r.service.status().sent,0);
 assert.doesNotMatch(JSON.stringify(r.service.status()),/mock_only|api.telegram.org/);
});

test('While Telegram is slow, the queue is bounded and detections remain synchronous',async()=>{
 let release;
 const response=new Promise(resolve=>{release=resolve;});
 const r=runtime({fetchImpl:()=>response});
 for(let i=1;i<=50;i++)r.read(i,i%2?75:40,false);
 assert.equal(r.service.status().pending,32);
 assert.equal(r.service.status().dropped,18);
 release(result(200,success));
 await r.service.settled();
 assert.equal(r.service.status().pending,0);
});

test('v2 alerts distinguish full, flood, danger, stale signal, recovery and residual',async()=>{
  const {createTransitions}=await import('../services/notification-events.cjs');
  const events=createTransitions(0);
  const emit=h=>events.observe({schemaVersion:2,sensorValid:h!==null,waterHeightCm:h,pump:h>12},1);
  emit(42);
  assert.deepEqual(emit(60),['SUMP_FULL']);
  assert.deepEqual(emit(60),[]);
  assert.deepEqual(emit(61),['CẢNH BÁO NGẬP']);
  assert.deepEqual(emit(90),['DANGER']);
  assert.deepEqual(emit(91),[]);
  assert.ok(emit(null).includes('SENSOR_FAULT'));
  assert.deepEqual(emit(null),[]);
  assert.ok(emit(55).includes('FLOOR_CLEAR'));
  assert.ok(emit(12).includes('RESIDUAL'));
});
