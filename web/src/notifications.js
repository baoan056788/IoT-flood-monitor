// Debounce wet/dry and pump transitions without changing controller or telemetry.
export class EventNotices {
  constructor() {
    this.stable = new Map();
    this.candidates = new Map();
  }
  observe(state, now) {
    const wetness = state.sensorValid === false ? "FAULT" : state.schemaVersion===2 ?
      (state.basementFloodDepthCm>=30 ? "DANGER" : state.basementFloodDepthCm>0 ? "FLOOD" :
        state.waterHeightCm>=60 ? "FULL" : state.waterHeightCm>0 ? "WET" : "DRY") : state.waterLevel == null ? null
      : state.waterLevel >= 70 ? "FLOOD" : state.waterLevel > 40 ? "WARNING"
        : state.waterLevel > 0 ? "WET" : "DRY";
    const transitions = [
      ["water", wetness, wetness === "FLOOD" ? 0 : 600, (next, previous) => {
        if (next === "FAULT") return "Lỗi cảm biến";
        if (state.schemaVersion === 2) {
          if (next === "DANGER") return "Ngập nguy hiểm";
          if (next === "FLOOD") return "Cảnh báo ngập";
          // The sump can drain while a separate part of the floor is still wet.
          if (state.floorWet) return "Tiếp điểm sàn vẫn báo ướt";
          if (next === "FULL") return "Hố thu đầy";
          if (next === "DRY") return "Mức đo tại hố thu về 0 cm";
          return ["FULL", "DANGER", "FLOOD"].includes(previous) ? "Mực nước dưới miệng hố" : null;
        }
        if (next === "FLOOD") return "Cảnh báo ngập";
        if (next === "WARNING") return "Cảnh báo nước cao";
        if (next === "DRY") return "Tầng hầm đã hết nước";
        return previous === "FLOOD" || previous === "WARNING" ? "Mực nước đã về vùng an toàn" : null;
      }],
      ["pump", state.pumpState, 600, next =>
        next ? (state.controlMode === "AUTO" ? "Bơm tự động bật" : "Bơm bật") : "Bơm đã tắt"],
      ["strategy", state.autoStrategy, 0, next => "Chế độ tự động: " + next],
      ["link", state.systemStatus, 0, next =>
        next === "ONLINE" ? "Thiết bị đã kết nối lại" : "Thiết bị mất kết nối"],
    ];
    const messages = [];
    for (const [key, value, debounce, description] of transitions) {
      // A missing LIVE sample cancels a candidate but preserves the last confirmed state.
      if (value == null || value === this.stable.get(key)) {
        this.candidates.delete(key);
        continue;
      }
      if (!this.stable.has(key)) {
        this.stable.set(key, value);
        continue;
      }
      if (this.candidates.get(key)?.value !== value) this.candidates.set(key, { value, at: now });
      if (now - this.candidates.get(key).at < debounce) continue;
      const message = description(value, this.stable.get(key));
      this.stable.set(key, value);
      this.candidates.delete(key);
      if (message) messages.push(message);
    }
    return messages;
  }
}
