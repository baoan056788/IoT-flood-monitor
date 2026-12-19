// Collect service — bước (2b) nhận dữ liệu cảm biến, chuyển tiếp dữ liệu sạch cho web.
// Vào: "{prefix}/{id}/collect" {id, key, seq, water, rain, pump, mode, rssi, uptime}.
// Ra : "{prefix}/{id}/app/telemetry" (không có key) hoặc auth/result FAIL SESSION_EXPIRED.
const { id, base } = topicParts(msg.topic, 1);
const all = devices();
const dev = knownDevice(all, id, base);
if (!dev) return null; // thiết bị lạ: bỏ qua
const p = parse(msg);

if (!p || !validKey(dev, p)) {
  dev.rejected++;
  // Payload đọc được nhưng key sai → thiết bị cần auth lại.
  const notice = p ? expiredNotice(dev) : null;
  save(all);
  return notice ? [[notice]] : null;
}

const metrics = decodeMeasurement(p);
if (metrics) Object.assign(p, metrics);
const valid =
  p.id === id &&
  Number.isInteger(p.seq) && p.seq >= 0 &&
  metrics &&
  typeof p.rain === "boolean" &&
  typeof p.pump === "boolean" &&
  (p.mode === "AUTO" || p.mode === "MANUAL") &&
  (p.autoStrategy === undefined || isStrategy(p.autoStrategy)) &&
  (p.thresholds === undefined || validThresholds(p.thresholds)) &&
  Number.isInteger(p.rssi) &&
  Number.isInteger(p.uptime) && p.uptime >= 0;
if (!valid) {
  dev.rejected++;
  save(all);
  node.warn(`collect ${id}: payload ngoài contract`);
  return null;
}

const thresholds = p.thresholds === undefined ? null : {
  pumpOnThreshold: p.thresholds.pumpOnThreshold, pumpOffThreshold: p.thresholds.pumpOffThreshold,
};
dev.thresholds = thresholds;
dev.autoStrategy = p.autoStrategy ?? null;
dev.mode = p.mode; // Control service dùng để chặn lệnh khi đang AUTO
save(all);
node.status({ fill: "blue", shape: "dot", text: `${id} ${p.water == null ? p.sensorStatus : p.water+"%"} ${p.pump ? "ON" : "OFF"} ${p.mode}` });
const live = dev.online && now - dev.lastSeen < KEEPALIVE_TIMEOUT_MS && dev.fw && !/EMULATED|SIMULATED|FIXTURE/i.test(dev.fw);
if (live) global.get("history")?.collect(id, now, dev.notificationSession, p);
return [[out(`${base}/app/telemetry`, {
  ...metrics, seq: p.seq, water: p.water, rain: p.rain, pump: p.pump, mode: p.mode,
  rssi: p.rssi, uptime: p.uptime, receivedAt: iso(now),
  ...(thresholds ? { thresholds } : {}),
  ...(p.autoStrategy !== undefined ? { autoStrategy: p.autoStrategy } : {}),
})], live ? [{payload:{
  source:"LIVE", deviceId:id, session:dev.notificationSession,
  ...metrics, seq:p.seq, water:p.water, rain:p.rain, pump:p.pump, mode:p.mode,
  autoStrategy:p.autoStrategy ?? null, receivedAt:iso(now),
}}] : null];
