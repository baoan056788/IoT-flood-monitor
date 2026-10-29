import mqtt from "mqtt";
export const TOPICS = [
  "basement/sensor/water",
  "basement/sensor/rain",
  "basement/pump/state",
  "basement/system/status",
];
export class LiveAdapter {
  constructor() {
    this.status = "Disconnected";
    this.values = {};
    this.events = [];
    this.received = {};
  }
  connect(url) {
    this.disconnect();
    if (!/^wss?:\/\//.test(url))
      throw new Error(
        "Cần endpoint WebSocket ws:// hoặc wss:// đã xác minh. Port 1883 không dùng được trong browser.",
      );
    this.status = "Connecting";
    this.client = mqtt.connect(url, {
      connectTimeout: 8000,
      reconnectPeriod: 0,
    });
    this.client.on("connect", () => {
      this.status = "Connected";
      this.client.subscribe(TOPICS, (error) => {
        if (error) this.status = "Subscribe failed";
      });
    });
    this.client.on("error", () => {
      this.status = "Connection failed";
    });
    this.client.on("close", () => {
      this.status = "Disconnected";
    });
    this.client.on("message", (topic, data) => {
      const payload = data.toString();
      if (!TOPICS.includes(topic)) return;
      if (
        topic === TOPICS[0] &&
        (!Number.isFinite(Number(payload)) ||
          Number(payload) < 0 ||
          Number(payload) > 100)
      )
        return;
      this.values[topic] = payload;
      this.received[topic] = Date.now();
      this.events.unshift({
        time: new Date().toLocaleTimeString(),
        topic,
        payload,
      });
      this.events.length = Math.min(100, this.events.length);
    });
  }
  fresh(topic) {
    return (
      this.status === "Connected" &&
      Date.now() - (this.received[topic] || 0) < 10000
    );
  }
  disconnect() {
    if (this.client) {
      this.client.removeAllListeners();
      this.client.end(true);
      this.client = null;
    }
    this.status = "Disconnected";
    this.values = {};
    this.received = {};
  }
}

