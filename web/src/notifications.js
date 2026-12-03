// Debounce wet/dry and pump transitions without changing controller or telemetry.
export class EventNotices {
  constructor() {
    this.stable = new Map();
    this.candidates = new Map();
  }
  observe(state, now) {
    const wetness = state.waterLevel == null ? null
      : state.waterLevel >= 70 ? "FLOOD" : state.waterLevel > 40 ? "WARNING"
        : state.waterLevel > 0 ? "WET" : "DRY";
    const transitions = [
      ["water", wetness, wetness === "FLOOD" ? 0 : 600, (next, previous) =>
        next === "FLOOD" ? "Cảnh báo ngập" : next === "WARNING" ? "Cảnh báo nước cao"
          : next === "DRY" ? "Tầng hầm đã hết nước"
            : previous === "FLOOD" || previous === "WARNING" ? "Mực nước đã về vùng an toàn" : null],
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
