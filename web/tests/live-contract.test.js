import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { LiveAdapter, TOPICS, APP, TOPIC_PREFIX, DEVICE_ID, CONTROL_RESPONSE_MS, parseTelemetry, parseStatus, parseControlResult } from '../src/live.js';

const AT = '2026-12-02T03:00:00.000Z';
const telemetry = (extra = {}) => JSON.stringify({ seq: 1, water: 72.5, rain: true, pump: true, mode: 'MANUAL', rssi: -55, uptime: 30, receivedAt: AT, ...extra });
const status = (extra = {}) => JSON.stringify({ auth: 'PASS', online: true, lastSeen: AT, since: AT, mode: 'MANUAL', fw: '2.0.0', rejected: 0, at: AT, ...extra });

function harness() {
  let now = 1000;
  const clients = [];
  const live = new LiveAdapter({ now: () => now, connect: (url, options) => {
    const client = new EventEmitter();
    client.subscribe = (topics, subOptions, cb) => { client.suback = cb; client.topics = topics; client.qos = subOptions.qos; };
    client.published = [];
    client.publish = (topic, payload, options) => client.published.push({ topic, payload: JSON.parse(payload), options });
    client.end = () => { client.ended = true; };
    client.options = options;
    clients.push(client);
    return client;
  }});
  const connect = () => {
    live.connect('ws://localhost:1234/mqtt');
    const client = clients.at(-1);
    client.emit('connect');
    client.suback(null, TOPICS.map(topic => ({ topic, qos: 1 })));
    return client;
  };
  const send = (client, topic, payload, packet = {}) => client.emit('message', topic, Buffer.from(payload), packet);
  const ready = (client, t = {}, s = {}) => { send(client, APP.status, status(s)); send(client, APP.telemetry, telemetry(t)); };
  return { live, clients, connect, send, ready, advance: ms => now += ms };
}

test('topic tầng ứng dụng nằm dưới TOPIC_PREFIX/DEVICE_ID', () => {
  assert.equal(APP.telemetry, `${TOPIC_PREFIX}/${DEVICE_ID}/app/telemetry`);
  assert.deepEqual(TOPICS, [APP.telemetry, APP.status, APP.controlResult]);
  assert.ok(!TOPICS.includes(APP.controlRequest));
});

test('contract validates telemetry, status and control result strictly', () => {
  assert.equal(parseTelemetry(telemetry({ water: 0, rain: false, pump: false, mode: 'AUTO' })).water, 0);
  assert.equal(parseTelemetry(telemetry({ water: 100 })).water, 100);
  assert.equal(parseTelemetry(telemetry({ key: 'leak' })).key, undefined);
  for (const bad of [{ water: 100.01 }, { water: -1 }, { water: '72' }, { rain: 1 }, { pump: 'ON' }, { mode: 'auto' }, { seq: -1 }, { rssi: 1.5 }, { uptime: null }, { receivedAt: 'yesterday' }]) {
    assert.equal(parseTelemetry(telemetry(bad)), null, JSON.stringify(bad));
  }
  for (const payload of ['', '72', '[]', 'null', '{bad']) assert.equal(parseTelemetry(payload), null);
  assert.equal(parseStatus(status({ lastSeen: null, mode: null, fw: null, auth: 'NONE', online: false })).auth, 'NONE');
  for (const bad of [{ auth: 'OK' }, { online: 'true' }, { rejected: -1 }, { at: 'x' }, { mode: 'auto' }]) assert.equal(parseStatus(status(bad)), null);
  assert.equal(parseControlResult(JSON.stringify({ reqId: 'r', status: 'APPLIED', cmdId: 'c' })).status, 'APPLIED');
  assert.equal(parseControlResult(JSON.stringify({ reqId: null, status: 'REJECTED', reason: 'BAD_PAYLOAD' })).reqId, null);
  assert.equal(parseControlResult(JSON.stringify({ reqId: 'r', status: 'DONE' })), null);
});

