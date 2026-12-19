import assert from 'node:assert/strict';
import test from 'node:test';
import { liveEnvironment, sharedDemo } from './simulation-control.mjs';

const heartbeat = { id: 'controller-test-1', ready: true, switches: true, status: 'AUTOMATIC' };
const request = { reqId: 'operator-test-req1', cmd: 'SET_RAIN', value: true };

test('environment claims once, requires physical confirmation and rejects replay after reconnect', () => {
  let now = 1000;
  const secret = 'a'.repeat(64);
  const queue = liveEnvironment({ secret, now: () => now, online: () => true });
  assert.equal(queue.authentic('Bearer ' + secret), true);
  assert.equal(queue.authentic('Bearer ' + 'b'.repeat(64)), false);
  assert.equal(queue.submit(request)[0], 409);
  queue.poll(heartbeat);
  assert.equal(queue.submit(request)[0], 202);
  assert.equal(queue.poll(heartbeat)[1].command.reqId, request.reqId);
  assert.equal(queue.poll(heartbeat)[1].command, null);
  queue.poll({ ...heartbeat, result: { reqId: request.reqId, status: 'APPLIED', observed: { rain: false } } });
  assert.equal(queue.result(request.reqId)[1].status, 'UNCONFIRMED');
  const second = { ...request, reqId: 'operator-test-req2' };
  now += 1000;
  assert.equal(queue.submit(second)[0], 202);
  now += 4600;
  assert.equal(queue.poll({ ...heartbeat, id: 'controller-test-2' })[1].command, null);
  assert.equal(queue.submit(second)[1].status, 'TIMEOUT');
});

test('environment validates ADC confirmation and switch capability separately', () => {
  let now = 1000;
  const queue = liveEnvironment({ now: () => now, online: () => true });
  queue.poll({ ...heartbeat, switches: false });
  assert.equal(queue.submit(request)[0], 409);
  const water = { ...request, cmd: 'SET_WATER_LEVEL', value: 75 };
  assert.equal(queue.submit(water)[0], 202);
  queue.poll(heartbeat);
  now += 1000;
  queue.poll({ ...heartbeat, result: { reqId: water.reqId, status: 'APPLIED', observed: { adc: 3071 } } });
  assert.deepEqual(queue.result(water.reqId)[1], { status: 'APPLIED', observed: { adc: 3071, water: 307100 / 4095 } });
});

test('an already-claimed mode change can be confirmed during MQTT mode convergence', () => {
  let mqttOnline = true;
  const queue = liveEnvironment({ now: () => 1000, online: () => mqttOnline });
  queue.poll(heartbeat);
  const mode = { ...request, cmd: 'SET_MODE', value: 'MANUAL' };
  assert.equal(queue.submit(mode)[0], 202);
  queue.poll(heartbeat);
  mqttOnline = false;
  assert.equal(queue.result(mode.reqId)[1].status, 'RUNNING');
  queue.poll({ ...heartbeat, result: { reqId: mode.reqId, status: 'APPLIED', observed: { mode: 'MANUAL' } } });
  assert.equal(queue.result(mode.reqId)[1].status, 'APPLIED');
});

test('fresh authenticated mode convergence queues commands until matching MQTT state arrives', () => {
  let now = 1000, coherent = false, fresh = true;
  const queue = liveEnvironment({ now: () => now, online: () => coherent, liveFresh: () => fresh });
  queue.poll(heartbeat);
  assert.equal(queue.state().ready, false);
  assert.equal(queue.submit(request)[0], 202);
  assert.equal(queue.poll(heartbeat)[1].command, null);
  assert.equal(queue.result(request.reqId)[1].status, 'PENDING');
  coherent = true;
  assert.equal(queue.poll({ ...heartbeat, switches: false })[1].command, null);
  assert.equal(queue.poll(heartbeat)[1].command.reqId, request.reqId);
  queue.poll({ ...heartbeat, result: { reqId: request.reqId, status: 'APPLIED', observed: { rain: true } } });

  now += 1000;
  const second = { ...request, reqId: 'operator-test-req2' };
  coherent = false;
  assert.equal(queue.submit(second)[0], 202);
  fresh = false;
  assert.equal(queue.poll(heartbeat)[1].command, null);
  assert.equal(queue.result(second.reqId)[1].status, 'TIMEOUT');
  assert.equal(queue.submit({ ...request, reqId: 'operator-test-req3' })[0], 409);
});

test('shared DEMO applies only allowlisted commands and derives pump state from the existing engine', () => {
  let now = 1000;
  const demo = sharedDemo({ now: () => now, nodeRedPort: 1 });
  try {
    const act = (cmd, value) => { now += 210; return demo.apply({ cmd, value }); };
    assert.deepEqual(demo.view(), { active: false });
    act('JOIN');
    assert.equal(act('SET_PUMP', true)[0], 400);
    assert.equal(act('SET_WATER_LEVEL', 80)[1].pumpState, true);
    assert.equal(act('SET_WATER_LEVEL', 55)[1].pumpState, true);
    assert.equal(act('SET_WATER_LEVEL', 40)[1].pumpState, false);
    assert.equal(act('SET_STRATEGY', 'DRAIN')[1].pumpState, true);
    assert.equal(act('SET_MODE', 'MANUAL')[1].pumpState, false);
    assert.equal(act('SET_PUMP', true)[1].pumpState, true);
    assert.equal(act('SET_RAIN', 75)[1].rainPercent, 75);
    assert.equal(demo.view().waterLevel, 40);
  } finally {
    demo.close();
  }
});

test('v2 only accepts the distance read back by ESP32 for SET_HEIGHT_CM',()=>{
  for (const [observed,expected] of [[{distanceCm:60},'APPLIED'],[{distanceCm:90},'UNCONFIRMED'],[{mode:90},'UNCONFIRMED']]) {
    const q=liveEnvironment({now:()=>1000,online:()=>true});
    q.poll({...heartbeat,switches:false});
    assert.equal(q.submit({...request,cmd:'SET_HEIGHT_CM',value:90})[0],202);
    q.poll({...heartbeat,switches:false});
    q.poll({...heartbeat,result:{reqId:request.reqId,status:'APPLIED',observed}});
    assert.equal(q.result(request.reqId)[1].status,expected);
  }
});
