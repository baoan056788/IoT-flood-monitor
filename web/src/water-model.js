import { DEFAULT_THRESHOLDS, hysteresisRule } from "./hysteresis.js";

// Legacy sensor proxy used in LIVE and for the existing controller reference volume.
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

// The GLB is a cutaway. Contain the displayed volume inside its interior faces.
export const DEMO_FLOOD = Object.freeze({
  width: 10.1,
  length: 8.1,
  pitFullAt: 10,
  top: 2.9,
  waveAmplitude: 0.012,
});

export function waterSurfaceHeight(level, source) {
  if (source !== "DEMO") return levelToHeight(level);
  const p = clampLevel(level);
  const { pitFullAt, top } = DEMO_FLOOD;
  if (p < pitFullAt) return WATER.bottom + (WATER.floor - WATER.bottom) * (p / pitFullAt);
  return WATER.floor + (top - WATER.floor) * ((p - pitFullAt) / (100 - pitFullAt));
}

export function waterWaveAmplitude(height) {
  return Math.min(DEMO_FLOOD.waveAmplitude, Math.max(0, height - WATER.floor));
}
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
  return `${s.source === "DEMO" ? "SIMULATED" : "LIVE"} · GPIO34 · Water ${s.waterLevel == null ? "—" : clampLevel(s.waterLevel).toFixed(1) + "%"} · Raw ADC: không có telemetry · Ngưỡng cảnh báo 40% / 70% · Pump ${s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF"}`;
}
