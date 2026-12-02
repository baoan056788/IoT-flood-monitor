import test from "node:test";
import assert from "node:assert/strict";
import { LiveAdapter, APP } from "../src/live.js";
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
