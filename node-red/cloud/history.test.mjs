import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import history from '../services/history.cjs';
import { startGateway } from './gateway.mjs';

const device = 'esp32-01';
const sample = (seq, water, pump, rain) => ({
  seq, water, pump, rain, mode: 'AUTO', autoStrategy: 'HYSTERESIS', uptime: seq, rssi: -55,
});
const alert = (db, at, seq, label) => db.alert({
  source: 'LIVE', deviceId: device, session: 's', seq, water: 0, receivedAt: new Date(at).toISOString(),
}, [label]);

test('weights irregular timestamps and excludes telemetry gaps and unfinished intervals', () => {
  const db = history.historyStore(':memory:');
  db.collect(device, 1000, 's', sample(1, 80, true, true));
  db.collect(device, 4000, 's', sample(2, 60, false, true));
  db.collect(device, 8000, 's', sample(3, 40, true, false));
  db.collect(device, 23000, 's', sample(4, 20, false, false));
  alert(db, 1000, 1, 'CẢNH BÁO NGẬP');
  alert(db, 8000, 3, 'Mực nước đã về vùng an toàn');
  alert(db, 23000, 4, 'CẢNH BÁO NGẬP');
  alert(db, 24000, 5, 'CẢNH BÁO NGẬP');
  for (const [at, online] of [[1000,true],[5000,false],[9000,false],[26000,true]]) db.connection(device, at, online);
  const result = db.statistics({ device, from: 2000, to: 30000 });
  assert.equal(result.pumpMs, 2000);
  assert.equal(result.rainMs, 6000);
  assert.equal(result.floodMs, 6000);
  assert.equal(result.observedMs, 6000);
  assert.equal(result.meanWater, (80 * 2 + 60 * 4) / 6);
  assert.equal(result.floodCount, 1);
  assert.equal(result.recoveryCount, 1);
  assert.equal(result.meanRecoveryMs, 7000);
  assert.equal(result.offlineCount, 1);
  assert.equal(result.offlineMs, 4000);
  db.close();
});

test('survives reopen, deduplicates by session plus sequence, isolates DEMO and pages', () => {
  const dir = mkdtempSync(join(tmpdir(), 'iot-history-'));
  const file = join(dir, 'history.sqlite');
  const writer = history.historyStore(file);
  writer.collect(device, 1000, 'first', sample(1, 20, false, false));
  writer.collect(device, 1050, 'first', sample(1, 20, false, false));
  writer.collect(device, 2000, 'second', sample(1, 30, false, true));
  writer.alert({ source: 'DEMO', receivedAt: new Date(1700).toISOString() }, ['CẢNH BÁO NGẬP']);
  const recordDemo = (at, seq, water, pump) => writer.demo(device, at, 'demo-run', {
    ...sample(seq, water, pump, false), thresholds: { pumpOnThreshold: 70, pumpOffThreshold: 40 },
  });
  recordDemo(1200, 1, 30, false);
  recordDemo(1400, 2, 80, true);
  recordDemo(1800, 3, 40, false);
  writer.close();
  const reader = history.historyStore(file, { readOnly: true });
  try {
    const range = { device, from: 0, to: 4000, limit: 1 };
    const first = reader.page('telemetry', range);
    assert.equal(first.items[0].water, 30);
    assert.equal(reader.page('telemetry', { ...range, cursor: first.nextCursor.split(':').map(Number) }).items[0].water, 20);
    assert.equal(reader.statistics(range).floodCount, 0);
    assert.equal(reader.statistics(range).samples, 2);
    assert.equal(reader.statistics(range).observedMs, 0);
    const demo = reader.statistics({ ...range, source: 'DEMO' });
    assert.equal(demo.samples, 3);
    assert.equal(demo.floodCount, 1);
    assert.equal(demo.recoveryCount, 1);
    assert.equal(demo.pumpMs, 400);
  } finally { reader.close(); rmSync(dir, { recursive: true }); }
});

test('history accepts both roles, rejects anonymous and invalid filters', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iot-history-api-'));
  const file = join(dir, 'history.sqlite');
  history.historyStore(file).close();
  const gateway = await startGateway({
    origin: 'https://example.test', operator: 'operator', viewer: 'viewer', historyFile: file,
  });
  try {
    const url = 'http://127.0.0.1:' + gateway.port + '/api/iot/history/statistics';
    assert.equal((await fetch(url)).status, 403);
    for (const actor of ['operator','viewer']) {
      const response = await fetch(url, { headers: { 'X-Iot-User': actor } });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).samples, 0);
    }
    assert.equal((await fetch(url + '?source=DEMO', { headers: { 'X-Iot-User': 'viewer' } })).status, 200);
    assert.equal((await fetch(url + '?source=BAD', { headers: { 'X-Iot-User': 'viewer' } })).status, 400);
  } finally { await gateway.close(); rmSync(dir, { recursive: true }); }
});

test('v2 keeps v1 intact, counts actual floor transitions and excludes fault intervals',async()=>{
  const {measurement}=await import('../../web/src/water-model.js');
  const db=history.historyStore(':memory:');
  try {
    db.collect(device,500,'old',sample(0,98,false,false));
    for (const [i,h] of [42,60,61,90,60,24,null,12].entries()){
      const metrics=h===null?{schemaVersion:2,sensorValid:false,sensorStatus:'STALE'}:{...measurement(h),sensorValid:true};
      db.collect(device,1000+i*1000,'new',{...sample(i,undefined,i<4,false),...metrics});
    }
    const q={device,from:0,to:9500,limit:20};
    const rows=db.page('telemetry',q).items;
    assert.equal(rows.length,9);
    assert.equal(rows.at(-1).schemaVersion,1);
    assert.equal(rows.at(-1).water,98);
    assert.equal(rows.at(-1).waterHeightCm,undefined);
    assert.equal(rows[1].water,null);
    const stats=db.statistics(q);
    assert.equal(stats.validMs,6000);
    assert.equal(stats.floodMs,2000);
    assert.equal(stats.maxHeightCm,90);
    assert.equal(stats.floodCount,1);
    assert.equal(stats.recoveryCount,1);
    assert.equal(stats.legacySamples,1);
    assert.equal(stats.pumpMs,4000);
  } finally {db.close();}
});

test('v2 contact and danger survive an invalid sample without dropping SQLite rows',async()=>{
  const {measurement}=await import('../../web/src/water-model.js');
  const db=history.historyStore(':memory:');
  try {
    for(const [i,cm] of [60,61,90,null,null,90,60].entries()){
      const m=cm===null ? {schemaVersion:2,sensorValid:false,sensorStatus:'NO_SIGNAL'} :
        {...measurement(cm),sensorValid:true,sensorStatus:'OK'};
      db.collect(device,1000+i*1000,'session',{...sample(i,undefined,false,false),...m,
        floorWet:i>=1&&i<=5,dangerLatched:i>=2&&i<=5});
    }
    const q={device,from:0,to:8000,limit:20};
    const rows=db.page('telemetry',q).items;
    assert.equal(rows.length,7);
    assert.equal(rows[2].water,null);
    assert.equal(rows[2].dangerLatched,true);
    assert.equal(rows[2].floorWet,true);
    const events=db.page('events',q).items;
    for(const name of ['DANGER_LATCH','DANGER','CONTACT_WET','FLOOR_ON','FLOOR_OFF'])
      assert.equal(events.filter(e=>e.code===name).length,1,name);
    assert.equal(db.statistics(q).floodMs,3000);
  } finally { db.close(); }
});
