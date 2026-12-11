// Explicit test double for UI acceptance, NEVER firmware/ESP32 evidence.
// All traffic stays on this repository's isolated loopback broker.
import {createRequire} from 'node:module';
import http from 'node:http';
const require=createRequire(new URL('../../web/package.json',import.meta.url));
const mqtt=require('mqtt');
const base='iot-flood-monitor/group03/esp32-01';
const state={fixture:true,firmware:'EMULATED-UI-QA',water:20,rain:false,pump:false,mode:'AUTO',autoStrategy:'HYSTERESIS',publishing:true,seq:0,connected:false,authenticated:false};
const events=[];let key=null;
const log=(event,fields={})=>{events.push({at:new Date().toISOString(),event,...fields});if(events.length>200)events.shift();};
const client=mqtt.connect('mqtt://127.0.0.1:28870',{reconnectPeriod:1000,will:{topic:`${base}/keepalive`,payload:JSON.stringify({id:'esp32-01',status:'OFFLINE'}),qos:1,retain:false}});
const send=(suffix,payload)=>client.publish(`${base}/${suffix}`,JSON.stringify(payload),{qos:0,retain:false});
const control=()=>{state.pump=state.mode==='MANUAL'?state.pump:state.autoStrategy==='DRAIN'?state.water>0:state.water>=70?true:state.water<=40?false:state.pump;};
const collect=()=>{if(!key||!state.publishing)return;control();send('collect',{id:'esp32-01',key,seq:++state.seq,water:state.water,rain:state.rain,pump:state.pump,mode:state.mode,autoStrategy:state.autoStrategy,rssi:-50,uptime:Math.floor(process.uptime())});};
client.on('connect',()=>{state.connected=true;key=null;state.authenticated=false;client.subscribe([`${base}/auth/result`,`${base}/control`],{qos:1},()=>send('auth/request',{id:'esp32-01',passwd:'public-local-qa-fixture',fw:state.firmware}));});
client.on('close',()=>{state.connected=false;state.authenticated=false;key=null;});
client.on('error',error=>log('transport-error',{message:error.message}));
client.on('message',(topic,bytes)=>{
  const p=JSON.parse(bytes.toString());
  if(topic.endsWith('/auth/result')){if(p.result==='PASS'){key=p.key;state.authenticated=true;log('auth PASS');send('keepalive',{id:'esp32-01',key,uptime:1});collect();}else{key=null;state.authenticated=false;}}
  if(topic.endsWith('/control')&&p.key===key){
    let reason=null;
    if(p.cmd==='SET_STRATEGY'){if(state.mode!=='AUTO')reason='MANUAL_MODE';else state.autoStrategy=p.autoStrategy;}
    else if(state.mode!=='MANUAL')reason='AUTO_MODE';else state.pump=p.cmd==='PUMP_ON';
    control();send('control/ack',{id:'esp32-01',key,cmdId:p.cmdId,applied:!reason,pump:state.pump,autoStrategy:state.autoStrategy,...(reason?{reason}:{})});
    log('command ACK',{cmd:p.cmd,applied:!reason,autoStrategy:state.autoStrategy});collect();
  }
});
const ticks=setInterval(()=>{if(!key&&client.connected)send('auth/request',{id:'esp32-01',passwd:'public-local-qa-fixture',fw:state.firmware});else if(state.publishing){collect();send('keepalive',{id:'esp32-01',key,uptime:Math.floor(process.uptime())});}},1000);
const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.method==='GET'&&req.url==='/state')return res.end(JSON.stringify({...state,events}));
  if(req.method!=='POST'||req.url!=='/state'){res.statusCode=404;return res.end('{}');}
  try{
    let text='';for await(const chunk of req){text+=chunk;if(text.length>2048)throw Error('too large');}const body=JSON.parse(text);
    if(body.water!==undefined){if(!Number.isFinite(body.water)||body.water<0||body.water>100)throw Error('water range');state.water=body.water;}
    if(typeof body.rain==='boolean')state.rain=body.rain;
    if(body.mode!==undefined){if(!['AUTO','MANUAL'].includes(body.mode))throw Error('mode');state.mode=body.mode;}
    if(typeof body.publishing==='boolean')state.publishing=body.publishing;
    control();log('controlled inputs',{water:state.water,rain:state.rain,mode:state.mode,publishing:state.publishing});collect();res.end(JSON.stringify(state));
  }catch{res.statusCode=400;res.end('{"error":"invalid fixture inputs"}');}
});
server.listen(1882,'127.0.0.1',()=>console.log('EMULATED DEVICE ONLY http://127.0.0.1:1882/state; broker localhost:28870'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{clearInterval(ticks);client.end(true);server.close(()=>process.exit(0));});
