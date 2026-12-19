import test from "node:test";
import assert from "node:assert/strict";
import { controller, Simulation, DT } from "../src/simulation.js";
import { DemoDirector } from "../src/demo-director.js";
import { EventNotices } from "../src/notifications.js";
import { waterSurfaceHeight, WATER } from "../src/water-model.js";

for (const [id, water, expected] of [
  ["AD01", 0, false], ["AD02", 1, false], ["AD03", 5, false],
  ["AD04", 40, true], ["AD05", 70, true], ["AD06", 100, true],
]) {
  test(id + " AUTO_DRAIN at " + water + "%", () => {
    assert.equal(controller(water, false, "AUTO", false, "DRAIN"), expected);
  });
}

test("AD07–AD11: drain ignores rain and stays active until the residual limit", () => {
  const sim = new Simulation();
  sim.autoStrategy = "DRAIN";
  for (const value of [100, 40, 1, 0]) {
    sim.setLevel(value);
    assert.equal(sim.pumpState, value > 20);
  }
  sim.setRain(75);
  assert.equal(sim.waterLevel, 0);
  assert.equal(sim.pumpState, false);
  sim.setRain(0);
  sim.setLevel(1);
  assert.equal(sim.pumpState, false);
});

test("AD12–AD16: strategy and mode switches preserve the independent manual state", () => {
  const sim = new Simulation();
  sim.setLevel(32);
  assert.equal(sim.pumpState, false);
  sim.autoStrategy = "DRAIN";
  sim.control();
  assert.equal(sim.pumpState, true);
  sim.autoStrategy = "HYSTERESIS";
  sim.control();
  assert.equal(sim.pumpState, false);
  sim.controlMode = "MANUAL";
  sim.manualCommand = true;
  sim.control();
  assert.equal(sim.pumpState, true);
  sim.controlMode = "AUTO";
  sim.control();
  assert.equal(sim.pumpState, false);
});

for (const [index, percent, rate, trend] of [
  [1,0,0,-1.5], [2,25,1,-.5], [3,50,2,.5], [4,75,3,1.5], [5,100,4,2.5],
]) {
  test("RI0" + index + " / WF01–WF04: calibrated simulation rates at " + percent + "%", () => {
    const sim = new Simulation();
    sim.autoStrategy = "DRAIN";
    sim.setLevel(60);
    sim.setRain(percent);
    sim.play();
    sim.advance(1);
    assert.equal(sim.inflowRate, rate);
    assert.equal(sim.pumpOutflow, 1.5);
    assert.ok(Math.abs(sim.waterLevel - (60 + trend/8.64)) < 1e-8);
  });
}

test("RI07, RI09, RI12–RI14: rain updates clamp without resetting water or time", () => {
  const sim = new Simulation();
  sim.start("storm");
  sim.advance(5);
  const level = sim.waterLevel;
  const elapsed = sim.simulationTime;
  for (const [input, expected] of [[150,100],[-50,0],["x",0],[29,29],[73,73],[0,0]]) {
    sim.setRain(input);
    assert.equal(sim.rainPercent, expected);
    assert.equal(sim.waterLevel, level);
    assert.equal(sim.simulationTime, elapsed);
  }
  assert.equal(sim.inflowRate, 0);
  sim.reset("storm");
  assert.equal(sim.waterLevel, 0);
  assert.equal(sim.simulationTime, 0);
  assert.equal(sim.autoStrategy, "DRAIN");
  assert.equal(sim.pumpState, false);
});

test("WF09–WF13, WF19: drain to safe residual, bounded water, no dry discharge", () => {
  const sim = new Simulation();
  sim.autoStrategy = "DRAIN";
  sim.setLevel(99);
  sim.setRain(100);
  sim.play();
  sim.advance(10);
  assert.equal(sim.waterLevel, 100);
  sim.setRain(0);
  sim.advance(510);
  assert.equal(sim.waterLevel, 20);
  assert.equal(sim.pumpState, false);
  assert.equal(sim.pumpOutflow, 0);
  sim.setRain(25);
  for (let i = 0; i < 1000; i++) {
    sim.advance(DT);
    assert.ok(sim.waterLevel >= 20 && sim.waterLevel < 30);
    assert.equal(sim.pumpState, false);
  }
});

