// REAL localhost TCP/WS + Node-RED runtime, EMULATED device (not Wokwi evidence).
import test from 'node:test';
import {measurement} from '../../web/src/water-model.js';
import assert from 'node:assert/strict';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {startBroker} from '../tools/qa-broker.mjs';
import {LiveAdapter,APP} from '../../web/src/live.js';
const require=createRequire(new URL('../../web/package.json',import.meta.url));
const mqtt=require('mqtt');
const base='iot-flood-monitor/group03/esp32-01';
async function until(check,label,timeout=12000){const end=Date.now()+timeout;while(!check()){if(Date.now()>end)throw new Error('Timeout: '+label);await delay(30);}}
async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}

test('isolated real Node-RED pipeline: auth, collect, 3 strategies, rain, ACK, stale, LWT and recovery', {timeout:90000}, async()=>{
  const broker=await startBroker();
  const port=await freePort();
  const runtime=new URL(`../.runtime/e2e-${Date.now()}/`,import.meta.url);
  await mkdir(runtime,{recursive:true});
  await copyFile(new URL('../flows.json',import.meta.url),new URL('flows.json',runtime));
  const mockLog=new URL('telegram-mock.jsonl',runtime);
  const preload=new URL('telegram-mock.cjs',runtime);
  await writeFile(preload,
    "const {appendFileSync}=require('node:fs');global.fetch=async(url,opts)=>{"
    +"if(url!=='https://api.telegram.org/bot123:isolated_mock/sendMessage')throw Error('Unexpected outbound request');"
    +"const {text}=JSON.parse(opts.body);appendFileSync(process.env.TELEGRAM_MOCK_LOG,JSON.stringify(text)+'\\n');"
    +"if(text.includes('Mực nước: 85%'))throw Error('Mock network failure');"
    +"return {ok:true,status:200,json:async()=>({ok:true,result:{message_id:1}})};};");
  const messages=async()=>(await readFile(mockLog,'utf8').catch(error=>{
    if(error.code==='ENOENT')return '';
    throw error;
  })).trim().split('\n').filter(Boolean).map(JSON.parse);
  const logs=[];
  const evidence={device:'EMULATED — not ESP32/Wokwi',startedAt:new Date().toISOString(),broker:broker.tcpUrl,websocket:broker.wsUrl,checks:[]};
  const red=spawn(process.execPath,['--require',fileURLToPath(preload),fileURLToPath(new URL('../node_modules/node-red/red.js',import.meta.url)),
    '-u',fileURLToPath(runtime),'-s',fileURLToPath(new URL('../settings.js',import.meta.url))],{
      windowsHide:true,env:{...process.env,MQTT_HOST:'127.0.0.1',MQTT_PORT:new URL(broker.tcpUrl).port,
        NODE_RED_HOST:'127.0.0.1',NODE_RED_PORT:String(port),NODE_RED_FLOW_FILE:fileURLToPath(new URL('flows.json',runtime)),DEVICE_ID:'esp32-01',DEVICE_PASSWD:'qa-local-only',
        KEEPALIVE_TIMEOUT_MS:'30000',CONTROL_ACK_TIMEOUT_MS:'5000',
        NODE_RED_TELEGRAM_SETTINGS_FILE:fileURLToPath(new URL('telegram-settings.json',runtime)),
        TELEGRAM_ENABLED:'true',TELEGRAM_BOT_TOKEN:'123:isolated_mock',TELEGRAM_CHAT_ID:'1234',TELEGRAM_MOCK_LOG:fileURLToPath(mockLog)}
    });
  red.stdout.on('data',b=>logs.push(b.toString()));red.stderr.on('data',b=>logs.push(b.toString()));
  const web=new LiveAdapter();
  let device,key,seq=0,mode='AUTO',strategy='HYSTERESIS',pump=false;
  const mark=name=>evidence.checks.push({name,at:new Date().toISOString(),snapshot:web.snapshot()});
  const publish=(suffix,payload)=>device.publish(`${base}/${suffix}`,JSON.stringify(payload),{qos:0,retain:false});
  const connectDevice=async(fw='EMULATED-final07-08')=>{
    key=null;
    device=mqtt.connect(broker.tcpUrl,{reconnectPeriod:0,will:{topic:`${base}/keepalive`,payload:JSON.stringify({id:'esp32-01',status:'OFFLINE'}),qos:1,retain:false}});
    await new Promise((resolve,reject)=>{device.once('error',reject);device.on('connect',()=>device.subscribe([`${base}/auth/result`,`${base}/control`],{qos:1},e=>e?reject(e):resolve()));});
    device.on('message',(topic,bytes)=>{
      const p=JSON.parse(bytes.toString());
      if(topic.endsWith('/auth/result')&&p.result==='PASS') key=p.key;
      if(topic.endsWith('/control')&&p.key===key){
        if(p.cmd==='SET_STRATEGY') strategy=p.autoStrategy;
        else pump=p.cmd==='PUMP_ON';
        publish('control/ack',{id:'esp32-01',key,cmdId:p.cmdId,applied:true,pump,autoStrategy:strategy});
      }
    });
    for(let i=0;i<15&&!key;i++){publish('auth/request',{id:'esp32-01',passwd:'qa-local-only',fw});await delay(300);}
    assert.ok(key,'Node-RED authentication');
    publish('keepalive',{id:'esp32-01',key,status:'ONLINE',uptime:1});
  };
  const collect=async(water,rain=false)=>{
    seq++;
    publish('collect',{id:'esp32-01',key,seq,water,rain,pump,mode,autoStrategy:strategy,rssi:-50,uptime:seq});
    await until(()=>web.telemetry(APP.telemetry).value?.seq===seq,'collect '+seq);
    const state=web.snapshot();assert.equal(state.waterLevel,water);assert.equal(state.pumpState,pump);assert.equal(state.rainEnabled,rain);
    assert.equal(state.pumpOutflow,null);return state;
  };
  try{
    await until(()=>logs.join('').includes('Started flows'),'Node-RED startup',20000);
    await delay(1000);
    web.connect(broker.wsUrl);await until(()=>web.status==='Connected','browser adapter SUBACK');
    assert.equal(web.snapshot().waterLevel,null);
    await connectDevice();
    for(const [water,on] of [[20,false],[50,false],[80,true],[50,true],[20,false]]){pump=on;await collect(water);mark('HYSTERESIS '+water+' '+on);}
    await until(()=>web.snapshot().systemStatus==='ONLINE','online status');
    for(const cm of [42,60,61,90,null]){
      const data=cm==null ? {sensorValid:false,sensorRawValue:null,sensorStatus:'STALE',floodState:'SENSOR_FAULT'} :
        {...measurement(cm),sensorValid:true,sensorRawValue:150-cm,sensorDistanceCm:150-cm,sensorStatus:'OK'};
      seq++;
      publish('collect',{id:'esp32-01',key,seq,schemaVersion:2,...data,rain:false,mode,pump:cm!==null,
        pumpSafetyStatus:cm===null?'SENSOR_LOCK':'READY',lowOK:true,highWet:cm>=58,rssi:-52,uptime:seq});
      await until(()=>web.telemetry(APP.telemetry).value?.seq===seq,'v2 '+seq);
      assert.equal(web.snapshot().floodState,data.floodState);
      assert.equal(web.snapshot().waterHeightCm??null,cm);
      if(cm===null)assert.equal(web.snapshot().waterLevel,null);
      mark('V2 '+data.floodState);
    }
    await collect(20);
    const cmd=web.sendControl('SET_STRATEGY','DRAIN');
    await until(()=>web.commands.some(c=>c.cmd==='SET_STRATEGY'&&c.status==='APPLIED'),'strategy ACK');
    assert.equal(strategy,'DRAIN');
    for(const water of [0,1,5,40,70,100,0]){pump=water>0;await collect(water);assert.equal(web.snapshot().autoStrategy,'DRAIN');mark('AUTO_DRAIN '+water);}
    for(const rain of [false,true,false]){await collect(20,rain);mark('rain '+rain);}
    mode='MANUAL';await collect(20);
    web.sendControl('PUMP_ON');await until(()=>web.commands.some(c=>c.cmd==='PUMP_ON'&&c.status==='APPLIED'),'MANUAL ON');
    await collect(0);assert.equal(web.snapshot().pumpState,true);mark('MANUAL ON dry');
    web.sendControl('PUMP_OFF');await until(()=>web.commands.some(c=>c.cmd==='PUMP_OFF'&&c.status==='APPLIED'),'MANUAL OFF');
    await collect(100);assert.equal(web.snapshot().pumpState,false);mark('MANUAL OFF wet');
    assert.equal(web.controlBlocker('SET_STRATEGY','DRAIN'),'MANUAL_MODE');
    await delay(10500);assert.equal(web.snapshot().waterLevel,null);assert.equal(web.telemetry(APP.telemetry).freshness,'stale');mark('producer silence stale');
    device.end(true);await until(()=>web.snapshot().systemStatus==='OFFLINE','LWT OFFLINE');mark('device LWT');
    await connectDevice();pump=false;await collect(40);await until(()=>web.snapshot().systemStatus==='ONLINE','recovered');mark('recovered new packets');
    assert.ok(!Object.hasOwn(web.telemetry(APP.telemetry).value,'key'));
    assert.equal((await messages()).length,0,'marked emulator is excluded from notification route');
    device.end(true);await until(()=>web.snapshot().systemStatus==='OFFLINE','emulator offline');
    // This controlled producer exercises the eligible branch with no external Telegram requests.
    await connectDevice('qa-wire-sample');
    await until(()=>web.snapshot().systemStatus==='ONLINE','test producer online');
    pump=false;await collect(10);pump=true;await collect(75,true);
    await delay(650);await collect(75,true);
    await collect(40);pump=false;await collect(0);
    await delay(650);await collect(0);
    for(let i=0;i<25&&(await messages()).length<4;i++)await delay(40);
    const live=await messages();
    for(const id of ['E01','E02','E03','E04','E05'])assert.ok(live.some(message=>message.includes(id)),id);
    assert.ok(live.every(message=>message.startsWith('[LIVE]')));
    await collect(85);await until(()=>web.telemetry(APP.telemetry).value?.water===85,'collect despite mock Telegram failure');
    const statusUrl='http://127.0.0.1:'+port+'/qa/telegram-status';
    let status;
    for(let i=0;i<25;i++){
      status=await (await fetch(statusUrl)).json();
      if(status.unknown===1)break;
      await delay(40);
    }
    assert.equal(status.unknown,1);
    assert.doesNotMatch(JSON.stringify(status),/isolated_mock|api.telegram.org/);
    mark('signed MQTT fixture: live events and Telegram failure isolation');
    web.disconnect();assert.equal(web.snapshot().waterLevel,null);
    evidence.result='PASS';
  }catch(error){evidence.result='FAIL';evidence.error=error.message;throw error;}
  finally{
    device?.end(true);web.disconnect();
    const stopped=new Promise(r=>red.once('exit',r));red.kill();await stopped;
    await broker.close();
    await writeFile(new URL('node-red.log',runtime),logs.join(''));
    evidence.endedAt=new Date().toISOString();
    const output=new URL('pipeline.json',runtime);
    await mkdir(new URL('./',output),{recursive:true});await writeFile(output,JSON.stringify(evidence,null,2)+'\n');
  }
});
