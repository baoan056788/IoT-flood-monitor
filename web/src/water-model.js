import { DEFAULT_THRESHOLDS, hysteresisRule } from "./hysteresis.js";

// Hình học tham chiếu phục vụ quy đổi thể tích của mô phỏng.
export const WATER = Object.freeze({
  floor: 0.04,
  bottom: -0.56,
  top: 0.64,
  intake: -0.51,
  pitArea: 1.2 * 1.2,
  floorArea: 10.1 * 8.1,
  pitX: 4,
  pitZ: 2.8,
});
export const clampLevel = (n) =>
  Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
export const levelToHeight = (n) =>
  WATER.bottom + (clampLevel(n) / 100) * (WATER.top - WATER.bottom);

// Giới hạn hiển thị nước theo mặt trong của mô hình cắt lớp.
export const FLOOD_GEOMETRY = Object.freeze({
  width: 10.1,
  length: 8.1,
  pitFullAt: 10,
  top: 2.9,
  waveAmplitude: 0.012,
});

// Thang hiển thị chung lấp hố thu trước khi nước dâng trên sàn.
export function waterSurfaceHeight(level) {
  const p = clampLevel(level);
  const { pitFullAt, top } = FLOOD_GEOMETRY;
  if (p < pitFullAt) return WATER.bottom + (WATER.floor - WATER.bottom) * (p / pitFullAt);
  // Từ mốc một phần tư, độ sâu trên sàn tỷ lệ với phần trăm.
  const shallowLevel = 25;
  const depthRatio = p < shallowLevel
    ? (shallowLevel / 100) * ((p - pitFullAt) / (shallowLevel - pitFullAt))
    : p / 100;
  return WATER.floor + (top - WATER.floor) * depthRatio;
}

export function waterWaveAmplitude(height) {
  return Math.min(FLOOD_GEOMETRY.waveAmplitude, Math.max(0, height - WATER.floor));
}

export function floodDisplayBand(level) {
  if (!Number.isFinite(level)) return "unknown";
  if (level >= 70) return "flood";
  return level > 40 ? "warning" : "safe";
}

export function sceneInstrumentState(state) {
  if (state.source !== "LIVE" ||
      (state.systemStatus === "ONLINE" && Number.isFinite(state.waterLevel))) return state;
  return {
    ...state, waterLevel: null, thresholds: null, rainEnabled: null, pumpState: null,
    controlMode: null, autoStrategy: null, flowIllustrative: false,
  };
}
// Dưới sàn dùng diện tích hố thu, trên sàn cộng thể tích theo diện tích tầng hầm.
export function levelToVolume(n) {
  const h = levelToHeight(n);
  return (
    WATER.pitArea * (Math.min(h, WATER.floor) - WATER.bottom) +
    WATER.floorArea * Math.max(0, h - WATER.floor)
  );
}
export function volumeToLevel(v) {
  const pit = WATER.pitArea * (WATER.floor - WATER.bottom);
  const h =
    v <= pit
      ? WATER.bottom + Math.max(0, v) / WATER.pitArea
      : WATER.floor + (v - pit) / WATER.floorArea;
  return (
    Math.round(
      clampLevel(((h - WATER.bottom) / (WATER.top - WATER.bottom)) * 100) *
        1e10,
    ) / 1e10
  );
}
export const CAPACITY = levelToVolume(100);
export const RESIDUAL = WATER.pitArea * (WATER.intake - WATER.bottom);
export function actualOutflow(on, volume, inflow, dt, power = CAPACITY * 0.04, residual = RESIDUAL) {
  return on
    ? Math.max(
        0,
        Math.min(
          power,
          Math.max(0, volume - residual + Math.max(0, inflow) * dt) / dt,
        ),
      )
    : 0;
}
export function flowVisible(s) {
  if (s.source === "LIVE")
    return s.flowIllustrative === true && s.pumpState === true && s.waterLevel > 0;
  return (
    s.source === "DEMO" &&
    s.pumpState === true &&
    s.pumpOutflow > 0 &&
    s.waterLevel > 0
  );
}
export function decisionText(s) {
  if (s.source === "LIVE")
    return "LIVE · Chế độ/ADC/lưu lượng chưa có trong MQTT contract; không suy đoán quyết định.";
  if (s.controlMode === "MANUAL")
    return `MANUAL COMMAND → PUMP ${s.pumpState ? "ON" : "OFF"} (AUTO không ghi đè)`;
  if (s.autoStrategy === "DRAIN") return s.waterLevel > 0 ? "AUTO DRAIN · Có nước → bơm" : "AUTO DRAIN · Khô → tắt";
  const pair = s.thresholds ?? DEFAULT_THRESHOLDS;
  const rule = hysteresisRule(s.waterLevel, pair);
  return "ESP32 DECISION · " + rule + (s.waterLevel > pair.pumpOffThreshold && s.waterLevel < pair.pumpOnThreshold
    ? " / KEEP PREVIOUS STATE (" + (s.pumpState ? "ON" : "OFF") + ")" : "");
}
export function sensorText(s) {
  return `GPIO34 · Analog · ${s.waterLevel == null ? "Chưa có dữ liệu" : clampLevel(s.waterLevel).toFixed(1) + "%"} · Raw ADC: không có telemetry`;
}