test("WF16–WF18: fixed-step clock remains equivalent across frame rates and speeds", () => {
  const cases = [[1,0.01,1500],[2,0.075,100],[4,0.125,30]];
  const runs = cases.map(([speed, frame, frames]) => {
    const s = new Simulation();
    s.start("storm");
    s.simulationSpeed = speed;
    for (let i = 0; i < frames; i++) s.advance(frame);
    s.pause();
    const before = s.waterLevel;
    s.advance(60);
    assert.equal(s.waterLevel, before);
    return s;
  });
  for (const s of runs) assert.ok(Math.abs(s.waterLevel - runs[0].waterLevel) < 1e-8);
});

for (const scenario of ["drain","storm"]) {
  for (const guided of [false,true]) {
    test("AD23/AD24 / WF22/WF23: " + scenario + (guided ? " Guided" : " Full Auto"), () => {
      const sim = new Simulation();
      const director = new DemoDirector();
      sim.afterTick = s => {
        director.observe(s);
        if (director.checkpoint) checkpoints.add(director.checkpoint.id);
      };
      sim.start(scenario);
      director.reset(guided);
      const checkpoints = new Set();
      for (let i=0;i<2400&&sim.simulationStatus!=="completed";i++) {
        sim.advance(DT);
        if (director.checkpoint) checkpoints.add(director.checkpoint.id);
        if (director.waiting) director.next(sim);
      }
      assert.equal(sim.waterLevel,20);
      assert.equal(sim.simulationStatus,"completed");
      assert.equal(sim.pumpState,false);
      assert.ok(checkpoints.has("rain") && checkpoints.has("pump") && checkpoints.has("drain"));
      assert.equal(checkpoints.has("flood"), scenario === "storm");
    });
  }
}

for (const speed of [1, 2, 4]) {
  test(`Full Auto Drain at ${speed}× shows overflow, then stops above intake`, () => {
    const sim = new Simulation();
    const director = new DemoDirector();
    sim.afterTick = state => director.observe(state);
    sim.start("storm");
    sim.simulationSpeed = speed;
    director.queueView("overview");
    assert.deepEqual([sim.waterLevel, sim.rainPercent, sim.pumpState], [0, 0, false]);
    const views = [];
    let firstPump, maxWetTime, lastWetTime, firstDrain;
    let storms = 0;
    for (let i = 0; i < 42000 && sim.simulationStatus !== "completed"; i++) {
      const camera = director.takeCamera(sim, i * DT);
      if (camera) views.push(camera);
      const wasRaining = sim.rainEnabled;
      sim.advance(DT);
      if (!wasRaining && sim.rainEnabled) storms++;
      if (sim.pumpState) firstPump ??= sim.waterLevel;
      if (sim.waterLevel === 100 && sim.rainEnabled) {
        if (maxWetTime !== undefined) assert.equal(sim.overflowRate, 0);
        maxWetTime ??= sim.simulationTime;
        lastWetTime = sim.simulationTime;
        assert.deepEqual([sim.inflowRate, sim.pumpOutflow], [4, 1.5]);
      }
      if (sim.stage === 3) firstDrain ??= [sim.rainPercent, sim.pumpState, sim.waterLevel];
    }
    assert.ok(firstPump >= 30 && firstPump < 31);
    assert.ok(lastWetTime - maxWetTime >= 2.7);
    assert.ok(Math.abs(waterSurfaceHeight(100,61) - WATER.floor - .01) < 1e-9);
    assert.deepEqual(firstDrain.slice(0, 2), [0, true]);
    assert.ok(firstDrain[2] > 95);
    assert.deepEqual([sim.waterLevel, sim.pumpState, sim.pumpOutflow, sim.simulationStatus], [20, false, 0, "completed"]);
    assert.equal(storms, 1);
    for (const name of ["overview", "rain", "sensor", "pump", "basement", "recovery", "drain"]) {
      assert.ok(views.includes(name), `Missing camera: ${name}`);
    }
    const time = sim.simulationTime;
    sim.advance(10);
    assert.equal(sim.simulationTime, time);
    assert.equal(director.takeCamera(sim, 3000), "overview");
  });
}

