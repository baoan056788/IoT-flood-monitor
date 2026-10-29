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
    const c = CHECKPOINTS[this.index];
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