test('broker connect and SUBACK never fabricate device telemetry; all grants required', () => {
  const h = harness();
  h.live.connect('ws://localhost:1234/mqtt');
  const c = h.clients[0];
  c.emit('connect');
  assert.equal(h.live.status, 'Subscribing');
  assert.equal(h.live.snapshot().systemStatus, null);
  c.suback(null, TOPICS.map((topic, i) => ({ topic, qos: i === 1 ? 128 : 1 })));
  assert.equal(h.live.status, 'Subscribe failed');
  h.send(c, APP.telemetry, telemetry());
  assert.equal(h.live.snapshot().waterLevel, null);
});

test('snapshot uses only validated Node-RED data, never controller estimates or fake flow', () => {
  const h = harness(), c = h.connect();
  h.send(c, APP.telemetry, telemetry({ pump: false, mode: 'AUTO' }));
  assert.equal(h.live.snapshot().waterLevel, 72.5);
  assert.equal(h.live.snapshot().pumpState, false); // >=70 nhưng web không tự chạy AUTO
  assert.equal(h.live.snapshot().rainEnabled, null);
  assert.equal(h.live.snapshot().controlMode, 'AUTO');
  assert.equal(h.live.snapshot().systemStatus, null); // chưa có app/status
  h.send(c, APP.status, status());
  assert.equal(h.live.snapshot().systemStatus, 'ONLINE');
  assert.equal(h.live.snapshot().rainEnabled, true);
  h.send(c, APP.status, status({ online: false }));
  assert.equal(h.live.snapshot().systemStatus, 'OFFLINE');
  h.send(c, APP.status, status({ auth: 'FAIL', online: true }));
  assert.equal(h.live.snapshot().systemStatus, 'OFFLINE');
  assert.equal(h.live.snapshot().pumpOutflow, null);
  assert.equal(h.live.telemetry(APP.telemetry).receivedAt, '1970-01-01T00:00:01.000Z');
  assert.equal(c.options.reconnectPeriod, 3000);
  assert.deepEqual(c.topics, TOPICS);
});

test('per-topic stale boundary; malformed/retained/foreign messages cannot renew freshness', () => {
  const h = harness(), c = h.connect();
  h.send(c, APP.telemetry, telemetry());
  h.advance(5000);
  h.send(c, APP.status, status());
  h.send(c, APP.telemetry, '{');
  h.send(c, APP.telemetry, telemetry({ water: 10 }), { retain: true });
  c.emit('message', `${TOPIC_PREFIX}/${DEVICE_ID}/collect`, Buffer.from(telemetry({ water: 90 })), {});
  h.advance(5000);
  assert.equal(h.live.telemetry(APP.telemetry).freshness, 'stale');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.snapshot().systemStatus, 'ONLINE');
  assert.equal(h.live.rejected, 2);
  assert.equal(h.live.history.length, 1);
  h.advance(5000);
  assert.equal(h.live.snapshot().systemStatus, null); // Node-RED im lặng > 10 s
  assert.equal(h.live.controlBlocker(), 'NODE_RED_SILENT');
});

test('offline/reconnect clears stale session values and history, waits for new messages', () => {
  const h = harness(), c = h.connect();
  h.ready(c);
  c.emit('close');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.telemetry(APP.telemetry).freshness, 'unavailable');
  c.emit('reconnect'); c.emit('connect');
  c.suback(null, TOPICS.map(topic => ({ topic, qos: 1 })));
  assert.equal(h.live.status, 'Connected');
  assert.equal(h.live.snapshot().waterLevel, null);
  assert.equal(h.live.history.length, 0);
  h.send(c, APP.telemetry, telemetry({ water: 40 }));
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
  late(null, TOPICS.map(topic => ({ topic, qos: 1 })));
  assert.equal(h.live.status, 'Subscribing');
  h.live.disconnect();
  old.suback(null, TOPICS.map(topic => ({ topic, qos: 1 })));
  assert.equal(h.live.status, 'Disconnected');
});

