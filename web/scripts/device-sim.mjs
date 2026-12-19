// THIẾT BỊ GIẢ — nói đúng contract tầng thiết bị (docs/ARCHITECTURE.md mục 3) để thử Node-RED
// và web khi chưa chạy Wokwi. Kết quả chạy với script này KHÔNG phải bằng chứng ESP32.
//
// Chạy:  node scripts/device-sim.mjs
// Biến môi trường (đều có mặc định):
//   MQTT_URL       broker loopback cách ly, mặc định mqtt://127.0.0.1:28870
//   TOPIC_PREFIX   gốc topic, mặc định iot-flood-monitor/group03
//   DEVICE_ID      mã thiết bị, mặc định esp32-01
//   DEVICE_PASSWD  mật khẩu gửi trong auth/request, mặc định public-local-qa-fixture
//   SIM_MODE       AUTO | MANUAL — vị trí "công tắc GPIO25" giả, mặc định AUTO
//   SIM_DURATION_S tự dừng sau số giây này (0 = chạy mãi), mặc định 0
//   SIM_LWT        1 = khi dừng thì ngắt đột ngột để broker phát LWT, mặc định 1
import mqtt from "mqtt";

const cfg = {
  url: process.env.MQTT_URL || "mqtt://127.0.0.1:28870",
  prefix: process.env.TOPIC_PREFIX || "iot-flood-monitor/group03",
  id: process.env.DEVICE_ID || "esp32-01",
  passwd: process.env.DEVICE_PASSWD ?? "public-local-qa-fixture",
  mode: process.env.SIM_MODE === "MANUAL" ? "MANUAL" : "AUTO",
  duration: Number(process.env.SIM_DURATION_S) || 0,
  lwt: process.env.SIM_LWT !== "0",
};
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(cfg.url).hostname))
  throw new Error('Thiết bị giả chỉ được chạy trên broker loopback cách ly.');
// Chu kỳ giống firmware (include/config.h).
const COLLECT_INTERVAL_MS = 2000, KEEPALIVE_INTERVAL_MS = 10000, AUTH_RETRY_MS = 5000;
const LOW_THRESHOLD = 40, HIGH_THRESHOLD = 70;
const base = `${cfg.prefix}/${cfg.id}`;
const t = (suffix) => `${base}/${suffix}`;
const started = Date.now();
const uptime = () => Math.floor((Date.now() - started) / 1000);
const log = (...a) => console.log(new Date().toISOString(), ...a);

let key = null, lastAuth = 0, seq = 0, pump = false, manualCmd = false, step = 0;
// Mực nước giả: dâng từ 20% lên 85% rồi rút về 20%, lặp lại, để thấy hysteresis 70/40.
const water = () => {
  const cycle = step % 66;
  return Number((cycle <= 33 ? 20 + cycle * 2 : 86 - (cycle - 33) * 2).toFixed(2));
};

const client = mqtt.connect(cfg.url, {
  clientId: `device-sim-${cfg.id}-${Math.random().toString(16).slice(2, 8)}`,
  protocolVersion: 4, clean: true, keepalive: 15, reconnectPeriod: 3000,
  will: { topic: t("keepalive"), payload: JSON.stringify({ id: cfg.id, status: "OFFLINE" }), qos: 1, retain: false },
});
const publish = (suffix, body, qos = 0) => client.publish(t(suffix), JSON.stringify(body), { qos, retain: false });
const auth = () => {
  lastAuth = Date.now();
  publish("auth/request", { id: cfg.id, passwd: cfg.passwd, fw: "device-sim" }, 1);
  log("→ auth/request");
};

client.on("connect", () => {
  log(`connected ${cfg.url} as ${cfg.id}, mode ${cfg.mode}`);
  key = null;
  client.subscribe([t("auth/result"), t("control")], { qos: 1 }, auth);
});
client.on("message", (topic, data) => {
  let p;
  try { p = JSON.parse(data.toString()); } catch { return; }
  if (topic === t("auth/result")) {
    if (p.result === "PASS" && typeof p.key === "string") {
      key = p.key;
      log("← auth PASS");
      publish("keepalive", { id: cfg.id, key, uptime: uptime() });
    } else {
      key = null;
      log(`← auth FAIL ${p.reason}`);
    }
  } else if (topic === t("control")) {
    if (!key || p.key !== key) return log("← control bị bỏ: sai key");
    const valid = p.cmd === "PUMP_ON" || p.cmd === "PUMP_OFF";
    const applied = valid && cfg.mode === "MANUAL";
    if (applied) manualCmd = p.cmd === "PUMP_ON";
    const ack = { id: cfg.id, key, cmdId: p.cmdId, applied, pump: applied ? manualCmd : pump };
    if (!applied) ack.reason = valid ? "AUTO_MODE" : "BAD_CMD";
    publish("control/ack", ack, 1);
    log(`← control ${p.cmd} → ack applied=${applied}`);
  }
});
client.on("error", (e) => log("error", e.message));

setInterval(() => {
  step++;
  const level = water();
  if (cfg.mode === "MANUAL") pump = manualCmd;
  else if (level >= HIGH_THRESHOLD) pump = true;
  else if (level <= LOW_THRESHOLD) pump = false;
  if (!client.connected) return;
  if (!key) {
    if (Date.now() - lastAuth >= AUTH_RETRY_MS) auth();
    return;
  }
  publish("collect", { id: cfg.id, key, seq: seq++, water: level, rain: level > 50, pump, mode: cfg.mode, rssi: -55, uptime: uptime() });
}, COLLECT_INTERVAL_MS);
setInterval(() => key && client.connected && publish("keepalive", { id: cfg.id, key, uptime: uptime() }), KEEPALIVE_INTERVAL_MS);

if (cfg.duration) setTimeout(() => {
  log(cfg.lwt ? "dừng đột ngột (broker sẽ phát LWT)" : "dừng");
  client.end(cfg.lwt, () => process.exit(0));
  if (cfg.lwt) setTimeout(() => process.exit(0), 500);
}, cfg.duration * 1000);