test("storm Guided pauses at 1 cm of flooding, and reset discards partial peak hold", () => {
  const sim = new Simulation();
  const director = new DemoDirector();
  director.reset(true);
  sim.afterTick = state => director.observe(state);
  sim.start("storm");
  for (let i = 0; i < 1000 && director.checkpoint?.id !== "peak"; i++) {
    if (director.waiting) director.next(sim);
    sim.advance(DT);
  }
  assert.equal(director.checkpoint?.id, "peak");
  assert.equal(sim.waterLevel, 100);
  const time = sim.simulationTime;
  sim.advance(20);
  assert.equal(sim.simulationTime, time);
  director.next(sim);
  sim.advance(.005);
  assert.equal(sim.rainPercent, 100);
  assert.notEqual(sim.peakReachedAt, null);
  sim.reset("storm");
  director.reset();
  assert.deepEqual([sim.waterLevel, sim.rainPercent, sim.pumpState, sim.peakReachedAt], [0, 0, false, null]);
  assert.equal(director.waiting, false);
});

test("Full Auto Hysteresis shows shutdown then overview", () => {
  const sim = new Simulation();
  const director = new DemoDirector();
  sim.afterTick = state => director.observe(state);
  sim.start("hysteresis");
  director.queueView("overview");
  const views = [];
  for (let i = 0; i < 800; i++) {
    sim.advance(DT);
    const view = director.takeCamera(sim, i * DT);
    if (view) views.push(view);
  }
  assert.deepEqual(views, ["overview", "rain", "sensor", "esp", "pump", "drain", "pump", "overview"]);
  assert.deepEqual([sim.waterLevel, sim.pumpState, sim.simulationStatus], [40, false, "completed"]);
});

test("free Manual camera sees rain, water and user pump changes without commanding it", () => {
  const sim = new Simulation();
  const director = new DemoDirector();
  sim.controlMode = "MANUAL";
  sim.setLevel(0);
  director.observe(sim);
  sim.afterTick = state => director.observe(state);
  sim.setRain(100);
  sim.play();
  sim.advance(0.5);
  assert.equal(director.takeCamera(sim, 0), "rain");
  assert.equal(director.takeCamera(sim, 1), null);
  assert.equal(director.takeCamera(sim, 1.3), "sensor");
  assert.equal(sim.pumpState, false);
  director.userControl();
  sim.setHeight(30);
  sim.manualCommand = true;
  sim.advance(DT);
  assert.equal(director.takeCamera(sim, 2.6), null);
  director.resume();
  assert.equal(director.takeCamera(sim, 2.6), "pump");
  sim.setRain(0);
  sim.advance(1);
  assert.equal(director.takeCamera(sim, 4), "drain");
  assert.equal(sim.pumpState, true);
  assert.equal(sim.manualCommand, true);
});

test("AD27: notices emit transitions and suppress repeated or intermittent telemetry", () => {
  const notices = new EventNotices();
  const wet = {waterLevel:0,pumpState:false,controlMode:"AUTO",autoStrategy:"HYSTERESIS",systemStatus:"ONLINE"};
  assert.deepEqual(notices.observe(wet,0),[]);
  assert.deepEqual(notices.observe({...wet,waterLevel:70,pumpState:true},100),["Cảnh báo ngập"]);
  assert.deepEqual(notices.observe({...wet,waterLevel:70,pumpState:true},700),["Bơm tự động bật"]);
  assert.deepEqual(notices.observe({...wet,waterLevel:70,pumpState:true},800),[]);
  assert.deepEqual(notices.observe({...wet,waterLevel:70,pumpState:false},900),[]);
  assert.deepEqual(notices.observe({...wet,waterLevel:70,pumpState:true},1000),[]);
  assert.deepEqual(notices.observe({...wet,systemStatus:"OFFLINE",autoStrategy:"DRAIN"},1100),["Chế độ tự động: DRAIN","Thiết bị mất kết nối"]);
  assert.deepEqual(notices.observe({...wet,systemStatus:"ONLINE",autoStrategy:"DRAIN"},1700),["Tầng hầm đã hết nước","Bơm đã tắt","Thiết bị đã kết nối lại"]);
});
