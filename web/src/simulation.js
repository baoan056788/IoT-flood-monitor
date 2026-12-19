import { CAPACITY, RESIDUAL, measurement, volumeLiters, heightCm, levelToVolume, volumeToLevel, actualOutflow, clampLevel } from "./water-model.js";

import { DEFAULT_THRESHOLDS, validThresholds } from "./hysteresis.js";

export { CAPACITY } from "./water-model.js";
export const DT = 0.05;
// 80 m² of paved catchment, C=.9, 0..200 mm/h. Flows in L/s.
export const FLOW = Object.freeze({ maxRainInflow: 200 * 80 * .9 / 3600, pumpCapacity: 1.5 });
export const SCENARIOS = Object.freeze({
  hysteresis: { start: 10, strategy: "HYSTERESIS", rain: 30 },
  drain: { start: 0, strategy: "DRAIN", rain: 75, stopRainAt: 35, finish: 20 },
  storm: { start: 0, strategy: "DRAIN", rain: 100, stopRainAt: 100, holdAtPeak: 330, finish: 20 },
});
const precision = 1e10;
const roundLevel = level => Math.round(clampLevel(level) * precision) / precision;

export function controller(level, previous, mode, command, strategy = "HYSTERESIS", thresholds = DEFAULT_THRESHOLDS) {
  if (level <= 20) return false;
  if (mode === "MANUAL") return command;
  if (strategy === "DRAIN") return level >= 30 || previous;
  if (level >= thresholds.pumpOnThreshold) return true;
  if (level <= thresholds.pumpOffThreshold) return false;
  return previous; // Trong dải Hysteresis, giữ kết quả của bước trước.
}

