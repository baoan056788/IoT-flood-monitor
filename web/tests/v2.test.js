import test from "node:test";
import assert from "node:assert/strict";
import {
  WATER,
  levelToHeight,
  levelToVolume,
  volumeToLevel,
  actualOutflow,
  CAPACITY,
  RESIDUAL,
  flowVisible,
  decisionText,
  sensorText,
} from "../src/water-model.js";
import { Simulation, DT, controller } from "../src/simulation.js";
import { DemoDirector, CHECKPOINTS } from "../src/demo-director.js";
test("mapping/gauge uses sensor elevations; 40 below floor, 70 above", () => {
  assert.ok(Math.abs(levelToHeight(40) - (WATER.floor - 0.12)) < 1e-9);
  assert.ok(Math.abs(levelToHeight(70) - (WATER.floor + 0.24)) < 1e-9);
  assert.equal(levelToHeight(0), WATER.bottom);
  assert.ok(Math.abs(levelToHeight(100) - WATER.top) < 1e-9);
});
test("volume inverse and 0-100 clamps across sump and floor", () => {
  for (let p = 0; p <= 100; p++) {
    assert.ok(Math.abs(volumeToLevel(levelToVolume(p)) - p) < 1e-8);
  }
  assert.equal(volumeToLevel(-1), 0);
  assert.equal(volumeToLevel(CAPACITY * 2), 100);
});
test("pump flow capped by available water and intake residual", () => {
  assert.equal(actualOutflow(false, 10, 0, DT), 0);
  assert.equal(actualOutflow(true, 0, 0, DT), 0);
  assert.equal(actualOutflow(true, RESIDUAL, 0, DT), 0);
  let v = RESIDUAL + 0.01;
  assert.ok(actualOutflow(true, v, 0, DT) * DT <= 0.010000001);
});
test("manual dry command stays ON while effective flow is zero", () => {
  let s = new Simulation();
  s.controlMode = "MANUAL";
  s.manualCommand = true;
  s.setLevel(0);
  s.play();
  s.advance(1);
  assert.equal(s.pumpState, true);
  assert.equal(s.ledState, true);
  assert.equal(s.pumpOutflow, 0);
  assert.equal(
    flowVisible({ ...s, source: "DEMO", waterLevel: s.waterLevel }),
    false,
  );
});
test("mass balance and residual at intake preserved", () => {
  let s = new Simulation();
  s.controlMode = "MANUAL";
  s.manualCommand = true;
  s.setLevel(10);
  s.play();
  s.advance(10);
  assert.ok(Math.abs(s.volume - RESIDUAL) < 1e-8);
  assert.equal(s.pumpOutflow, 0);
});
test("inflow greater than pump power raises level without forced drain", () => {
  let s = new Simulation();
  s.controlMode = "MANUAL";
  s.manualCommand = true;
  s.rainEnabled = true;
  s.rainIntensity = 2;
  s.setLevel(80);
  s.play();
  s.advance(1);
  assert.ok(s.waterLevel > 80);
});
test("LIVE never gets simulated hydraulic flow/ADC/decision", () => {
  let s = { source: "LIVE", waterLevel: 80, pumpState: true, pumpOutflow: 3 };
  assert.equal(flowVisible(s), false);
  assert.match(decisionText(s), /không suy đoán/);
  assert.match(sensorText(s), /Raw ADC: không có telemetry/);
});
test("60 and 50 preserve ON; manual decision explains override", () => {
  for (let p of [60, 50])
    assert.equal(controller(p, true, "AUTO", false), true);
  assert.match(
    decisionText({
      source: "DEMO",
      waterLevel: 50,
      pumpState: true,
      controlMode: "AUTO",
    }),
    /KEEP PREVIOUS STATE/,
  );
  assert.match(
    decisionText({
      source: "DEMO",
      waterLevel: 90,
      pumpState: false,
      controlMode: "MANUAL",
    }),
    /MANUAL COMMAND/,
  );
});
test("guided uses same engine and visits every checkpoint once at all speeds", () => {
  for (let speed of [1, 2, 4]) {
    let s = new Simulation(),
      d = new DemoDirector();
    d.reset(true);
    s.afterTick = (x) => d.observe(x);
    s.start();
    s.simulationSpeed = speed;
    let seen = [];
    for (let i = 0; i < 3000; i++) {
      s.advance(0.05);
      if (d.waiting) {
        seen.push(d.checkpoint.id);
        let time = s.simulationTime;
        s.advance(1);
        assert.equal(s.simulationTime, time);
        d.next(s);
      }
      if (s.simulationStatus === "completed") break;
    }
    assert.deepEqual(
      seen,
      CHECKPOINTS.map((c) => c[0]),
    );
    assert.equal(s.pumpState, false);
    assert.ok(s.waterLevel <= 40);
  }
});
test("camera off/manual ownership and resume", () => {
  let d = new DemoDirector(),
    s = new Simulation();
  s.start();
  s.rainEnabled = true;
  d.observe(s);
  d.enabled = false;
  assert.equal(d.takeCamera(s), null);
  d.enabled = true;
  d.userControl();
  assert.equal(d.takeCamera(s), null);
  d.resume();
  assert.equal(d.takeCamera(s), "rain");
});
test("reset clears guided checkpoint state; full demo without explain completes", () => {
  let d = new DemoDirector(),
    s = new Simulation();
  s.afterTick = (x) => d.observe(x);
  s.start();
  s.advance(100);
  assert.equal(s.simulationStatus, "completed");
  d.reset(true);
  assert.equal(d.index, 0);
  assert.equal(d.waiting, false);
  assert.equal(d.queue.length, 0);
});

test("AUTO resolves 40% exactly despite small sump area", () => {
  let s = new Simulation();
  s.start();
  s.advance(100);
  assert.equal(s.waterLevel, 40);
});
test('pause does not consume pending automatic camera, events preserve order',()=>{let d=new DemoDirector(),s=new Simulation();s.start();d.queue=[{camera:'esp'},{camera:'pump'}];s.pause();assert.equal(d.takeCamera(s),null);s.play();assert.equal(d.takeCamera(s),'esp');assert.equal(d.takeCamera(s),null);s.simulationTime+=2;assert.equal(d.takeCamera(s),'pump');});
test('200 reset/replay cycles remain deterministic with bounded history',()=>{const s=new Simulation(),d=new DemoDirector();s.afterTick=x=>d.observe(x);for(let i=0;i<200;i++){d.reset();s.start();s.advance(100);assert.equal(s.waterLevel,40);assert.equal(s.pumpOutflow,0);assert.equal(s.ledState,false);assert.ok(s.events.length<=100);assert.ok(s.history.length<=600);assert.equal(s.history.at(-1).level,40);}});
