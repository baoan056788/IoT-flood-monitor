// Also embedded in the Node-RED Collect function by build-flows.mjs.
// Return only public fields. Never pass credentials or arbitrary payload keys.
export function decodeMeasurement(p) {
  if (p.schemaVersion === undefined || p.schemaVersion === 1)
    return Number.isFinite(p.water) && p.water >= 0 && p.water <= 100 ? {} : null;
  if (p.schemaVersion !== 2 || typeof p.lowOK !== "boolean" || typeof p.highWet !== "boolean" ||
      !["INIT","RISING_WITH_RELAY","READY","LOW_STOP","HIGH_FLOAT","FLOAT_BACKUP","FLOAT_CONFLICT",
        "SENSOR_LOCK","HYSTERESIS_STOP"].includes(p.pumpSafetyStatus)) return null;
  const {sensorValid,sensorStatus,pumpSafetyStatus,lowOK,highWet,sensorRawValue,floodState} = p;
  const h = p.waterHeightCm, raw = sensorRawValue;
  const common = { schemaVersion:2, sensorValid,sensorStatus,pumpSafetyStatus,lowOK,highWet,
    sensorRawValue,floodState,waterBasis:"sumpFillPct" };
  // Optional for older v2 devices. A telemetry repeat must retain the sample identity.
  for (const k of ["floorWet","dangerLatched"]) if (p[k] !== undefined) {
    if (typeof p[k] !== "boolean") return null;
    common[k] = p[k];
  }
  for (const k of ["sensorSampleSeq","sensorSampleAtMs","sensorSampleAgeMs"]) if (p[k] !== undefined) {
    if (!Number.isInteger(p[k]) || p[k]<0 || p[k]>0xffffffff) return null;
    common[k] = p[k];
  }
  if (sensorValid && (p.sensorSampleAgeMs > 6000 || (p.sensorSampleSeq !== undefined &&
      (!p.sensorSampleSeq || p.sensorSampleAtMs == null || p.sensorSampleAgeMs == null)))) return null;
  const fields = ["waterHeightCm","waterElevationCm","sensorDistanceCm","sumpFillPct",
    "basementFloodDepthCm","basementHeightPct","waterVolumeLiters"];
  if (sensorValid === false && floodState === "SENSOR_FAULT" &&
      ["NO_SIGNAL","CHECKSUM","INCOMPLETE","UNSTABLE","STALE","OUT_OF_RANGE"].includes(sensorStatus) &&
      (raw === null || Number.isInteger(raw) && raw >= 0 && raw <= 65535) &&
      fields.every(k => p[k] == null) && p.water == null) return {...common, water:null};
  if (sensorValid !== true || sensorStatus !== "OK" || !Number.isInteger(raw) ||
      raw < 25 || raw > 152 || !Number.isFinite(h) || h<0 || h>125 ||
      Math.abs(h-Math.max(0,150-raw))>.01) return null;
  const depth = Math.max(h-60,0), fill = Math.min(100,h/.6);
  const expected = [h,h-60,raw,fill,depth,depth/2.86,14.4*Math.min(h,60)+818.1*depth];
  if (fields.some((k,i)=>!Number.isFinite(p[k]) || Math.abs(p[k]-expected[i])>.01) ||
      (p.water !== undefined && (!Number.isFinite(p.water) || Math.abs(p.water-fill)>.01)) ||
      floodState !== (h>=90?"DANGEROUS_FLOOD":h>60?"FLOOR_FLOODED":h===60?"SUMP_FULL":h>0?"WATER_IN_SUMP":"DRY"))
    return null;
  return {...common,...Object.fromEntries(fields.map((k,i)=>[k,expected[i]])),water:fill};
}