test('control: chỉ gửi khi Node-RED báo PASS + ONLINE và collect mới ở MANUAL', () => {
  const h = harness(), c = h.connect();
  assert.equal(h.live.controlBlocker(), 'NODE_RED_SILENT');
  h.send(c, APP.status, status({ auth: 'NONE', online: false }));
  assert.equal(h.live.controlBlocker(), 'NOT_AUTHENTICATED');
  h.send(c, APP.status, status({ online: false }));
  assert.equal(h.live.controlBlocker(), 'DEVICE_OFFLINE');
  h.send(c, APP.status, status());
  assert.equal(h.live.controlBlocker(), 'NO_TELEMETRY');
  h.send(c, APP.telemetry, telemetry({ mode: 'AUTO' }));
  assert.equal(h.live.controlBlocker(), 'AUTO_MODE');
  assert.throws(() => h.live.sendControl('PUMP_ON'), /AUTO_MODE/);
  assert.equal(h.live.controlBlocker('FLOOD'), 'BAD_CMD');
  h.send(c, APP.telemetry, telemetry());
  assert.equal(h.live.controlBlocker(), null);
  assert.equal(c.published.length, 0);
});

test('control: request → SENT → APPLIED, chặn lệnh song song, NO_RESPONSE khi Node-RED im lặng', () => {
  const h = harness(), c = h.connect();
  h.ready(c);
  const reqId = h.live.sendControl('PUMP_ON');
  assert.equal(c.published.length, 1);
  assert.deepEqual(c.published[0], { topic: APP.controlRequest, payload: { reqId, cmd: 'PUMP_ON' }, options: { qos: 1, retain: false } });
  assert.equal(h.live.commandStatus(h.live.commands[0]), 'PENDING');
  assert.equal(h.live.controlBlocker(), 'BUSY');
  h.send(c, APP.controlResult, JSON.stringify({ reqId, cmdId: 'c1', status: 'SENT' }));
  assert.equal(h.live.commands[0].status, 'SENT');
  h.send(c, APP.controlResult, JSON.stringify({ reqId: 'other-tab', status: 'APPLIED' }));
  h.send(c, APP.controlResult, JSON.stringify({ reqId, cmdId: 'c1', status: 'APPLIED' }));
  assert.equal(h.live.commandStatus(h.live.commands[0]), 'APPLIED');
  assert.equal(h.live.controlBlocker(), null);

  h.live.sendControl('PUMP_OFF');
  h.advance(CONTROL_RESPONSE_MS - 1);
  h.ready(c);
  assert.equal(h.live.controlBlocker(), 'BUSY');
  h.advance(1);
  assert.equal(h.live.commandStatus(h.live.commands[0]), 'NO_RESPONSE');
  assert.equal(h.live.controlBlocker(), null);
  assert.equal(h.live.events.filter(e => e.topic === 'app/control/request').length, 2);
});

test('buffers are bounded and invalid endpoints do not create clients', () => {
  const h = harness();
  for (const url of ['mqtt://localhost:1883', 'https://localhost', 'garbage', 'ws://user:pass@localhost/mqtt']) assert.throws(() => h.live.connect(url), /WebSocket/);
  assert.equal(h.clients.length, 0);
  const c = h.connect();
  for (let i = 0; i < 650; i++) { h.advance(1); h.send(c, APP.telemetry, telemetry({ seq: i, water: 50 })); }
  assert.equal(h.live.history.length, 600);
  assert.equal(h.live.events.length, 100);
});

test('synchronous transport failure cannot leave a phantom Connecting/ONLINE state', () => {
  const live = new LiveAdapter({ connect: () => { throw new Error('transport unavailable'); } });
  assert.throws(() => live.connect('ws://localhost/mqtt'), /transport unavailable/);
  assert.equal(live.status, 'Connection failed');
  assert.equal(live.snapshot().systemStatus, null);
});

