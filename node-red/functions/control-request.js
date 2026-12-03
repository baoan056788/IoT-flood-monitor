// Control service — bước (3a): nhận yêu cầu từ web, gửi lệnh có key xuống ESP32.
// Vào: "{prefix}/{id}/app/control/request" {reqId, cmd}.
// Ra : "{prefix}/{id}/control" {key, cmdId, cmd} (QoS 1) và app/control/result.
const { id, base } = topicParts(msg.topic, 3);
const all = devices();
const dev = all[id];
const p = parse(msg);
const result = (body) => out(`${base}/app/control/result`, body, 1);
const reqId = p && typeof p.reqId === "string" && p.reqId ? p.reqId.slice(0, 64) : null;
const reject = (reason) => [[result({ reqId, status: "REJECTED", reason })]];

if (!p || !reqId) return reject("BAD_PAYLOAD");
const isStrategyRequest = p.cmd === "SET_STRATEGY";
if (!isStrategyRequest && p.cmd !== "PUMP_ON" && p.cmd !== "PUMP_OFF") return reject("BAD_CMD");
if (isStrategyRequest && !isStrategy(p.autoStrategy)) return reject("BAD_STRATEGY");
if (!dev || dev.auth !== "PASS" || !dev.key) return reject("NOT_AUTHENTICATED");
if (!dev.online) return reject("DEVICE_OFFLINE");
if (dev.mode == null) return reject("MODE_UNKNOWN");
if (isStrategyRequest) {
  if (dev.mode !== "AUTO") return reject("MANUAL_MODE");
  if (!isStrategy(dev.autoStrategy)) return reject("UNSUPPORTED_STRATEGY");
} else if (dev.mode !== "MANUAL") return reject("AUTO_MODE");

const cmdId = crypto.randomUUID();
const strategy = isStrategyRequest ? { autoStrategy: p.autoStrategy } : {};
dev.pending[cmdId] = { reqId, at: now, ...strategy };
save(all);
node.status({ fill: "yellow", shape: "dot", text: `${id} ${p.cmd} SENT` });
return [[
  out(`${base}/control`, { key: dev.key, cmdId, cmd: p.cmd, ...strategy }, 1),
  result({ reqId, cmdId, status: "SENT" }),
]];
