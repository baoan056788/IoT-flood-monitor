import { DEFAULT_THRESHOLDS, hysteresisRule } from "./hysteresis.js";

// Physical datum z=0 at the slab. Three.js uses Y=0.04 m there.
export const WATER = Object.freeze({
  floor: .04, bottom: -.56, top: 2.90, intake: -.51,
  pitArea: 1.44, floorArea: 81.81, pitX: 4, pitZ: 2.8,
});
export const FLOOD_GEOMETRY = Object.freeze({
  width: 10.1, length: 8.1, pitFullAt: 100, top: WATER.top, waveAmplitude: .012,
});
export const clampLevel = n => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
// Reserve 0% and 100% for the actual bottom and lip, even in fractional DEMO steps.
const fillNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
export function formatFillPct(value) {
  if (!Number.isFinite(value)) return "—";
  if (value > 0 && value < .1) return "<0,1%";
  if (value > 99.9 && value < 100) return ">99,9%";
  return fillNumber.format(clampLevel(value)) + "%";
}
export const levelToHeight = pct => WATER.bottom + .006 * clampLevel(pct);
export const waterSurfaceHeight = (pct, cm = .6 * clampLevel(pct)) =>
  cm >= 60 ? WATER.floor + (cm-60)/100 : WATER.bottom + cm/100;
export const volumeLiters = cm => 14.4*Math.min(60,cm) + 818.1*Math.max(0,cm-60);
export const heightCm = liters => liters <= 864 ? liters/14.4 : 60 + (liters-864)/818.1;
export const CAPACITY = volumeLiters(346);
export const RESIDUAL = volumeLiters(12);
export const levelToVolume = n => volumeLiters(clampLevel(n)*.6);
export const volumeToLevel = v => clampLevel(heightCm(v)/.6);
export const actualOutflow = (on, volume, inflow, dt, power = 1.5, residual = RESIDUAL) =>
  on && dt > 0 ? Math.min(power, Math.max(0,(volume-residual)/dt + inflow)) : 0;

export function measurement(h) {
  const depth = Math.max(0,h-60);
  return { schemaVersion: 2, waterHeightCm: h, waterElevationCm: h-60,
    sumpFillPct: clampLevel(h/.6), basementFloodDepthCm: depth,
    basementHeightPct: depth/2.86, waterVolumeLiters: volumeLiters(h),
    floodState: h>=90 ? "DANGEROUS_FLOOD" : h>60 ? "FLOOR_FLOODED" :
      h===60 ? "SUMP_FULL" : h>0 ? "WATER_IN_SUMP" : "DRY" };
}
export const labels = { DRY:"Hố khô", WATER_IN_SUMP:"Nước trong hố", SUMP_FULL:"Hố thu đầy",
  FLOOR_FLOODED:"Ngập sàn", DANGEROUS_FLOOD:"Ngập nguy hiểm", SENSOR_FAULT:"Lỗi cảm biến" };
export function waterWaveAmplitude(height) {
  return Math.min(FLOOD_GEOMETRY.waveAmplitude, Math.max(0,height-WATER.floor));
}
export function floodDisplayBand(level, depth=0) {
  if (!Number.isFinite(level)) return "unknown";
  return depth > 0 ? "flood" : level >= 90 ? "warning" : "safe";
}
export function sceneInstrumentState(state) {
  if (state.source !== "LIVE" ||
      (state.systemStatus === "ONLINE" && (Number.isFinite(state.waterLevel) || state.sensorValid === false))) return state;
  return {
    ...state, floorWet:null, dangerLatched:null, highWet:null, lowOK:null, waterVolumeLiters:null, basementFloodDepthCm:null, waterHeightCm: null, floodState:null, sensorStatus:null, sensorValid:null, pumpSafetyStatus:null, waterLevel: null, thresholds: null, rainEnabled: null, pumpState: null,
    controlMode: null, autoStrategy: null, flowIllustrative: false,
  };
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
  if (s.source==="LIVE" && !s.controlMode) return "Chưa xác nhận chế độ · không suy đoán";
  if (s.sensorValid === false) return "Mất phép đo · " + s.pumpSafetyStatus;
  if (s.controlMode === "MANUAL") return "MANUAL COMMAND · " + (s.pumpSafetyStatus ?? "—");
  if (s.autoStrategy === "DRAIN") return "Auto Drain · Bật 18 cm · Dừng 12 cm";
  const pair = s.thresholds ?? DEFAULT_THRESHOLDS;
  const rule = hysteresisRule(s.waterLevel, pair);
  return "ESP32 DECISION · " + rule + (s.waterLevel > pair.pumpOffThreshold && s.waterLevel < pair.pumpOnThreshold
    ? " / KEEP PREVIOUS STATE (" + (s.pumpState ? "ON" : "OFF") + ")" : "");
}
export function sensorText(s) {
  return s.source === "DEMO" ? "Mô hình thể tích · " + s.waterHeightCm.toFixed(1) + " cm"
    : "SEN0627 · UART2 · " + (s.sensorDistanceCm == null ? "—" : "d = "+s.sensorDistanceCm+" cm") + " · " + (s.sensorStatus ?? "—");
}
