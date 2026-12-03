import test from "node:test";
import assert from "node:assert/strict";
import { Simulation, controller } from "../src/simulation.js";
import { CHECKPOINTS, DemoDirector } from "../src/demo-director.js";
import { DEFAULT_THRESHOLDS, THRESHOLDS_STORAGE_KEY, loadDemoThresholds, saveDemoThresholds } from "../src/hysteresis.js";

function checkScenario(on, off, guided) {
  const pair = { pumpOnThreshold: on, pumpOffThreshold: off };
  const sim = new Simulation(pair);
  const director = new DemoDirector();
  const checkpoints = new Set();
  const transitions = [];
  let pumpWasOn = false;
  director.reset(guided);
  sim.afterTick = state => {
    assert.equal(state.autoStrategy, "HYSTERESIS");
    if (state.pumpState !== pumpWasOn) {
      transitions.push([state.pumpState, state.waterLevel]);
      pumpWasOn = state.pumpState;
    }
    director.observe(state);
    if (director.checkpoint) checkpoints.add(director.checkpoint.id);
  };
  sim.start();
  for (let seconds = 0; seconds < 90 && sim.simulationStatus !== "completed"; seconds++) {
    sim.advance(1);
    if (director.waiting) director.next(sim);
  }
  const label = on + "/" + off + (guided ? " guided" : " full");
  assert.deepEqual([sim.simulationStatus, sim.waterLevel, sim.rainPercent, sim.pumpState],
    ["completed", off, 0, false], label);
  assert.equal(transitions.length, 2, label);
  assert.equal(transitions[0][0], true, label);
  assert.ok(transitions[0][1] >= on, label);
  assert.deepEqual(transitions[1], [false, off], label);
  assert.deepEqual([...checkpoints], CHECKPOINTS.map(([id]) => id), label);
  assert.deepEqual(sim.thresholds, pair, label);
}

for (const [on, off] of [[70, 40], [89, 21], [50, 20], [70, 0]]) {
  test("Hysteresis " + on + "/" + off + ": decisions and Full Auto / Guided completion", () => {
    const pair = { pumpOnThreshold: on, pumpOffThreshold: off };
    const decide = (level, previous) => controller(level, previous, "AUTO", false, "HYSTERESIS", pair);
    assert.equal(decide(on, false), true);
    assert.equal(decide(off, true), false);
    assert.equal(decide((on + off) / 2, true), true);
    assert.equal(decide((on + off) / 2, false), false);
    checkScenario(on, off, false);
    checkScenario(on, off, true);
  });
}

test("all 5,050 threshold pairs finish Full Auto and Guided at the configured off threshold", () => {
  for (let on = 1; on <= 100; on++) for (let off = 0; off < on; off++) {
    checkScenario(on, off, false);
    checkScenario(on, off, true);
  }
});

test("DEMO persists complete pairs, rejects malformed values and retains config through reset", () => {
  const map = new Map();
  const storage = { getItem: key => map.get(key), setItem: (key, value) => map.set(key, value) };
  assert.deepEqual(loadDemoThresholds(storage), DEFAULT_THRESHOLDS);
  const pair = { pumpOnThreshold: 50, pumpOffThreshold: 20 };
  saveDemoThresholds(pair, storage);
  const sim = new Simulation(loadDemoThresholds(storage));
  sim.setLevel(50);
  assert.equal(sim.pumpState, true);
  for (const [on, off] of [[50, 50], [20, 50], [101, 0], [70, -1], ["50", 20]]) {
    const invalid = { pumpOnThreshold: on, pumpOffThreshold: off };
    assert.throws(() => saveDemoThresholds(invalid, storage), /BAD_THRESHOLDS/);
    assert.equal(sim.setThresholds(invalid), false);
    assert.deepEqual(sim.thresholds, pair);
    assert.deepEqual(loadDemoThresholds(storage), pair);
  }
  sim.reset();
  assert.deepEqual(sim.thresholds, pair);
  map.set(THRESHOLDS_STORAGE_KEY, "invalid JSON");
  assert.deepEqual(loadDemoThresholds(storage), DEFAULT_THRESHOLDS);
});
