import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {createTelegramService}=createRequire(import.meta.url)('../services/telegram.cjs');
const reading=(seq,water,pump,extra={})=>({source:'LIVE',deviceId:'esp32-01',session:'session-1',seq,water,pump,mode:'AUTO',autoStrategy:'DRAIN',receivedAt:new Date(100000+seq*1000).toISOString(),...extra});
function runtime(extra={}){let clock=100000;const sent=[];const service=createTelegramService({enabled:true,token:'123:unit_test_only',chatId:'123',now:()=>clock,fetchImpl:async(url,opts)=>{sent.push({url,body:JSON.parse(opts.body)});return {ok:true,json:async()=>({ok:true,result:{message_id:sent.length}})};},...extra});return {service,sent,read(seq,water,pump,extra={}){clock=100000+seq*1000;return service.observe(reading(seq,water,pump,extra));}};}
test('Telegram unit: real-event transitions, threshold rearm, no duplicates, all modes',async()=>{
 const r=runtime();assert.deepEqual(r.read(1,0,false),[]);
 r.read(2,5,true);assert.deepEqual(r.read(3,5,true),['Bơm BẬT']);
 assert.deepEqual(r.read(4,70,true),['CẢNH BÁO NGẬP']);
 for(let i=5;i<50;i++)assert.deepEqual(r.read(i,71,true),[]);
 assert.deepEqual(r.read(50,69,true),[]); // threshold noise doesn't re-arm a flood episode
 assert.deepEqual(r.read(51,40,true,{autoStrategy:'HYSTERESIS'}),['Mực nước đã về vùng an toàn']);
 r.read(52,0,false,{mode:'MANUAL'});
 assert.deepEqual(r.read(53,0,false,{mode:'MANUAL'}),['Bơm TẮT','Tầng hầm đã hết nước']);
 // The OFF and dry transitions above intentionally share one Telegram message.
 await r.service.settled();assert.equal(r.sent.length,4);assert.ok(r.sent.every(x=>x.body.text.startsWith('[LIVE]')));
 assert.match(r.sent.at(-1).body.text,/Bơm TẮT\nTầng hầm đã hết nước/);
 assert.equal(r.service.status().sent,4);assert.equal(r.service.status().failed,0);
});
test('Telegram unit: DEMO, wrong device, stale, future and invalid readings cannot send',async()=>{
 const r=runtime();for(const extra of [{source:'DEMO'},{deviceId:'other'},{receivedAt:new Date(0).toISOString()},{receivedAt:new Date(999999).toISOString()},{session:null},{water:NaN},{pump:'true'}])assert.deepEqual(r.read(1,100,true,extra),[]);
 await r.service.settled();assert.equal(r.sent.length,0);
});
test('Telegram unit: repeated/out-of-order sequence ignored; auth session changes preserve stable state',async()=>{
 const r=runtime();r.read(1,0,false);r.read(2,75,true);r.read(3,75,true);
 for(let i=0;i<20;i++)assert.deepEqual(r.read(3,75,true),[]);
 assert.deepEqual(r.read(1,75,true,{session:'new-auth-session'}),[]);
 await r.service.settled();assert.equal(r.sent.length,2);
});
test('Telegram unit: missing credentials blocked, never claimed sent',async()=>{
 const r=runtime({token:''});r.read(1,0,false);r.read(2,75,true);await r.service.settled();assert.equal(r.sent.length,0);assert.equal(r.service.status().lastResult,'NOT_CONFIGURED');assert.equal(r.service.status().sent,0);
});
test('Telegram unit: network/API failures sanitized with no automatic duplicate retry',async()=>{
 for(const fetchImpl of [async()=>{throw Error('https://secret-token')},async()=>({ok:false,json:async()=>({ok:false,description:'secret-token'})})]){
  const r=runtime({fetchImpl});r.read(1,75,true);await r.service.settled();assert.equal(r.service.status().sent,0);assert.equal(r.service.status().failed,1);assert.equal(r.service.status().lastResult,'DELIVERY_FAILED');assert.ok(!JSON.stringify(r.service.status()).includes('secret-token'));
 }
});
