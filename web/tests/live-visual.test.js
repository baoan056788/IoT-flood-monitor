import test from 'node:test';
import assert from 'node:assert/strict';
import {LiveAdapter,APP} from '../src/live.js';
import {flowVisible,sceneInstrumentState} from '../src/water-model.js';

test('LIVE pipe illustration follows fresh pump/water without claiming flow or integrating sensor level',()=>{
  let now=1000;
  const live=new LiveAdapter({now:()=>now});
  live.status='Connected';
  live.values[APP.telemetry]={water:50,pump:true,rain:false,mode:'AUTO',autoStrategy:'DRAIN'};
  live.received[APP.telemetry]=now;
  const state=live.snapshot();
  assert.equal(state.pumpOutflow,null);
  assert.equal(flowVisible(state),true);
  now+=5000;
  assert.equal(live.snapshot().waterLevel,50); // Running pump must NOT drain a LIVE sample.
  live.values[APP.telemetry].pump=false;
  assert.equal(flowVisible(live.snapshot()),false);
  live.values[APP.telemetry].pump=true;
  live.values[APP.telemetry].water=0;
  assert.equal(flowVisible(live.snapshot()),false);
  now+=5000;
  assert.equal(live.snapshot().waterLevel,null);
  assert.equal(flowVisible(live.snapshot()),false);
  live.disconnect();
  assert.equal(flowVisible(live.snapshot()),false);
});

test('presented LIVE state clears fresh values immediately when ESP32 goes offline', () => {
  const live = new LiveAdapter({now: () => 1000});
  live.status = 'Connected';
  live.values[APP.telemetry] = {water: 50, pump: true, rain: true, mode: 'AUTO', autoStrategy: 'DRAIN'};
  live.values[APP.status] = {auth: 'PASS', online: true};
  live.received[APP.telemetry] = live.received[APP.status] = 1000;
  assert.equal(sceneInstrumentState(live.snapshot()).waterLevel, 50);
  live.values[APP.status].online = false;
  assert.equal(live.fresh(APP.telemetry), true);
  const state = sceneInstrumentState(live.snapshot());
  assert.equal(state.systemStatus, 'OFFLINE');
  assert.equal(state.waterLevel, null);
  assert.equal(state.pumpState, null);
  assert.equal(state.rainEnabled, null);
  assert.equal(flowVisible(state), false);
});
