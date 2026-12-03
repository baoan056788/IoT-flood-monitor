import mqtt from "mqtt";
import { sameThresholds, validThresholds } from "./hysteresis.js";

// LIVE nói chuyện với Node-RED qua tầng ứng dụng (docs/ARCHITECTURE.md mục 4).
// Web không cầm session key của thiết bị nên không đọc/ghi trực tiếp topic thiết bị.

// Gốc topic. Phải trùng include/config.h (firmware) và node-red/tools/build-flows.mjs.
export const TOPIC_PREFIX = "iot-flood-monitor/group03";
// Thiết bị mà dashboard theo dõi.
export const DEVICE_ID = "esp32-01";
// Safe default for QA. Public WSS remains explicitly configurable, never a fallback.
export const DEFAULT_ENDPOINT = "ws://127.0.0.1:28871/mqtt";
const BASE = `${TOPIC_PREFIX}/${DEVICE_ID}`;
export const APP = Object.freeze({
  telemetry: `${BASE}/app/telemetry`,          // Node-RED → web: collect đã kiểm tra
  status: `${BASE}/app/status`,                // Node-RED → web: auth/online, nhịp 5 s
  controlRequest: `${BASE}/app/control/request`, // web → Node-RED: yêu cầu bật/tắt bơm
  controlResult: `${BASE}/app/control/result`,   // Node-RED → web: kết quả yêu cầu
});
// Các topic web subscribe.
export const TOPICS = Object.freeze([APP.telemetry, APP.status, APP.controlResult]);
// Telemetry/status cũ hơn mốc này (ms) bị coi là không còn hiệu lực. Collect gửi mỗi 2 s và
// status mỗi 5 s, nên 10 s cho phép mất vài gói trước khi báo mất dữ liệu.
export const FRESHNESS_MS = 10000;
// Yêu cầu điều khiển không có kết quả nào sau mốc này (ms) thì báo NO_RESPONSE (Node-RED không chạy).
export const CONTROL_RESPONSE_MS = 8000;
export const COMMANDS = Object.freeze(["PUMP_ON", "PUMP_OFF", "SET_STRATEGY", "SET_THRESHOLDS"]);
export const STRATEGIES = Object.freeze(["HYSTERESIS", "DRAIN"]);
const RESULT_STATUSES = ["SENT", "APPLIED", "IGNORED", "REJECTED", "TIMEOUT"];

