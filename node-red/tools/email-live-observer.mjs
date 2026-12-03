// Read-only acceptance observer: never publishes sensor readings or controls.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const root=fileURLToPath(new URL('../../',import.meta.url));
const destination=path.resolve(root,process.argv[2]||'');
if(!destination.startsWith(path.join(root,'docs','final-07-08')+path.sep))throw Error('Evidence destination must stay inside project QA docs');
const mqtt=createRequire(new URL('../../web/package.json',import.meta.url))('mqtt');
const evidence={startedAt:new Date().toISOString(),readOnly:true,broker:'mqtt://127.0.0.1:28870',messages:[],samples:[]};
const client=mqtt.connect(evidence.broker,{reconnectPeriod:1000,clientId:'email-real-observer-'+Date.now()});
client.on('connect',()=>client.subscribe('iot-flood-monitor/group03/esp32-01/#'));
client.on('error',()=>{});
client.on('message',(topic,b)=>{try{const p=JSON.parse(b.toString()),value={};for(const k of ['id','fw','result','seq','water','rain','pump','mode','autoStrategy','uptime','receivedAt','online','auth','status','cmd','applied','reason'])if(p[k]!==undefined)value[k]=p[k];evidence.messages.push({at:new Date().toISOString(),topic,value});}catch{}});
const start=Date.now(),duration=Math.min(900,Number(process.argv[3]||60))*1000;
while(Date.now()-start<duration){
 try{const r=await fetch('http://127.0.0.1:1881/qa/email-status',{signal:AbortSignal.timeout(3000)});evidence.samples.push({at:new Date().toISOString(),email:await r.json()});}catch{evidence.samples.push({at:new Date().toISOString(),unavailable:true});}
 fs.writeFileSync(destination,JSON.stringify(evidence,null,2)+'\n');await new Promise(r=>setTimeout(r,2000));
}
client.end(true);evidence.endedAt=new Date().toISOString();evidence.elapsedMs=Date.now()-start;fs.writeFileSync(destination,JSON.stringify(evidence,null,2)+'\n');
const last=evidence.samples.at(-1)?.email;console.log(JSON.stringify({elapsedMs:evidence.elapsedMs,messages:evidence.messages.length,sent:last?.sent,failed:last?.failed,receipts:last?.receipts?.length}));
