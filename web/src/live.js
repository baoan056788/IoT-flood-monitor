import mqtt from "mqtt";

// Verified against src/main.cpp: do not alias or merge unverified namespaces.
export const TOPICS = Object.freeze([
  "basement/sensor/water", "basement/sensor/rain",
  "basement/pump/state", "basement/system/status",
]);
export const FRESHNESS_MS = 10000;
export function parseTelemetry(topic, payload) {
  if (topic === TOPICS[0]) {
    if (!/^\d+(?:\.\d+)?$/.test(payload)) return null;
    const value = Number(payload);
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  }
  if (topic === TOPICS[1]) return payload === "1" ? true : payload === "0" ? false : null;
  if (topic === TOPICS[2]) return payload === "ON" ? true : payload === "OFF" ? false : null;
  if (topic === TOPICS[3]) return payload === "ONLINE" ? payload : null;
  return null;
}
export class LiveAdapter {
  constructor({ connect = mqtt.connect, now = Date.now } = {}) {
    this.connectClient = connect;
    this.now = now;
    this.status = "Disconnected";
    this.error = "";
    this.values = {};
    this.received = {};
    this.events = [];
    this.history = [];
    this.rejected = 0;
    this.session = 0;
  }
  clearTelemetry() {
    this.values = {};
    this.received = {};
    this.history = [];
  }
  connect(url) {
    let endpoint;
    try { endpoint = new URL(url); } catch { /* report the same actionable error */ }
    if (!endpoint || !["ws:", "wss:"].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.hash) {
      throw new Error("Cần endpoint WebSocket ws:// hoặc wss:// đã xác minh. Port 1883 không dùng được trong browser.");
    }
    this.disconnect();
    this.clearTelemetry();
    this.events = [];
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
      // Keep receipt metadata for last-seen display, never expose cached values.
      this.values = {};
    };
    client.on("connect", () => {
      if (!current()) return;
      this.clearTelemetry();
      this.status = "Subscribing";
      this.error = "";
      const attempt = ++subscription;
      client.subscribe(TOPICS, { qos: 0 }, (error, granted) => {
        if (!current() || attempt !== subscription || this.status !== "Subscribing") return;
        if (error || !TOPICS.every(topic => granted?.some(g => g.topic === topic && g.qos === 0))) {
          unavailable("Subscribe failed");
          this.error = error?.message || "Broker không chấp nhận đủ 4 topic QoS 0.";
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
      // Firmware is non-retained and lacks device timestamps. A retained value
      // may be arbitrarily old, so receiving it is not proof of fresh telemetry.
      if (packet.retain || parseTelemetry(topic, payload) === null) {
        this.rejected++;
        return;
      }
      const at = this.now();
      this.values[topic] = payload;
      this.received[topic] = at;
      this.events.unshift({ time: new Date(at).toLocaleTimeString(), timestamp: new Date(at).toISOString(), topic, payload });
      this.events.length = Math.min(100, this.events.length);
      if (topic === TOPICS[0]) {
        this.history.push({ time: at / 1000, level: Number(payload) });
        if (this.history.length > 600) this.history.shift();
      }
    });
  }
  fresh(topic) {
    const age = this.now() - this.received[topic];
    return this.status === "Connected" && Object.hasOwn(this.values, topic) && age >= 0 && age < FRESHNESS_MS;
  }
  telemetry(topic) {
    const at = this.received[topic];
    return {
      topic,
      value: this.fresh(topic) ? parseTelemetry(topic, this.values[topic]) : null,
      freshness: this.fresh(topic) ? "fresh" : this.status === "Connected" && at != null ? "stale" : "unavailable",
      receivedAt: at == null ? null : new Date(at).toISOString(),
      ageSeconds: at == null ? null : Math.max(0, (this.now() - at) / 1000),
    };
  }
  snapshot(animationSeconds = 0) {
    return {
      source: "LIVE", controlMode: null, simulationStatus: "live",
      waterLevel: this.telemetry(TOPICS[0]).value,
      rainEnabled: this.telemetry(TOPICS[1]).value,
      pumpState: this.telemetry(TOPICS[2]).value,
      systemStatus: this.telemetry(TOPICS[3]).value,
      pumpOutflow: null, // Contract has no flow sensor.
      simulationTime: animationSeconds, // Visual clock only; no water integration.
    };
  }
  disconnect() {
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
