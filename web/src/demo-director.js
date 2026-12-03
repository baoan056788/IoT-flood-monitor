// Consumes the existing engine after every fixed tick. No second simulation clock.
const riseAt = (s, fraction) => {
  const start = Math.min(10, s.thresholds.pumpOffThreshold);
  return start + (s.thresholds.pumpOnThreshold - start) * fraction;
};
export const CHECKPOINTS = [
  ["rain", "Rain Detection", "rain", (s) => s.rainEnabled],
  ["rising", "Water Level Rising", "sensor", (s) => s.waterLevel >= riseAt(s, 0.25)],
  ["sensor", "Sensor Data", "sensor", (s) => s.waterLevel >= riseAt(s, 2 / 3)],
  ["decision", s => "ESP32 Decision · ≥" + s.thresholds.pumpOnThreshold + "% → ON", "esp", (s) => s.pumpState],
  ["pump", "Pump Activation", "pump", (s) => s.pumpState && s.pumpOutflow > 0],
  [
    "drain",
    "Water Drainage · hysteresis giữ ON",
    "drain",
    (s) => s.stage === 3 && s.pumpState && s.waterLevel <= s.thresholds.pumpOffThreshold +
      (s.thresholds.pumpOnThreshold - s.thresholds.pumpOffThreshold) * 2 / 3,
  ],
  ["off", s => "Hysteresis tắt bơm · Nước ≤" + s.thresholds.pumpOffThreshold + "%", "pump", (s) => s.stage === 4],
];
const DRAIN_CHECKPOINTS = [
  ["rain", "Mưa bắt đầu", "rain", s => s.rainEnabled],
  ["water", "Nước vào hố thu", "sensor", s => s.waterLevel > 0],
  ["pump", "Có nước · AUTO DRAIN bật bơm", "pump", s => s.pumpState && s.pumpOutflow > 0],
  ["warning", "Cảnh báo nước cao", "basement", s => s.waterLevel > 40],
  ["flood", "Ngập ≥70% · bơm vẫn chạy", "recovery", s => s.waterLevel >= 70],
  ["peak", "Ngập 100% · có nước tràn dư", "basement", s => s.waterLevel === 100 && s.overflowRate > 0],
  ["drain", "Tạnh mưa · bơm tiếp tục thoát nước", "drain", s => s.stage === 3 && s.pumpState],
  ["receding", "Nước đang rút", "recovery", s => s.stage === 3 && s.waterLevel <= 60 && s.levelTrend < 0],
  ["off", "Khô 0% · bơm tắt", "overview", s => s.stage === 4],
];
const BASIC_DRAIN_CHECKPOINTS = DRAIN_CHECKPOINTS.filter(([id]) => ["rain", "water", "pump", "drain", "off"].includes(id));

function waterBand(level) {
  return level >= 100 ? 4 : level >= 70 ? 3 : level > 40 ? 2 : level >= 1 ? 1 : 0;
}

const freeEvents = [
  ["rain", (s, prev) => s.rainEnabled && !prev.rainEnabled],
  ["sensor", (s, prev) => !prev.wet && s.waterLevel > 0],
  ["pump", (s, prev) => s.pumpState !== prev.pumpState &&
    (s.controlMode === "MANUAL" || s.waterLevel >= 1 || (s.pumpState && !prev.wet))],
  ["basement", (s, prev) => prev.band < 2 && waterBand(s.waterLevel) === 2],
  ["recovery", (s, prev) => prev.band < 3 && waterBand(s.waterLevel) === 3],
  ["basement", (s, prev) => prev.band < 4 && waterBand(s.waterLevel) === 4],
  ["drain", (s, prev) => !s.rainEnabled && prev.rainEnabled],
  ["recovery", (s, prev) => !s.rainEnabled && !prev.draining && s.levelTrend < -0.01],
  ["overview", (s, prev) => s.waterLevel === 0 && prev.band > 0 && !s.rainEnabled],
];
export class DemoDirector {
  constructor() {
    this.enabled = true;
    this.manual = false;
    this.reset();
  }
  reset(guided = false, { keepCamera = false } = {}) {
    this.index = 0;
    this.guided = guided;
    this.waiting = false;
    this.checkpoint = null;
    this.queue = [];
    this.pending = null;
    this.previous = null;
    this.lastRequested = null;
    if (!keepCamera) {
      this.lastCameraTime = -Infinity;
      this.lastCamera = null;
      this.manual = false;
    }
    this.complete = false;
  }
  queueView(camera) {
    this.lastRequested = { camera };
    if ((this.queue.at(-1) ?? this.pending)?.camera === camera) return;
    this.queue.push({ camera });
    if (this.queue.length > 8) this.queue.shift();
  }
  observe(s) {
    if (!s.scenario) {
      if (this.previous) {
        for (const [camera, occurred] of freeEvents) {
          if (occurred(s, this.previous)) this.queueView(camera);
        }
      }
      this.previous = {
        band: waterBand(s.waterLevel),
        wet: s.waterLevel > 0 || (s.rainEnabled && this.previous?.wet),
        rainEnabled: s.rainEnabled,
        pumpState: s.pumpState,
        draining: s.levelTrend < -0.01 && !s.rainEnabled,
      };
      return;
    }
    const checkpoints = s.scenarioName === 'storm' ? DRAIN_CHECKPOINTS
      : s.scenarioName === 'drain' ? BASIC_DRAIN_CHECKPOINTS : CHECKPOINTS;
    const c = checkpoints[this.index];
    if (c && c[3](s)) {
      this.checkpoint = {
        id: c[0],
        title: typeof c[1] === "function" ? c[1](s) : c[1],
        camera: c[2],
        level: s.waterLevel,
        time: s.simulationTime,
      };
      this.queueView(this.checkpoint.camera);
      this.index++;
      if (this.guided) {
        this.waiting = true;
        if (s.simulationStatus !== "completed") s.pause();
      }
    }
    if (s.stage === 4 && !this.complete) {
      this.complete = true;
      if (!this.guided) {
        this.queue = [];
        this.pending = null;
        if (this.checkpoint?.id === "off") this.queueView(this.checkpoint.camera);
        this.queueView("overview");
      }
    }
  }
  next(s) {
    if (!this.waiting) return;
    this.waiting = false;
    if (s.simulationStatus !== "completed") s.play();
    else if (this.lastCamera !== "overview") this.queueView("overview");
  }
  takeCamera(s, cameraTime = s.simulationTime) {
    if (!this.enabled || this.manual) return null;
    if (!this.pending && this.queue.length) this.pending = this.queue.shift();
    if (!this.pending) return null;
    if (s.simulationStatus === "paused" && !this.waiting) return null;
    if (cameraTime - this.lastCameraTime < 1.2) return null;
    const event = this.pending;
    this.pending = null;
    if (event.camera === this.lastCamera) return null;
    this.lastCamera = event.camera;
    this.lastCameraTime = cameraTime;
    return event.camera;
  }
  userControl() {
    this.manual = true;
  }
  resume() {
    this.manual = false;
    this.lastCamera = null;
    this.lastCameraTime = -Infinity;
    this.queue = [];
    this.pending = this.complete ? { camera: "overview" }
      : this.checkpoint ?? this.lastRequested ?? this.pending;
  }
}
