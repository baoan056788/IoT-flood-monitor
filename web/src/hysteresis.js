export const DEFAULT_THRESHOLDS = Object.freeze({ pumpOnThreshold: 70, pumpOffThreshold: 40 });
export const THRESHOLDS_STORAGE_KEY = "iot-flood-monitor.demo.thresholds";

export function validThresholds(pair) {
  return Boolean(pair && Number.isInteger(pair.pumpOffThreshold) && Number.isInteger(pair.pumpOnThreshold)
    && 0 <= pair.pumpOffThreshold && pair.pumpOffThreshold < pair.pumpOnThreshold && pair.pumpOnThreshold <= 100);
}

export function sameThresholds(a, b) {
  return validThresholds(a) && validThresholds(b)
    && a.pumpOffThreshold === b.pumpOffThreshold && a.pumpOnThreshold === b.pumpOnThreshold;
}

export function loadDemoThresholds(storage) {
  try {
    const pair = JSON.parse((storage ?? globalThis.localStorage).getItem(THRESHOLDS_STORAGE_KEY));
    if (validThresholds(pair)) return pair;
  } catch { /* Missing or unavailable storage uses the defaults. */ }
  return DEFAULT_THRESHOLDS;
}

export function saveDemoThresholds(pair, storage = globalThis.localStorage) {
  if (!validThresholds(pair)) throw new RangeError("BAD_THRESHOLDS");
  storage.setItem(THRESHOLDS_STORAGE_KEY, JSON.stringify(pair));
}

export function hysteresisRule(water, { pumpOnThreshold: on, pumpOffThreshold: off }) {
  if (water >= on) return "≥" + on + "% → ON";
  if (water <= off) return "≤" + off + "% → OFF";
  return off + "% < nước < " + on + "% → giữ trạng thái";
}
