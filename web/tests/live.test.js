import test from "node:test";
import assert from "node:assert/strict";
import { LiveAdapter, APP } from "../src/live.js";
test("LIVE reports confirmed rain only while device and telemetry are fresh", () => {
  const live = new LiveAdapter();
  live.status = "Connected";
  live.values[APP.telemetry] = { rain: true };
  live.received[APP.telemetry] = Date.now();
  assert.equal(live.snapshot().rainEnabled, null);

  live.values[APP.status] = { auth: "PASS", online: true };
  live.received[APP.status] = Date.now();
  assert.equal(live.snapshot().rainEnabled, true);
  live.values[APP.telemetry].rain = false;
  assert.equal(live.snapshot().rainEnabled, false);

  live.values[APP.status].online = false;
  assert.equal(live.snapshot().rainEnabled, null);
  live.values[APP.status].online = true;
  live.received[APP.telemetry] -= 11000;
  assert.equal(live.snapshot().rainEnabled, null);
});
test("LIVE begins disconnected with no demo data", () => {
  const l = new LiveAdapter();
  assert.equal(l.status, "Disconnected");
  assert.deepEqual(l.values, {});
  assert.equal(l.fresh(APP.telemetry), false);
  assert.equal(l.snapshot().systemStatus, null);
  assert.equal(l.controlBlocker(), "NOT_CONNECTED");
});
test("LIVE rejects TCP URL without network connection", () => {
  let l = new LiveAdapter();
  assert.throws(() => l.connect("mqtt://broker.hivemq.com:1883"), /WebSocket/);
  assert.equal(l.client, undefined);
});
test("LIVE expires telemetry after ten seconds and disconnect clears it", () => {
  let l = new LiveAdapter();
  l.status = "Connected";
  l.values[APP.telemetry] = { water: 72 };
  l.received[APP.telemetry] = Date.now();
  assert.equal(l.fresh(APP.telemetry), true);
  l.received[APP.telemetry] = Date.now() - 11000;
  assert.equal(l.fresh(APP.telemetry), false);
  l.disconnect();
  assert.deepEqual(l.values, {});
});
