// Drives an EXPLICIT local test double through real Node-RED + MQTT + LiveAdapter.
// Does not launch Wokwi or constitute hardware E2E evidence.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {LiveAdapter,APP} from '../src/live.js';
import {flowVisible} from '../src/water-model.js';
const live=new LiveAdapter();
const evidence={device:'EMULATED-UI-QA, NOT ESP32/Wokwi',at:new Date().toISOString(),checks:[],soak:[]};
const output=new URL('../../docs/final-07-08/evidence/live-acceptance.json',import.meta.url);
const until=async(check,label,ms=10000)=>{const end=Date.now()+ms;while(!check()){if(Date.now()>end)throw Error('Timeout '+label);await delay(25);}};
const inputs=async values=>{
  const r=await fetch('http://127.0.0.1:1882/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
  assert.ok(r.ok);return r.json();
};
const mark=name=>evidence.checks.push({name,at:new Date().toISOString(),state:live.snapshot(),received:live.telemetry(APP.telemetry)});
const read=async(water,extra={})=>{const before=live.telemetry(APP.telemetry).value?.seq;
  await inputs({water,...extra});
  await until(()=>live.snapshot().waterLevel===water&&live.telemetry(APP.telemetry).value?.seq!==before,'new reading '+water);
  return live.snapshot();};
const command=async(cmd,strategy)=>{const id=live.sendControl(cmd,strategy);await until(()=>live.commands.some(c=>c.reqId===id&&c.status==='APPLIED'),'ACK '+cmd);};
try{
  const device=await (await fetch('http://127.0.0.1:1882/state')).json();
  assert.equal(device.fixture,true);assert.equal(device.firmware,'EMULATED-UI-QA');
  live.connect('ws://127.0.0.1:28871/mqtt');
  await until(()=>live.status==='Connected'&&live.snapshot().systemStatus==='ONLINE'&&live.snapshot().waterLevel!==null,'Node-RED+device');
  await read(0,{mode:'AUTO',publishing:true,rain:false});
  await command('SET_STRATEGY','HYSTERESIS');
  for(const [water,on]of [[20,false],[50,false],[80,true],[50,true],[20,false]]){
    assert.equal((await read(water)).pumpState,on);mark('HYSTERESIS '+water+' '+on);
  }
  await command('SET_STRATEGY','DRAIN');
  for(const water of [0,1,5,40,70,100,0]){
    const s=await read(water);assert.equal(s.pumpState,water>0);assert.equal(s.autoStrategy,'DRAIN');
    assert.equal(flowVisible(s),water>0);assert.equal(s.pumpOutflow,null);mark('DRAIN '+water);
  }
  for(const rain of [false,true,false]){assert.equal((await read(50,{rain})).rainEnabled,rain);mark('rain '+rain);}
  await read(50,{mode:'MANUAL'});await command('PUMP_ON');
  assert.equal((await read(0)).pumpState,true);assert.equal(flowVisible(live.snapshot()),false);mark('MANUAL dry ON');
  await command('PUMP_OFF');assert.equal((await read(100)).pumpState,false);mark('MANUAL wet OFF');
  await read(50,{mode:'AUTO'});await command('SET_STRATEGY','DRAIN');await read(50);
  const start=performance.now(),duration=65000;
  while(performance.now()-start<duration){
    const s=live.snapshot();assert.equal(s.waterLevel,50);assert.equal(s.pumpState,true);assert.equal(s.systemStatus,'ONLINE');
    assert.ok(live.history.length<=600&&live.events.length<=100&&live.commands.length<=20);
    evidence.soak.push({elapsedMs:performance.now()-start,seq:live.telemetry(APP.telemetry).value?.seq,water:s.waterLevel,heap:process.memoryUsage().heapUsed,history:live.history.length,events:live.events.length});
    await delay(1000);
  }
  evidence.soakElapsedMs=performance.now()-start;mark('constant sensor, pump ON, no artificial drain');
  await inputs({publishing:false});await delay(10500);
  assert.equal(live.snapshot().waterLevel,null);assert.equal(flowVisible(live.snapshot()),false);mark('stale while broker Connected');
  await read(20,{publishing:true});mark('recovered new collect');
  live.disconnect();assert.equal(live.snapshot().waterLevel,null);mark('disconnected');
  live.connect('ws://127.0.0.1:28871/mqtt');await until(()=>live.snapshot().waterLevel===20,'reconnect new packets');mark('reconnect');
  evidence.result='PASS';
}catch(e){evidence.result='FAIL';evidence.error=e.message;process.exitCode=1;}
finally{live.disconnect();await mkdir(new URL('./',output),{recursive:true});await writeFile(output,JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({result:evidence.result,error:evidence.error,checks:evidence.checks.length,soakSamples:evidence.soak.length,soakElapsedMs:evidence.soakElapsedMs}));}
