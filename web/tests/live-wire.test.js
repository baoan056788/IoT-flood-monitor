import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { createFixture } from '../scripts/mqtt-fixture.mjs';
import { LiveAdapter, TOPICS } from '../src/live.js';

async function until(check) {
  const end=Date.now()+8000;
  while(!check()){if(Date.now()>end)throw new Error('MQTT fixture timeout');await delay(20);}
}
test('real MQTT-over-WebSocket packets: subscribe, stale, reconnect, no publishing',async()=>{
  const fixture=await createFixture();
  let now=10000;
  const live=new LiveAdapter({now:()=>now});
  try{
    live.connect(fixture.url);
    await until(()=>live.status==='Connected');
    assert.equal(live.snapshot().systemStatus,null);
    fixture.inject(TOPICS.map((topic,i)=>({topic,payload:['72.00','1','ON','ONLINE'][i]})));
    await until(()=>live.snapshot().waterLevel===72);
    assert.equal(live.snapshot().pumpState,true);
    now+=10000;
    assert.equal(live.snapshot().waterLevel,null);
    assert.equal(live.snapshot().systemStatus,null);
    fixture.drop();
    await until(()=>live.status!=='Connected');
    await until(()=>live.status==='Connected');
    assert.equal(live.snapshot().waterLevel,null);
    fixture.inject(TOPICS.map((topic,i)=>({topic,payload:['40.00','0','OFF','ONLINE'][i]})));
    await until(()=>live.snapshot().waterLevel===40);
    assert.equal(live.snapshot().pumpState,false);
    assert.ok(!fixture.events.some(e=>e.event==='unexpected-client-publish'));
  }finally{live.disconnect();await fixture.close();}
});
