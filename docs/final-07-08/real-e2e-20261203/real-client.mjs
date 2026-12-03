// Real Wokwi acceptance client: subscribes to loopback only; never generates telemetry.
import fs from 'node:fs';
import {LiveAdapter,APP} from '../../../web/src/live.js';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../web/package.json',import.meta.url));
const mqtt=require('mqtt');
const [name='sample',duration='6',cmd,strategy]=process.argv.slice(2);
const dir=new URL('./',import.meta.url),live=new LiveAdapter();
const evidence={started:new Date().toISOString(),source:'Wokwi GUI + real firmware; no emulator',browserRendering:false,name,samples:[],messages:[],commands:[]};
const raw=mqtt.connect('mqtt://127.0.0.1:28870',{clientId:'real-e2e-observer-'+Date.now(),reconnectPeriod:1000});
raw.on('connect',()=>raw.subscribe('iot-flood-monitor/group03/esp32-01/#'));
raw.on('error',e=>evidence.messages.push({at:new Date().toISOString(),error:e.message}));
raw.on('message',(topic,b)=>{try{const p=JSON.parse(b.toString()),value={};for(const k of ['id','fw','seq','water','rain','pump','mode','autoStrategy','uptime','receivedAt','online','status','result','auth','cmd','cmdId','reqId','applied','reason'])if(p[k]!==undefined)value[k]=p[k];evidence.messages.push({at:new Date().toISOString(),topic,value});}catch{}});
live.connect('ws://127.0.0.1:28871/mqtt');
const start=Date.now();let sent=false;
while(Date.now()-start<Number(duration)*1000){
 if(cmd&&!sent&&live.snapshot().systemStatus==='ONLINE'&&live.telemetry(APP.telemetry).value){
  try{evidence.requestId=live.sendControl(cmd,strategy);evidence.sentAt=new Date().toISOString();}catch(e){evidence.commandError=e.message;}sent=true;
 }
 const sample={at:new Date().toISOString(),elapsedMs:Date.now()-start,transport:live.status,state:live.snapshot(),telemetry:live.telemetry(APP.telemetry),heap:process.memoryUsage().heapUsed};
 evidence.samples.push(sample);evidence.commands=live.commands;
 fs.writeFileSync(new URL(name+'.json',dir),JSON.stringify(evidence,null,2)+'\n');
 await new Promise(r=>setTimeout(r,1000));
}
evidence.ended=new Date().toISOString();evidence.elapsedMs=Date.now()-start;evidence.commands=live.commands;
live.disconnect();raw.end(true);fs.writeFileSync(new URL(name+'.json',dir),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({name,elapsedMs:evidence.elapsedMs,messageCount:evidence.messages.length,lastState:evidence.samples.at(-1)?.state,commands:evidence.commands,commandError:evidence.commandError}));
