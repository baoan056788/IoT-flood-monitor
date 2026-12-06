import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const mqtt = createRequire(new URL('../../web/package.json', import.meta.url))('mqtt');
import { startGateway, canCommand } from './gateway.mjs';
import { APP } from '../../web/src/live.js';

const origin = 'https://iot.example.test';

test('gateway validates role, command mode, non-retained telemetry and real broker result', async () => {
  let clock = Date.now();
  const gateway = await startGateway({ origin, operator: 'op', viewer: 'observer', now: () => clock });
  const client = mqtt.connect(gateway.tcpUrl, { reconnectPeriod: 0 });
  try {
    await new Promise((resolve, reject) => client.once('connect', resolve).once('error', reject));
    const call = (route, role, opts = {}) => fetch('http://127.0.0.1:' + gateway.port + route, {
      ...opts, headers: { ...opts.headers, ...(role ? { 'X-Iot-User': role } : {}) },
    });
    const post = (role, p) => call('/api/iot/command', role, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p),
    });
    const publish = async (topic, value, retain = false) =>
      client.publishAsync(topic, JSON.stringify(value), { qos: 1, retain });
    const at = new Date(clock).toISOString();
    const telemetry = { water: 40, pump: false, rain: false, mode: 'MANUAL',
      autoStrategy: 'HYSTERESIS', seq: 1, receivedAt: at, rssi: -45, uptime: 12 };
    assert.equal((await call('/api/iot/state')).status, 403);
    assert.equal((await post('observer', { reqId: 'qa', cmd: 'PUMP_ON' })).status, 403);
    assert.equal((await post('op', { reqId: 'qa', cmd: 'PUMP_ON' })).status, 409);
    await publish(APP.status, { auth: 'PASS', online: true, lastSeen: at,
      since: at, at, mode: 'MANUAL', fw: 'qa', rejected: 0 });
    await publish(APP.telemetry, telemetry, true);
    assert.equal(gateway.snapshot().online, false);
    await publish(APP.telemetry, telemetry);
    assert.equal(gateway.snapshot().online, true);
    assert.equal(canCommand(gateway.snapshot(), 'SET_THRESHOLDS'), false);
    assert.equal((await post('op', { reqId: 'qa', cmd: 'PUMP_ON', payload: 'extra' })).status, 400);
    assert.equal((await post('op', { reqId: 'qa', cmd: 'PUMP_ON' })).status, 202);
    assert.equal((await (await call('/api/iot/command?id=qa', 'op')).json()).status, 'PENDING');
    await publish(APP.controlResult, { status: 'APPLIED', reqId: 'qa', cmdId: 'fixture' });
    assert.equal((await (await call('/api/iot/command?id=qa', 'op')).json()).status, 'APPLIED');
    clock += 10001;
    assert.equal((await (await call('/api/iot/state', 'op')).json()).telemetry, null);
    assert.equal((await post('op', { reqId: 'once-stale', cmd: 'PUMP_ON' })).status, 409);
  } finally {
    await client.endAsync(true);
    await gateway.close();
  }
});
