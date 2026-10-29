export const DT = 0.05;
import {
  WATER,
  levelToVolume,
  volumeToLevel,
  actualOutflow,
  CAPACITY,
} from "./water-model.js";
export { CAPACITY };
export const BASEMENT = {
  width: 10.1,
  depth: 8.1,
  sensorRange: WATER.top - WATER.bottom,
};
export function controller(level, previous, mode, command) {
  return mode === "MANUAL"
    ? command
    : level >= 70
      ? true
      : level <= 40
        ? false
        : previous;
}
export class Simulation {
  constructor() {
    this.reset();
  }
  reset() {
    Object.assign(this, {
      volume: levelToVolume(10),
      rainEnabled: false,
      rainIntensity: 0.8,
      inflowRate: 0,
      pumpOutflow: 0,
      pumpState: false,
      ledState: false,
      controlMode: "AUTO",
      manualCommand: false,
      simulationTime: 0,
      simulationSpeed: 1,
      simulationStatus: "ready",
      scenario: false,
      stage: 0,
      accumulator: 0,
      history: [],
      events: [],
    });
    this.record("system/status", "READY");
    this.sample();
  }
  get waterLevel() {
    return volumeToLevel(this.volume);
  }
  setLevel(level) {
    this.volume = levelToVolume(Number(level));
    this.control();
  }
  record(topic, payload) {
    this.events.unshift({ time: this.simulationTime, topic, payload });
    this.events.length = Math.min(100, this.events.length);
  }
  sample() {
    this.history.push({ time: this.simulationTime, level: this.waterLevel });
    if (this.history.length > 600) this.history.shift();
  }
  control() {
    const old = this.pumpState;
    this.pumpState = controller(
      this.waterLevel,
      this.pumpState,
      this.controlMode,
      this.manualCommand,
    );
    this.ledState = this.pumpState;
    this.pumpOutflow = actualOutflow(
      this.pumpState,
      this.volume,
      this.inflowRate,
      DT,
    );
    if (old !== this.pumpState)
      this.record("pump/state", this.pumpState ? "ON" : "OFF");
  }
  start() {
    this.reset();
    this.scenario = true;
    this.simulationStatus = "running";
    this.stage = 1;
  }
  play() {
    if (this.simulationStatus !== "completed")
      this.simulationStatus = "running";
  }
  pause() {
    this.simulationStatus = "paused";
  }
  advance(seconds) {
    if (this.simulationStatus !== "running") return;
    this.accumulator += Math.max(0, seconds) * this.simulationSpeed;
    while (
      this.accumulator + 1e-9 >= DT &&
      this.simulationStatus === "running"
    ) {
      this.tick();
      this.accumulator -= DT;
      this.afterTick?.(this);
    }
  }
  tick() {
    this.simulationTime += DT;
    if (this.scenario && this.stage === 1 && this.simulationTime >= 2) {
      this.rainEnabled = true;
      this.stage = 2;
      this.record("sensor/rain", "1");
    }
    this.control();
    if (this.scenario && this.stage === 2 && this.pumpState) {
      this.stage = 3;
      this.rainEnabled = false;
      this.record("scenario", "70% · Bơm bật, mưa dừng");
    }
    this.inflowRate = this.rainEnabled
      ? this.rainIntensity * CAPACITY * 0.03
      : 0;
    this.pumpOutflow = actualOutflow(
      this.pumpState,
      this.volume,
      this.inflowRate,
      DT,
    );
    // Resolve the AUTO stop event at its exact volume; the small sump must not be skipped by one tick.
    if (
      this.controlMode === "AUTO" &&
      this.pumpState &&
      this.volume > levelToVolume(40)
    ) {
      this.pumpOutflow = Math.min(
        this.pumpOutflow,
        Math.max(0, (this.volume - levelToVolume(40)) / DT + this.inflowRate),
      );
    }
    this.volume = Math.min(
      CAPACITY,
      Math.max(0, this.volume + (this.inflowRate - this.pumpOutflow) * DT),
    );
    this.control();
    if (this.scenario && this.stage === 3 && !this.pumpState) {
      this.stage = 4;
      this.simulationStatus = "completed";
      this.sample();this.record("sensor/water",this.waterLevel.toFixed(1)+"%");
      this.record("scenario", "DEMO COMPLETED · ≤40%");
    }
    if (
      !this.history.length ||
      this.simulationTime - this.history.at(-1).time >= 0.5
    ) {
      this.sample();
      this.record("sensor/water", this.waterLevel.toFixed(1) + "%");
    }
  }
}
