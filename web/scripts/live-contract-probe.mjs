// Read-only broker audit. Never publishes, and does not identify a public-topic
// sender as this project's ESP32 without a correlated device/serial trace.
import mqtt from 'mqtt';
import { writeFile } from 'node:fs/promises';
const endpoints = ['mqtt://broker.hivemq.com:1883', 'wss://broker.hivemq.com:8884/mqtt'];
const roots = ['basement', 'iot-flood-monitor/group03/esp32-01'];
const suffixes = ['sensor/water', 'sensor/rain', 'pump/state', 'system/status'];
const topics = roots.flatMap(root => suffixes.map(s => `${root}/${s}`));
const results = await Promise.all(endpoints.map(endpoint => new Promise(resolve => {
  const result = { endpoint, startedAt: new Date().toISOString(), topics, events: [], messages: [] };
  const client = mqtt.connect(endpoint, { protocolVersion: 4, clean: true, reconnectPeriod: 0, connectTimeout: 10000 });
  const record = (event, detail) => result.events.push({ at: new Date().toISOString(), event, detail });
  client.on('connect', () => {
    record('connected');
    client.subscribe(topics, { qos: 0 }, (error, granted) => record('suback', error?.message ?? granted));
  });
  client.on('error', e => record('error', e.message));
  client.on('close', () => record('closed'));
  client.on('message', (topic, payload, packet) => {
    if (result.messages.length < 200) result.messages.push({ at: new Date().toISOString(), topic, payload: payload.toString().slice(0, 256), retained: packet.retain, qos: packet.qos });
  });
  setTimeout(() => {
    client.end(true);
    result.endedAt = new Date().toISOString();
    resolve(result);
  }, 30000);
})));
// Keep original acceptance evidence intact when collecting a new team run.
const output = process.env.LIVE_PROBE_OUTPUT || new URL('../qa/live-01/broker-probe.json', import.meta.url);
await writeFile(output, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
