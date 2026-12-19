// Control service — bước (3d): nhận ack của ESP32, báo kết quả cho web.
// Vào: "{prefix}/{id}/control/ack" {id, key, cmdId, applied, pump, reason?}.
// Ra : "{prefix}/{id}/app/control/result" {reqId, cmdId, status: APPLIED | IGNORED, reason?}.
const { id, base } = topicParts(msg.topic, 2);
const all = devices();
const dev = all[id];
if (!dev) return null;
const p = parse(msg);
if (!p || !validKey(dev, p) || p.id !== id) {
  dev.rejected++;
  save(all);
  return null;
}
const pending = dev.pending[p.cmdId];
if (!pending) return null; // ack trễ (đã TIMEOUT) hoặc của phiên cũ
const wrongStrategy = pending.autoStrategy && p.autoStrategy !== pending.autoStrategy;
const wrongThresholds = pending.thresholds && (p.autoStrategy !== "HYSTERESIS" || !validThresholds(p.thresholds)
  || p.thresholds.pumpOnThreshold !== pending.thresholds.pumpOnThreshold
  || p.thresholds.pumpOffThreshold !== pending.thresholds.pumpOffThreshold);
if (p.applied === true && (wrongStrategy || wrongThresholds)) {
  dev.rejected++;
  save(all);
  return null;
}
if (p.applied === true && pending.thresholds) dev.thresholds = pending.thresholds;
delete dev.pending[p.cmdId];
save(all);
const applied = p.applied === true;
const body = { reqId: pending.reqId, cmdId: p.cmdId, status: applied ? "APPLIED" : "IGNORED" };
if (applied && pending.autoStrategy) body.autoStrategy = p.autoStrategy;
if (applied && pending.thresholds) body.thresholds = dev.thresholds;
if (!applied) body.reason = typeof p.reason === "string" ? p.reason.slice(0, 32) : "UNKNOWN";
if (dev.fw && !/EMULATED|SIMULATED|FIXTURE/i.test(dev.fw)) global.get("history")?.control(id, now, pending.cmd, body);
node.status({ fill: applied ? "green" : "grey", shape: "dot", text: `${id} ${body.status}` });
return [[out(`${base}/app/control/result`, body, 1)]];
