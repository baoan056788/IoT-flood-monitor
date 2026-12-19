import test from "node:test";
import assert from "node:assert/strict";
import { Simulation, controller } from "../src/simulation.js";
for (const [level, prev, expected] of [
  [69, false, false],
  [70, false, true],
  [55, true, true],
  [40, true, false],
  [41, false, false],
])
  test(`hysteresis ${level}/${prev}`, () =>
    assert.equal(controller(level, prev, "AUTO", false), expected));
test("rain increases water without directly activating pump", () => {
  let s = new Simulation();
  s.rainEnabled = true;
  s.play();
  s.advance(1);
  assert.ok(s.waterLevel > 10);
  assert.equal(s.pumpState, false);
});
test("pump drains and LED follows", () => {
  let s = new Simulation();
  s.setLevel(80);
  s.play();
  s.advance(1);
  assert.ok(s.waterLevel < 80);
  assert.equal(s.ledState, true);
});
test("manual overrides auto", () => {
  let s = new Simulation();
  s.controlMode = "MANUAL";
  s.setLevel(90);
  s.play();
  s.advance(1);
  assert.equal(s.pumpState, false);
  s.manualCommand = true;
  s.advance(1);
  assert.equal(s.pumpState, true);
});
test("dry water persists", () => {
  let s = new Simulation();
  s.play();
  s.advance(10);
  assert.equal(s.waterLevel, 10);
});
test("pause and reset", () => {
  let s = new Simulation();
  s.start();
  s.advance(4);
  s.pause();
  let time = s.simulationTime;
  s.advance(10);
  assert.equal(s.simulationTime, time);
  s.reset();
  assert.equal(s.waterLevel, 10);
  assert.equal(s.simulationTime, 0);
  assert.equal(s.pumpState, false);
});
test("fixed step independent of frame rate and speed", () => {
  let a = new Simulation(),
    b = new Simulation();
  a.start();
  a.simulationSpeed = 1;
  b.start();
  for (let i = 0; i < 600; i++) a.advance(1 / 60);
  b.simulationSpeed = 4;
  for (let i = 0; i < 25; i++) b.advance(0.1);
  assert.ok(Math.abs(a.volume - b.volume) < 1e-8);
});
test("full scenario completes with ON then OFF and replay", () => {
  let s = new Simulation();
  s.start();
  s.advance(100);
  assert.equal(s.simulationStatus, "completed");
  assert.equal(s.waterLevel, 40);
  assert.equal(s.rainPercent, 0);
  assert.equal(s.ledState, false);
  assert.ok(
    s.events.some((e) => e.topic === "pump/state" && e.payload === "ON"),
  );
  s.start();
  assert.equal(s.stage, 1);
});
test("simulation has no MQTT/network dependency", async () => {
  let fs = await import("node:fs/promises");
  let code = await fs.readFile(
    new URL("../src/simulation.js", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(code, /mqtt|fetch\(|WebSocket|\.publish\(/);
});
test("water clamps and manual OFF has zero outflow", () => {
  let s = new Simulation();
  s.setLevel(120);
  assert.equal(s.waterLevel, 100);
  s.setLevel(-1);
  assert.equal(s.waterLevel, 0);
  s.controlMode = "MANUAL";
  s.manualCommand = true;
  s.play();
  s.advance(10);
  assert.equal(s.waterLevel, 0);
  s.manualCommand = false;
  s.advance(0.1);
  assert.equal(s.pumpOutflow, 0);
});
test("completed scenario stops outflow", () => {
  let s = new Simulation();
  s.start();
  s.advance(100);
  assert.equal(s.pumpOutflow, 0);
});
