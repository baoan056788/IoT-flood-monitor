// Isolated Shared DEMO + loopback gateway and two MQTT observers. No external endpoints.
import {startGateway} from '../cloud/gateway.mjs';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const mqtt=createRequire(new URL('../../web/package.json',import.meta.url))('mqtt');
const g=await startGateway({origin:'https://qa.invalid',operator:'op',viewer:'viewer',nodeRedPort:1});
const url='http://127.0.0.1:'+g.port+'/api/iot/demo';
const query=async (cmd,value) => {
  const r=await fetch(url,{headers:{'X-Iot-User':cmd?'op':'viewer','Content-Type':'application/json'},
    method:cmd?'POST':'GET',body:cmd?JSON.stringify({cmd,value}):undefined});
  assert.equal(r.status,200);
  return r.json();
};
const a=await mqtt.connectAsync(g.tcpUrl), b=await mqtt.connectAsync(g.tcpUrl);
const start=Date.now();
let sent=0, received=0, runs=0, maxDelay=0, last=start;
const states=new Set();
try {
  await b.subscribeAsync('qa/volume');
  b.on('message',(_,v)=>{assert.equal(Number(v),++received);});
  console.log(JSON.stringify({start:new Date(start),scope:'Shared DEMO / Gateway HTTP / Aedes TCP'}));
  await query('START','storm');
  while(Date.now()-start<1200000){
    await sleep(1000);
    const s=await query(), m=s.metricsV2;
    assert.ok(Math.abs(m.waterVolumeLiters-(14.4*Math.min(60,m.waterHeightCm)+818.1*m.basementFloodDepthCm))<1e-6);
    assert.equal(g.snapshot().online,false);
    states.add(m.floodState);
    if(s.stage===4){runs++;await query('START',['storm','drain','hysteresis'][runs%3]);}
    await a.publishAsync('qa/volume',String(++sent));
    maxDelay=Math.max(maxDelay,Date.now()-last);last=Date.now();
    if(sent%60===0)console.log(JSON.stringify({sent,received,runs,elapsed:last-start,rss:process.memoryUsage().rss}));
  }
  await sleep(200);
  assert.equal(sent,received);
  assert.ok(states.has('FLOOR_FLOODED') && runs>0);
  console.log(JSON.stringify({elapsedMs:Date.now()-start,sent,received,runs,maxDelay,states:[...states]}));
} finally { await a.endAsync();await b.endAsync();await g.close(); }
