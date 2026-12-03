import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {DEFAULT_ENDPOINT} from '../src/live.js';

test('QA default is loopback and emulated device rejects public broker before connecting',()=>{
  assert.equal(DEFAULT_ENDPOINT,'ws://127.0.0.1:28871/mqtt');
  const result=spawnSync(process.execPath,['scripts/device-sim.mjs'],{
    cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:5000,
    env:{...process.env,MQTT_URL:'mqtt://broker.hivemq.com:1883'}
  });
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/broker loopback/);
});