test('strategy request waits for ACK and only displays strategy from fresh telemetry', () => {
  const h=harness(), c=h.connect();
  h.ready(c,{mode:'AUTO',autoStrategy:'HYSTERESIS',water:20,pump:false},{mode:'AUTO'});
  const reqId=h.live.sendControl('SET_STRATEGY','DRAIN');
  assert.deepEqual(c.published.at(-1).payload,{reqId,cmd:'SET_STRATEGY',autoStrategy:'DRAIN'});
  assert.equal(h.live.snapshot().autoStrategy,'HYSTERESIS');
  h.send(c,APP.controlResult,JSON.stringify({reqId,status:'APPLIED',autoStrategy:'HYSTERESIS'}));
  assert.equal(h.live.commands[0].status,'PENDING');
  h.send(c,APP.controlResult,JSON.stringify({reqId,status:'APPLIED',autoStrategy:'DRAIN'}));
  assert.equal(h.live.commands[0].status,'APPLIED');
  assert.equal(h.live.snapshot().autoStrategy,'HYSTERESIS');
  h.send(c,APP.telemetry,telemetry({mode:'AUTO',autoStrategy:'DRAIN',water:20,pump:true}));
  assert.equal(h.live.snapshot().autoStrategy,'DRAIN');
  assert.equal(h.live.snapshot().waterLevel,20);
});

test("threshold update requires matching reqId, cmdId and applied pair; reconnect resyncs", () => {
  const h = harness();
  const client = h.connect();
  const initial = { pumpOnThreshold: 70, pumpOffThreshold: 40 };
  const next = { pumpOnThreshold: 50, pumpOffThreshold: 20 };
  const reading = thresholds => ({ mode: "AUTO", autoStrategy: "HYSTERESIS", thresholds });
  const send = payload => h.send(client, APP.controlResult, JSON.stringify(payload));
  h.ready(client, reading(initial));
  assert.deepEqual(h.live.snapshot().thresholds, initial);
  assert.throws(() => h.live.sendControl("SET_THRESHOLDS", { ...next, pumpOffThreshold: 50 }), /BAD_THRESHOLDS/);
  const reqId = h.live.sendControl("SET_THRESHOLDS", next);
  assert.deepEqual(client.published.at(-1).payload, { reqId, cmd: "SET_THRESHOLDS", thresholds: next });
  send({ reqId, cmdId: "c1", status: "SENT" });
  h.ready(client, reading(next));
  send({ reqId, cmdId: "wrong", status: "APPLIED", thresholds: next });
  send({ reqId, cmdId: "c1", status: "APPLIED", thresholds: initial });
  assert.equal(h.live.thresholdRequest.status, "SENT");
  assert.deepEqual(h.live.snapshot().thresholds, initial);
  send({ reqId, cmdId: "c1", status: "APPLIED", thresholds: next });
  assert.equal(h.live.thresholdRequest.status, "APPLIED");
  assert.deepEqual(h.live.snapshot().thresholds, next);

  const request = h.live.sendControl("SET_THRESHOLDS", initial);
  send({ reqId: request, cmdId: "c2", status: "SENT" });
  send({ reqId: request, cmdId: "c2", status: "TIMEOUT" });
  h.ready(client, reading(initial));
  send({ reqId: request, cmdId: "c2", status: "APPLIED", thresholds: initial });
  assert.equal(h.live.thresholdRequest.status, "TIMEOUT");
  assert.deepEqual(h.live.snapshot().thresholds, next);
  client.emit("offline");
  assert.deepEqual(h.live.snapshot().thresholds, next);

  const recovered = h.connect();
  h.ready(recovered, reading(initial));
  assert.deepEqual(h.live.snapshot().thresholds, initial);
  h.ready(recovered, { ...reading(initial), mode: "MANUAL" });
  assert.equal(h.live.controlBlocker("SET_THRESHOLDS", next), "MANUAL_MODE");
  h.ready(recovered, { ...reading(initial), autoStrategy: "DRAIN" });
  assert.equal(h.live.controlBlocker("SET_THRESHOLDS", next), "NOT_HYSTERESIS");
});
