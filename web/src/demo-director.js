// Consumes the existing engine after every fixed tick. No second simulation clock.
export const CHECKPOINTS = [
  ["rain", "Rain Detection", "rain", (s) => s.rainEnabled],
  ["rising", "Water Level Rising", "sensor", (s) => s.waterLevel >= 25],
  ["sensor", "Sensor Data", "sensor", (s) => s.waterLevel >= 50],
  ["decision", "ESP32 Decision · ≥70% → ON", "esp", (s) => s.pumpState],
  ["pump", "Pump Activation", "pump", (s) => s.pumpState && s.pumpOutflow > 0],
  [
    "drain",
    "Water Drainage · hysteresis giữ ON",
    "drain",
    (s) => s.pumpState && s.waterLevel <= 60,
  ],
  ["off", "Pump Deactivation · ≤40% → OFF", "pump", (s) => s.stage === 4],
];
const DRAIN_CHECKPOINTS = [
  ["rain", "Mưa bắt đầu", "rain", s => s.rainEnabled],
  ["pump", "Có nước · AUTO DRAIN bật bơm", "pump", s => s.pumpState && s.pumpOutflow > 0],
  ["warning", "Cảnh báo nước cao dù bơm đang chạy", "sensor", s => s.waterLevel > 40],
  ["flood", "Ngập ≥70% · nước vào vượt công suất", "basement", s => s.waterLevel >= 70],
  ["drain", "Tạnh mưa · bơm tiếp tục thoát nước", "drain", s => s.stage === 3 && s.pumpState],
  ["off", "Khô 0% · bơm tắt", "pump", s => s.stage === 4],
];
const BASIC_DRAIN_CHECKPOINTS = DRAIN_CHECKPOINTS.filter(([id]) => id !== "warning" && id !== "flood");
export class DemoDirector {
  constructor() {
    this.enabled = true;
    this.manual = false;
    this.reset();
  }
  reset(guided = false) {
    this.index = 0;
    this.guided = guided;
    this.waiting = false;
    this.checkpoint = null;
    this.queue = [];
    this.pending = null;
    this.lastCameraTime = -Infinity;
    this.manual = false;
    this.complete = false;
  }
  observe(s) {
    if (!s.scenario) return;
    const checkpoints = s.scenarioName === 'storm' ? DRAIN_CHECKPOINTS
      : s.scenarioName === 'drain' ? BASIC_DRAIN_CHECKPOINTS : CHECKPOINTS;
    const c = checkpoints[this.index];
    if (c && c[3](s)) {
      this.checkpoint = {
        id: c[0],
        title: c[1],
        camera: c[2],
        level: s.waterLevel,
        time: s.simulationTime,
      };
      this.queue.push(this.checkpoint);
      this.index++;
      if (this.guided) {
        this.waiting = true;
        if (s.simulationStatus !== "completed") s.pause();
      }
    }
    if (s.stage === 4 && !this.complete) {
      this.complete = true;
      if (!this.guided) this.queue.push({ camera: "overview" });
    }
  }
  next(s) {
    if (!this.waiting) return;
    this.waiting = false;
    if (s.simulationStatus !== "completed") s.play();
    else this.pending = { camera: "overview" };
  }
  takeCamera(s) {
    if (!this.enabled || this.manual) return null;
    if (!this.pending && this.queue.length) this.pending = this.queue.shift();
    if (!this.pending) return null;
    if (s.simulationStatus === "paused" && !this.waiting) return null;
    if (
      s.simulationTime - this.lastCameraTime < 1.1 &&
      !this.waiting &&
      s.simulationStatus !== "completed"
    )
      return null;
    const event = this.pending;
    this.pending = null;
    this.lastCameraTime = s.simulationTime;
    return event.camera;
  }
  userControl() {
    this.manual = true;
  }
  resume() {
    this.manual = false;
    if (this.checkpoint) this.pending = this.checkpoint;
  }
}
