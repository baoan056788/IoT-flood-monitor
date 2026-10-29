import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { LiveAdapter, TOPICS, parseTelemetry } from '../src/live.js';

function harness() {
  let now = 1000;
  const clients = [];
  const live = new LiveAdapter({ now: () => now, connect: (url, options) => {
    const client = new EventEmitter();
    client.subscribe = (topics, subOptions, cb) => { client.suback = cb; client.topics = topics; client.qos = subOptions.qos; };
    client.end = () => { client.ended = true; };
    client.options = options;
    clients.push(client);
    return client;
  }});
  const connect = () => {
    live.connect('ws://localhost:1234/mqtt');
    const client = clients.at(-1);
    client.emit('connect');
    client.suback(null, TOPICS.map(topic => ({topic, qos: 0})));
    return client;
  };
  const send = (client, index, payload, packet = {}) => client.emit('message', TOPICS[index], Buffer.from(payload), packet);
  return {live, clients, connect, send, advance: ms => now += ms};
}

test('contract strictly validates all four scalar payloads including zero/false', () => {
  assert.equal(parseTelemetry(TOPICS[0], '0.00'), 0);
  assert.equal(parseTelemetry(TOPICS[0], '100.00'), 100);
  for (const payload of ['', ' ', '-1', '100.01', '0x10', 'NaN', '72%', '1e2', '<b>72</b>']) assert.equal(parseTelemetry(TOPICS[0], payload), null);
  assert.equal(parseTelemetry(TOPICS[1], '0'), false);
  assert.equal(parseTelemetry(TOPICS[2], 'OFF'), false);
  for (const [i, payload] of [[1,'true'],[1,'RAIN'],[2,'on'],[2,'1'],[3,'OFFLINE'],[3,'ONLINE ']]) assert.equal(parseTelemetry(TOPICS[i], payload), null);
});

test('broker connect and SUBACK never fabricate device telemetry; all four grants required', () => {
  const h = harness();
  h.live.connect('ws://localhost:1234/mqtt');
  const c = h.clients[0];
  c.emit('connect');
  assert.equal(h.live.status, 'Subscribing');
  assert.equal(h.live.snapshot().systemStatus, null);
  c.suback(null, TOPICS.map((topic, i) => ({topic, qos: i === 2 ? 128 : 0})));
  assert.equal(h.live.status, 'Subscribe failed');
  h.send(c, 0, '72.00');
  assert.equal(h.live.snapshot().waterLevel, null);
});

test('snapshot uses only validated telemetry, never controller estimates or fake flow', () => {
  const h = harness(), c = h.connect();
  ['72.00','1','OFF','ONLINE'].forEach((p,i) => h.send(c,i,p));
  assert.equal(h.live.snapshot().waterLevel, 72);
  assert.equal(h.live.snapshot().pumpState, false); // Water >=70 must NOT run web AUTO.
  assert.equal(h.live.snapshot().rainEnabled, true);
  assert.equal(h.live.snapshot().systemStatus, 'ONLINE');
  assert.equal(h.live.snapshot().pumpOutflow, null);
  assert.equal(h.live.snapshot().controlMode, null);
  assert.equal(h.live.telemetry(TOPICS[0]).receivedAt, '1970-01-01T00:00:01.000Z');
  assert.equal(c.options.reconnectPeriod, 3000);
  assert.equal(c.qos, 0);
  assert.deepEqual(c.topics, TOPICS);
});

test('per-topic stale boundary, malformed/retained/foreign messages cannot renew freshness', () => {
  const h = harness(), c = h.connect();
  h.send(c,0,'72');
  h.advance(5000);
  h.send(c,1,'0');
  h.send(c,0,'');
  h.send(c,0,'10', {retain:true});
  c.emit('message', 'iot-flood-monitor/group03/esp32-01/sensor/water', Buffer.from('90'), {});
  h.advance(5000);
  assert.equal(h.live.telemetry(TOPICS[0]).freshness, 'stale');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.snapshot().rainEnabled, false);
  assert.equal(h.live.rejected, 2);
  assert.equal(h.live.history.length, 1);
});

test('offline/reconnect clears stale session values and history, waits for new messages', () => {
  const h = harness(), c = h.connect();
  h.send(c,0,'72');
  c.emit('close');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.telemetry(TOPICS[0]).freshness, 'unavailable');
  c.emit('reconnect'); c.emit('connect');
  c.suback(null, TOPICS.map(topic => ({topic,qos:0})));
  assert.equal(h.live.status, 'Connected');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.history.length, 0);
  h.send(c,0,'40');
  assert.equal(h.live.snapshot().waterLevel, 40);
  h.live.disconnect();
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.ok(c.ended);
});

test('late SUBACKs from replaced/closed sessions cannot mark a new session Connected', () => {
  const h = harness();
  h.live.connect('ws://localhost:1234/mqtt');
  const old = h.clients[0]; old.emit('connect');
  const late = old.suback;
  old.emit('close'); old.emit('connect');
  late(null, TOPICS.map(topic => ({topic,qos:0})));
  assert.equal(h.live.status, 'Subscribing');
  h.live.disconnect();
  old.suback(null, TOPICS.map(topic => ({topic,qos:0})));
  assert.equal(h.live.status, 'Disconnected');
});

test('buffers are bounded and invalid endpoints do not create clients', () => {
  const h = harness();
  for (const url of ['mqtt://localhost:1883','https://localhost','garbage','ws://user:pass@localhost/mqtt']) assert.throws(() => h.live.connect(url), /WebSocket/);
  assert.equal(h.clients.length, 0);
  const c = h.connect();
  for(let i=0;i<650;i++) {h.advance(1);h.send(c,0,'50.00');}
  assert.equal(h.live.history.length, 600);
  assert.equal(h.live.events.length, 100);
});

test('synchronous transport failure cannot leave a phantom Connecting/ONLINE state', () => {
  const live = new LiveAdapter({connect:()=>{throw new Error('transport unavailable');}});
  assert.throws(()=>live.connect('ws://localhost/mqtt'),/transport unavailable/);
  assert.equal(live.status,'Connection failed');
  assert.equal(live.snapshot().systemStatus,null);
});
