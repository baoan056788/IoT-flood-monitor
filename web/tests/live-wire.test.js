import test from 'node:test';
import assert from 'node:assert/strict';
import mqtt from 'mqtt';
import { setTimeout as delay } from 'node:timers/promises';
import { createFixture } from '../scripts/mqtt-fixture.mjs';
import { LiveAdapter, APP } from '../src/live.js';

async function until(check) {
  const end = Date.now() + 8000;
  while (!check()) { if (Date.now() > end) throw new Error('MQTT fixture timeout'); await delay(20); }
}
const AT = new Date().toISOString();
const telemetry = (water, pump, mode = 'MANUAL') => JSON.stringify({ seq: 1, water, rain: water > 50, pump, mode, rssi: -60, uptime: 5, receivedAt: AT });
const status = (online) => JSON.stringify({ auth: 'PASS', online, lastSeen: AT, since: AT, mode: 'MANUAL', fw: 'fixture', rejected: 0, at: AT });

test('real MQTT-over-WebSocket packets: app topics, stale, reconnect, control round trip via fake Node-RED', async () => {
  const fixture = await createFixture();
  let now = 10000;
  const live = new LiveAdapter({ now: () => now });
  // Giả lập Node-RED: trả SENT rồi APPLIED cho mỗi yêu cầu điều khiển.
  const nodeRed = mqtt.connect(fixture.url, { protocolVersion: 4, reconnectPeriod: 0 });
  try {
    await new Promise((resolve, reject) => { nodeRed.once('connect', resolve); nodeRed.once('error', reject); });
    await new Promise(resolve => nodeRed.subscribe(APP.controlRequest, { qos: 1 }, resolve));
    nodeRed.on('message', (topic, data) => {
      const { reqId, cmd } = JSON.parse(data.toString());
      nodeRed.publish(APP.controlResult, JSON.stringify({ reqId, cmdId: 'c-1', status: 'SENT' }));
      nodeRed.publish(APP.telemetry, telemetry(72, cmd === 'PUMP_ON'));
      nodeRed.publish(APP.controlResult, JSON.stringify({ reqId, cmdId: 'c-1', status: 'APPLIED' }));
    });

    live.connect(fixture.url);
    await until(() => live.status === 'Connected');
    assert.equal(live.snapshot().systemStatus, null);
    fixture.inject([{ topic: APP.status, payload: status(true) }, { topic: APP.telemetry, payload: telemetry(72, false) }]);
    await until(() => live.snapshot().waterLevel === 72);
    assert.equal(live.snapshot().systemStatus, 'ONLINE');
    assert.equal(live.snapshot().pumpState, false);

    const reqId = live.sendControl('PUMP_ON');
    await until(() => live.commands[0]?.status === 'APPLIED');
    assert.equal(live.commands[0].reqId, reqId);
    await until(() => live.snapshot().pumpState === true);
    assert.ok(fixture.events.some(e => e.event === 'client-publish' && e.topic === APP.controlRequest));

    now += 10000;
    assert.equal(live.snapshot().waterLevel, null);
    assert.equal(live.snapshot().systemStatus, null);
    fixture.drop();
    await until(() => live.status !== 'Connected');
    await until(() => live.status === 'Connected');
    assert.equal(live.snapshot().waterLevel, null);
    fixture.inject([{ topic: APP.status, payload: status(false) }, { topic: APP.telemetry, payload: telemetry(40, false, 'AUTO') }]);
    await until(() => live.snapshot().waterLevel === 40);
    assert.equal(live.snapshot().systemStatus, 'OFFLINE');
    assert.equal(live.controlBlocker(), 'DEVICE_OFFLINE');
    // Web chỉ publish vào app/control/request, không bao giờ vào topic thiết bị.
    const webPublishes = fixture.events.filter(e => e.event === 'client-publish' && e.topic.startsWith(APP.controlRequest.replace('/app/control/request', '')));
    assert.ok(webPublishes.every(e => e.topic.includes('/app/')));
  } finally {
    live.disconnect();
    nodeRed.end(true);
    await fixture.close();
  }
});
