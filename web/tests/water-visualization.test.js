import test from "node:test";
import assert from "node:assert/strict";
import { WATER, DEMO_FLOOD, waterSurfaceHeight, waterWaveAmplitude, levelToHeight } from "../src/water-model.js";
import { DT, Simulation } from "../src/simulation.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test("DEMO surface rises continuously from dry sump to bounded garage flood", () => {
  const milestones = [[0, -.56], [10, .04], [25, .5166666667], [40, .9933333333], [50, 1.3111111111], [70, 1.9466666667], [85, 2.4233333333], [100, 2.9]];
  for (const [level, y] of milestones) near(waterSurfaceHeight(level, "DEMO"), y);
  assert.equal(waterSurfaceHeight(10, "DEMO"), WATER.floor);
  for (let i = 1; i <= 1000; i++) {
    const h = waterSurfaceHeight(i / 10, "DEMO");
    assert.ok(h > waterSurfaceHeight((i - 1) / 10, "DEMO"));
    assert.ok(h + waterWaveAmplitude(h) < 3.1225); // Lowest measured ceiling fixture.
    if (h > WATER.floor) assert.ok(h - waterWaveAmplitude(h) >= WATER.floor - 1e-10);
  }
  assert.equal(DEMO_FLOOD.width / 2, 5.05);
  assert.equal(DEMO_FLOOD.length / 2, 4.05);
  for (const [level] of milestones) assert.equal(waterSurfaceHeight(level, "LIVE"), levelToHeight(level));
});

test("partial and saturated ticks account for excess and retain DRAIN control", () => {
  const sim = new Simulation();
  sim.autoStrategy = "DRAIN";
  sim.setLevel(99.9);
  assert.equal(sim.history.at(-1).level, sim.waterLevel);
  sim.setRain(100);
  sim.tick();
  near(sim.waterLevel, 100);
  near(sim.overflowTotal, .1);
  near(sim.overflowRate, 2);
  sim.tick();
  assert.equal(sim.pumpState, true);
  near(sim.inflowRate, 8);
  near(sim.pumpOutflow, 4);
  near(sim.overflowRate, 4);
  near(sim.overflowTotal, .3);
  sim.setRain(0);
  sim.tick();
  near(sim.overflowRate, 0);
  near(sim.waterLevel, 100 - 4 * DT);
  sim.play();
  sim.advance(26);
  assert.equal(sim.waterLevel, 0);
  assert.equal(sim.pumpState, false);
  near(sim.overflowTotal, .3);
  sim.reset();
  near(sim.overflowTotal, 0);
});
