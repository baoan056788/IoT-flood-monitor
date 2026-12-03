// SIMULATED elevations in model metres. Percentage is sensor travel, not garage height.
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
  if (s.waterLevel >= 70) return "ESP32 DECISION · Water ≥70% → PUMP ON";
  if (s.waterLevel <= 40) return "ESP32 DECISION · Water ≤40% → PUMP OFF";
  return `ESP32 DECISION · 40% < Water <70% → KEEP PREVIOUS STATE (${s.pumpState ? "ON" : "OFF"})`;
}
export function sensorText(s) {
  return `${s.source === "DEMO" ? "SIMULATED" : "LIVE"} · GPIO34 · Water ${s.waterLevel == null ? "—" : clampLevel(s.waterLevel).toFixed(1) + "%"} · Raw ADC: không có telemetry · Ngưỡng cảnh báo 40% / 70% · Pump ${s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF"}`;
}