function json(payload) {
  try {
    const value = JSON.parse(payload);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
const thresholdFields = ({ pumpOnThreshold, pumpOffThreshold }) => ({ pumpOnThreshold, pumpOffThreshold });
const isIso = (s) => typeof s === "string" && !Number.isNaN(Date.parse(s));
const isMode = (m) => m === "AUTO" || m === "MANUAL";
const shortText = (s) => typeof s === "string" && s.length > 0 && s.length <= 64;

export function parseTelemetry(payload) {
  const p = json(payload);
  if (!p) return null;
  const ok = Number.isInteger(p.seq) && p.seq >= 0 &&
    typeof p.water === "number" && Number.isFinite(p.water) && p.water >= 0 && p.water <= 100 &&
    typeof p.rain === "boolean" && typeof p.pump === "boolean" && isMode(p.mode) &&
    (p.autoStrategy === undefined || STRATEGIES.includes(p.autoStrategy)) &&
    (p.thresholds === undefined || validThresholds(p.thresholds)) &&
    Number.isInteger(p.rssi) && Number.isInteger(p.uptime) && p.uptime >= 0 && isIso(p.receivedAt);
  if (!ok) return null;
  const { seq, water, rain, pump, mode, rssi, uptime, receivedAt } = p;
  return { seq, water, rain, pump, mode, rssi, uptime, receivedAt,
    ...(p.autoStrategy !== undefined ? { autoStrategy: p.autoStrategy } : {}),
    ...(p.thresholds !== undefined ? { thresholds: thresholdFields(p.thresholds) } : {}) };
}
export function parseStatus(payload) {
  const p = json(payload);
  if (!p) return null;
  const ok = ["NONE", "PASS", "FAIL"].includes(p.auth) && typeof p.online === "boolean" &&
    (p.lastSeen === null || isIso(p.lastSeen)) && (p.since === null || isIso(p.since)) &&
    (p.mode === null || isMode(p.mode)) && (p.fw === null || typeof p.fw === "string") &&
    Number.isInteger(p.rejected) && p.rejected >= 0 && isIso(p.at);
  if (!ok) return null;
  const { auth, online, lastSeen, since, mode, fw, rejected, at } = p;
  return { auth, online, lastSeen, since, mode, fw, rejected, at };
}
export function parseControlResult(payload) {
  const p = json(payload);
  if (!p || !RESULT_STATUSES.includes(p.status) || !(p.reqId === null || shortText(p.reqId))) return null;
  if (p.cmdId !== undefined && !shortText(p.cmdId)) return null;
  if (p.reason !== undefined && !shortText(p.reason)) return null;
  const { reqId, cmdId, status, reason } = p;
  if (p.autoStrategy !== undefined && !STRATEGIES.includes(p.autoStrategy)) return null;
  if (p.thresholds !== undefined && !validThresholds(p.thresholds)) return null;
  return { reqId, cmdId, status, reason, ...(p.autoStrategy !== undefined ? { autoStrategy: p.autoStrategy } : {}),
    ...(p.thresholds !== undefined ? { thresholds: thresholdFields(p.thresholds) } : {}) };
}
export function parseMessage(topic, payload) {
  if (topic === APP.telemetry) return parseTelemetry(payload);
  if (topic === APP.status) return parseStatus(payload);
  if (topic === APP.controlResult) return parseControlResult(payload);
  return null;
}

export class LiveAdapter {
  constructor({ connect = mqtt.connect, now = Date.now } = {}) {
    this.connectClient = connect;
    this.now = now;
    this.status = "Disconnected"; // trạng thái kết nối broker của web
    this.error = "";
    this.values = {};    // topic → payload đã parse (telemetry, status)
    this.received = {};  // topic → ms nhận tại web
    this.events = [];    // nhật ký hiển thị, tối đa 100
    this.history = [];   // mực nước theo thời gian cho biểu đồ, tối đa 600 điểm
    this.commands = [];  // yêu cầu điều khiển gần nhất (mới nhất trước), tối đa 20
    this.rejected = 0;   // số gói web bỏ (sai contract hoặc retained)
    this.session = 0;
    this.requestCount = 0;
    this.confirmedThresholds = null;
    this.thresholdsSelected = false;
    this.thresholdRequest = null;
    this.thresholdSyncBlocked = false;
  }
  clearTelemetry() {
    this.values = {};
    this.received = {};
    this.history = [];
  }
  log(topic, payload) {
    const at = this.now();
    this.events.unshift({ time: new Date(at).toLocaleTimeString(), timestamp: new Date(at).toISOString(), topic: topic.replace(`${BASE}/`, ""), payload });
    this.events.length = Math.min(100, this.events.length);
  }
  connect(url) {
    let endpoint;
    try { endpoint = new URL(url); } catch { /* báo cùng một lỗi dễ hiểu */ }
    if (!endpoint || !["ws:", "wss:"].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.hash) {
      throw new Error("Cần endpoint WebSocket ws:// hoặc wss://. Port 1883 không dùng được trong browser.");
    }
    this.disconnect();
    if (this.endpoint !== endpoint.href) {
      this.confirmedThresholds = null;
      this.thresholdsSelected = false;
    }
    this.endpoint = endpoint.href;
    this.clearTelemetry();
    this.events = [];
    this.commands = [];
    this.error = "";
    this.rejected = 0;
    this.status = "Connecting";
    const session = ++this.session;
    let client;
    try {
      client = this.connectClient(endpoint.href, {
        protocolVersion: 4, clean: true,
        connectTimeout: 8000, reconnectPeriod: 3000, resubscribe: false,
      });
    } catch (error) {
      this.status = "Connection failed";
      this.error = error.message;
      throw error;
    }
    this.client = client;
    let subscription = 0;
    const current = () => this.client === client && this.session === session;
    const unavailable = status => {
      if (!current()) return;
      subscription++;
      this.status = status;
      this.cancelThresholdRequest();
      // Giữ mốc nhận để hiển thị "lần cuối", không bao giờ hiển thị lại giá trị cũ.
      this.values = {};
    };
    client.on("connect", () => {
      if (!current()) return;
      this.clearTelemetry();
      this.thresholdRequest = null;
      this.thresholdSyncBlocked = false;
      this.status = "Subscribing";
      this.error = "";
      const attempt = ++subscription;
      client.subscribe(TOPICS, { qos: 1 }, (error, granted) => {
        if (!current() || attempt !== subscription || this.status !== "Subscribing") return;
        if (error || !TOPICS.every(topic => granted?.some(g => g.topic === topic && g.qos <= 2))) {
          unavailable("Subscribe failed");
          this.error = error?.message || `Broker không chấp nhận đủ ${TOPICS.length} topic.`;
          return;
        }
        this.status = "Connected";
      });
    });
    client.on("reconnect", () => unavailable("Reconnecting"));
    client.on("offline", () => unavailable("Reconnecting"));
    client.on("close", () => unavailable("Reconnecting"));
    client.on("error", error => {
      unavailable("Connection failed");
      if (current()) this.error = error.message;
    });
    client.on("message", (topic, data, packet = {}) => {
      if (!current() || this.status !== "Connected" || !TOPICS.includes(topic)) return;
      const payload = data.toString();
      const parsed = parseMessage(topic, payload);
      // Node-RED không gửi retained; tin retained có thể cũ tùy ý nên không được coi là dữ liệu mới.
      if (packet.retain || parsed === null) {
        this.rejected++;
        return;
      }
      this.log(topic, payload);
      if (topic === APP.controlResult) return this.applyResult(parsed);
      const at = this.now();
      this.values[topic] = parsed;
      this.received[topic] = at;
      if (topic === APP.telemetry) {
        this.thresholdsSelected = parsed.mode === "AUTO" && parsed.autoStrategy === "HYSTERESIS";
        const status = this.thresholdRequest && this.commandStatus(this.thresholdRequest);
        if (status === "NO_RESPONSE") this.thresholdSyncBlocked = true;
        if (!this.thresholdSyncBlocked && !["PENDING", "SENT"].includes(status)) {
          this.confirmedThresholds = parsed.thresholds ?? null;
        }
        this.history.push({ time: at / 1000, level: parsed.water });
        if (this.history.length > 600) this.history.shift();
      }
    });
  }
  applyResult(result) {
    const command = this.commands.find(c => c.reqId === result.reqId);
    if (!command) return; // kết quả của tab/web khác
    if (command.cmd === "SET_STRATEGY" && result.status === "APPLIED" && result.autoStrategy !== command.autoStrategy) return;
    if (command.cmd === "SET_THRESHOLDS") {
      const status = this.commandStatus(command);
      if (command !== this.thresholdRequest || !["PENDING", "SENT"].includes(status)) return;
      if (result.status === "SENT") {
        if (!result.cmdId || (command.cmdId && command.cmdId !== result.cmdId)) return;
        command.cmdId = result.cmdId;
      } else if (result.status !== "REJECTED" && (!command.cmdId || command.cmdId !== result.cmdId)) return;
      if (result.status === "APPLIED") {
        if (!sameThresholds(command.thresholds, result.thresholds)) return;
        this.confirmedThresholds = result.thresholds;
        this.thresholdSyncBlocked = false;
      }
      if (result.status === "TIMEOUT") this.thresholdSyncBlocked = true;
    }
    command.status = result.status;
    command.reason = result.reason ?? null;
    command.updatedAt = this.now();
  }
  cancelThresholdRequest() {
    const command = this.thresholdRequest;
    if (command && ["PENDING", "SENT"].includes(this.commandStatus(command))) {
      command.status = "CONNECTION_LOST";
    }
  }
  fresh(topic) {
    const age = this.now() - this.received[topic];
    return this.status === "Connected" && Object.hasOwn(this.values, topic) && age >= 0 && age < FRESHNESS_MS;
  }
  telemetry(topic) {
    const at = this.received[topic];
    return {
      topic,
      value: this.fresh(topic) ? this.values[topic] : null,
      freshness: this.fresh(topic) ? "fresh" : this.status === "Connected" && at != null ? "stale" : "unavailable",
      receivedAt: at == null ? null : new Date(at).toISOString(),
      ageSeconds: at == null ? null : Math.max(0, (this.now() - at) / 1000),
    };
  }
  snapshot(animationSeconds = 0) {
    const t = this.telemetry(APP.telemetry).value;
    const st = this.telemetry(APP.status).value;
    return {
      source: "LIVE", simulationStatus: "live",
      controlMode: t?.mode ?? null,
      autoStrategy: t?.autoStrategy ?? null,
      thresholds: this.confirmedThresholds,
      waterLevel: t?.water ?? null,
      rainEnabled: t?.rain ?? null,
      pumpState: t?.pump ?? null,
      // ONLINE chỉ khi Node-RED còn phát status và báo thiết bị đã PASS + còn keepalive.
      systemStatus: st ? (st.auth === "PASS" && st.online ? "ONLINE" : "OFFLINE") : null,
      auth: st?.auth ?? null,
      pumpOutflow: null, // không có cảm biến lưu lượng
      // Visual pumping only; never a measured flow and never changes waterLevel.
      flowIllustrative: t?.pump === true && t?.water > 0,
      simulationTime: animationSeconds, // đồng hồ hình ảnh, không tích phân nước
    };
  }
  // Trạng thái hiển thị của một yêu cầu: PENDING/SENT quá CONTROL_RESPONSE_MS thành NO_RESPONSE.
  commandStatus(command) {
    const waiting = command.status === "PENDING" || command.status === "SENT";
    return waiting && this.now() - command.updatedAt >= CONTROL_RESPONSE_MS ? "NO_RESPONSE" : command.status;
  }
  // null nếu được phép gửi lệnh, ngược lại mã lý do.
  controlBlocker(cmd = "PUMP_ON", autoStrategy) {
    if (!COMMANDS.includes(cmd)) return "BAD_CMD";
    if (this.status !== "Connected") return "NOT_CONNECTED";
    const st = this.telemetry(APP.status).value;
    if (!st) return "NODE_RED_SILENT";
    if (st.auth !== "PASS") return "NOT_AUTHENTICATED";
    if (!st.online) return "DEVICE_OFFLINE";
    const t = this.telemetry(APP.telemetry).value;
    if (!t) return "NO_TELEMETRY";
    if (cmd === "SET_THRESHOLDS") {
      if (t.mode !== "AUTO") return "MANUAL_MODE";
      if (t.autoStrategy !== "HYSTERESIS") return "NOT_HYSTERESIS";
      if (!t.thresholds) return "UNSUPPORTED_THRESHOLDS";
      if (!validThresholds(autoStrategy)) return "BAD_THRESHOLDS";
    } else if (cmd === "SET_STRATEGY") {
      if (t.mode !== "AUTO") return "MANUAL_MODE";
      if (!STRATEGIES.includes(t.autoStrategy)) return "UNSUPPORTED_STRATEGY";
      if (!STRATEGIES.includes(autoStrategy)) return "BAD_STRATEGY";
    } else if (t.mode !== "MANUAL") return "AUTO_MODE";
    if (this.commands.some(c => ["PENDING", "SENT"].includes(this.commandStatus(c)))) return "BUSY";
    return null;
  }
  sendControl(cmd, autoStrategy) {
    const blocker = this.controlBlocker(cmd, autoStrategy);
    if (blocker) throw new Error(blocker);
    const at = this.now();
    if (this.thresholdRequest && this.commandStatus(this.thresholdRequest) === "NO_RESPONSE") {
      this.thresholdSyncBlocked = true;
    }
    const reqId = `web-${at.toString(36)}-${++this.requestCount}-${Math.random().toString(36).slice(2, 10)}`;
    const fields = cmd === "SET_THRESHOLDS" ? { thresholds: thresholdFields(autoStrategy) }
      : cmd === "SET_STRATEGY" ? { autoStrategy } : {};
    const payload = JSON.stringify({ reqId, cmd, ...fields });
    this.client.publish(APP.controlRequest, payload, { qos: 1, retain: false });
    this.commands.unshift({ reqId, cmd, ...fields, status: "PENDING", reason: null, at, updatedAt: at });
    if (cmd === "SET_THRESHOLDS") this.thresholdRequest = this.commands[0];
    this.commands.length = Math.min(20, this.commands.length);
    this.log(APP.controlRequest, payload);
    return reqId;
  }
  disconnect() {
    this.cancelThresholdRequest();
    this.session++;
    const client = this.client;
    this.client = null;
    if (client) {
      client.removeAllListeners();
      client.end(true);
    }
    this.status = "Disconnected";
    this.values = {};
    this.error = "";
  }
}
