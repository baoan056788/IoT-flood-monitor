// Probe chỉ subscribe: nghe mọi topic của nhóm (4 tầng thiết bị + tầng app) trong PROBE_SECONDS
// trên cả TCP và WSS. Không publish gì. Topic công khai không chứng minh người gửi là ESP32 của
// nhóm nếu không đối chiếu với serial của thiết bị.
//
// Biến môi trường:
//   PROBE_SECONDS      thời gian nghe (giây), mặc định 30
//   LIVE_PROBE_OUTPUT  đường dẫn file JSON để lưu kết quả; bỏ trống thì chỉ in ra màn hình
//                      (không ghi đè bằng chứng cũ trong qa/).
import mqtt from 'mqtt';
import { writeFile } from 'node:fs/promises';
import { TOPIC_PREFIX } from '../src/live.js';

const endpoints = ['mqtt://broker.hivemq.com:1883', 'wss://broker.hivemq.com:8884/mqtt'];
const filter = `${TOPIC_PREFIX}/#`;
const seconds = Number(process.env.PROBE_SECONDS) || 30;
// Che giá trị nhạy cảm trước khi lưu log.
const redact = (s) => s.replace(/"(key|passwd)":"[^"]*"/g, '"$1":"<redacted>"');
const results = await Promise.all(endpoints.map(endpoint => new Promise(resolve => {
  const result = { endpoint, startedAt: new Date().toISOString(), filter, events: [], messages: [] };
  const client = mqtt.connect(endpoint, { protocolVersion: 4, clean: true, reconnectPeriod: 0, connectTimeout: 10000 });
  const record = (event, detail) => result.events.push({ at: new Date().toISOString(), event, detail });
  client.on('connect', () => {
    record('connected');
    client.subscribe(filter, { qos: 1 }, (error, granted) => record('suback', error?.message ?? granted));
  });
  client.on('error', e => record('error', e.message));
  client.on('close', () => record('closed'));
  client.on('message', (topic, payload, packet) => {
    if (result.messages.length < 500) result.messages.push({ at: new Date().toISOString(), topic, payload: redact(payload.toString().slice(0, 512)), retained: packet.retain, qos: packet.qos });
  });
  setTimeout(() => {
    client.end(true);
    result.endedAt = new Date().toISOString();
    resolve(result);
  }, seconds * 1000);
})));
if (process.env.LIVE_PROBE_OUTPUT) await writeFile(process.env.LIVE_PROBE_OUTPUT, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