export class Simulation {
  constructor(thresholds = DEFAULT_THRESHOLDS) {
    if (!validThresholds(thresholds)) throw new RangeError("BAD_THRESHOLDS");
    this.thresholds = { ...thresholds };
    this.reset();
  }
  reset(scenarioName = "hysteresis") {
    const scenario = SCENARIOS[scenarioName] ?? SCENARIOS.hysteresis;
    Object.assign(this, {
      scenarioName: Object.hasOwn(SCENARIOS, scenarioName) ? scenarioName : "hysteresis",
      liters: levelToVolume(scenario.strategy === "HYSTERESIS" ? Math.min(scenario.start, this.thresholds.pumpOffThreshold) : scenario.start),
      rainEnabled: false,
      rainIntensity: scenario.rain / 100,
      inflowRate: 0,
      pumpOutflow: 0,
      overflowRate: 0,
      overflowTotal: 0,
      levelTrend: 0,
      pumpState: false,
      ledState: false,
      controlMode: "AUTO",
      autoStrategy: scenario.strategy,
      manualCommand: false,
      simulationTime: 0,
      simulationSpeed: 1,
      simulationStatus: "ready",
      scenario: false,
      stage: 0,
      peakReachedAt: null,
      accumulator: 0,
      history: [],
      events: [],
    });
    this.record("system/status", "READY");
    this.sample();
  }
  setThresholds(pair) {
    if (!validThresholds(pair)) return false;
    const { pumpOnThreshold, pumpOffThreshold } = pair;
    this.thresholds = { pumpOnThreshold, pumpOffThreshold };
    this.control();
    this.updateFlows();
    return true;
  }
  get level() { return roundLevel(volumeToLevel(this.liters)); }
  set level(value) { this.liters = levelToVolume(value); }
  get waterHeightCm() { return heightCm(this.liters); }
  get metrics() {
    const h = this.waterHeightCm;
    return { ...measurement(h), sensorValid: true, sensorStatus:"MODEL",
      sensorDistanceCm:null, sensorRawValue:null,
      pumpSafetyStatus: h <= 12+1e-8 ? "LOW_STOP" : this.pumpState && this.inflowRate > FLOW.pumpCapacity ? "INFLOW_EXCEEDS_PUMP" : "READY" };
  }
  get waterLevel() {
    return this.level;
  }
  get volume() {
    return this.liters;
  }
  get rainPercent() {
    return this.rainEnabled ? roundLevel(this.rainIntensity * 100) : 0;
  }
  setRain(percent) {
    this.rainIntensity = clampLevel(Number(percent)) / 100;
    this.rainEnabled = this.rainIntensity > 0;
    this.updateFlows();
  }
  setLevel(level) {
    this.setHeight(clampLevel(Number(level))*.6);
  }
  setHeight(cm) {
    if (!Number.isFinite(cm) || cm<0 || cm>346) throw new RangeError("BAD_HEIGHT");
    this.liters = volumeLiters(cm);
    this.levelTrend = 0;
    this.control();
    this.updateFlows();
    if (this.history.at(-1)?.time === this.simulationTime) {
      this.history.at(-1).level = this.level;
    } else {
      this.sample();
    }
  }
  record(topic, payload) {
    this.events.unshift({ time: this.simulationTime, topic, payload });
    // Keep relay transitions visible even in long scenarios.
    if (this.events.length>100) {
      const i=this.events.findLastIndex(e=>e.topic==="sensor/water");
      this.events.splice(i<0 ? 100 : i,1);
    }
  }
  sample() {
    this.history.push({ time: this.simulationTime, level: this.waterLevel });
    if (this.history.length > 600) this.history.shift();
  }
  control() {
    const previous = this.pumpState;
    this.pumpState = controller(this.level, previous, this.controlMode, this.manualCommand, this.autoStrategy, this.thresholds);
    if (this.controlMode !== "MANUAL" || this.level <= 20) this.manualCommand = false;
    this.ledState = this.pumpState;
    if (previous !== this.pumpState)
      this.record("pump/state", this.pumpState ? "ON" : "OFF");
  }
  updateFlows() {
    this.inflowRate = FLOW.maxRainInflow * this.rainPercent / 100; // Nước vào tỉ lệ với cường độ mưa đang có.
    const floor = this.controlMode === "AUTO" && this.autoStrategy === "HYSTERESIS"
      ? levelToVolume(this.thresholds.pumpOffThreshold) : RESIDUAL;
    this.pumpOutflow = actualOutflow(this.pumpState, this.liters, this.inflowRate, DT, FLOW.pumpCapacity, floor);
    this.overflowRate = this.excessWater() / DT;
  }
  excessWater() {
    const remainingCapacity = CAPACITY - this.liters;
    return Math.max(0, (this.inflowRate - this.pumpOutflow) * DT - remainingCapacity);
  }
  start(scenarioName = "hysteresis") {
    this.reset(scenarioName);
    this.scenario = true;
    this.simulationSpeed = scenarioName === "storm" ? 60 : 20;
    this.simulationStatus = "running";
    this.stage = 1;
  }
  play() {
    if (this.simulationStatus !== "completed") this.simulationStatus = "running";
  }
  pause() {
    this.simulationStatus = "paused";
  }
  advance(seconds) {
    if (this.simulationStatus !== "running" || !Number.isFinite(seconds)) return;
    this.accumulator += Math.max(0, seconds) * this.simulationSpeed;
    while (this.accumulator + 1e-9 >= DT && this.simulationStatus === "running") {
      this.tick();
      this.accumulator -= DT;
      this.afterTick?.(this);
    }
  }
  tick() {
    this.simulationTime += DT;
    const scenario = SCENARIOS[this.scenarioName];
    if (this.scenario && this.stage === 1 && this.simulationTime >= 2) {
      this.setRain(scenario.rain);
      this.stage = 2;
      this.record("sensor/rain", String(this.rainPercent));
    }
    if (this.scenario && this.stage === 2 && this.level >= (scenario.stopRainAt ?? this.thresholds.pumpOnThreshold)) {
      this.peakReachedAt ??= this.simulationTime;
      if (this.simulationTime - this.peakReachedAt + 1e-9 >= (scenario.holdAtPeak ?? 0)) {
        this.stage = 3;
        this.setRain(0);
        this.record("scenario", "Tạnh mưa · tiếp tục thoát nước");
      }
    }

    this.control();
    this.updateFlows();
    const previous = this.waterHeightCm;
    const excess = this.excessWater();
    this.overflowTotal += excess;
    // Cân bằng cho mỗi bước: nước cũ cộng nước vào, trừ nước bơm và phần tràn.
    this.liters += (this.inflowRate - this.pumpOutflow) * DT - excess;
    this.levelTrend = (this.waterHeightCm - previous) / DT;
    this.control();
    if (!this.pumpState) this.pumpOutflow = 0;

    const finish = scenario.finish ?? this.thresholds.pumpOffThreshold;
    if (this.scenario && this.stage === 3 && !this.rainEnabled && this.level <= finish && !this.pumpState) {
      this.stage = 4;
      this.simulationStatus = "completed";
      this.sample();
      this.record("sensor/water", this.waterLevel.toFixed(1) + "%");
      this.record("scenario", "Hoàn tất · " + this.waterLevel.toFixed(0) + "%");
    }
    if (!this.history.length || this.simulationTime - this.history.at(-1).time >= 0.5) {
      this.sample();
      this.record("sensor/water", this.waterLevel.toFixed(1) + "%");
    }
  }
}
