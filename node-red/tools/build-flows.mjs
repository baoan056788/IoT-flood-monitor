// Sinh node-red/flows.json từ node-red/functions/*.js.
// Chạy: npm run build-flows (trong thư mục node-red).
// Sửa logic service ở functions/*.js rồi chạy lại script này. Nếu sửa trực tiếp trong
// editor Node-RED, hãy chép code về functions/*.js để hai nơi không lệch nhau.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
// Gốc topic của nhóm. Node "mqtt in" cần topic cố định nên prefix được ghi thẳng vào đây;
// các function tự suy ra prefix từ msg.topic, nên đổi prefix chỉ cần sửa một chỗ này.
export const TOPIC_PREFIX = "iot-flood-monitor/group03";

export function normalizeFunctionSource(source) {
  return source.replaceAll("\r\n", "\n");
}
function readFunction(file) {
  return normalizeFunctionSource(readFileSync(new URL(file, root), "utf8"));
}
const common = readFunction("functions/_common.js");
export function functionCode(name) {
  const decoder = name === "collect" ? readFunction("../web/src/measurement-contract.js").replace("export function", "function") : "";
  return `${common}\n${decoder}${readFunction(`functions/${name}.js`)}`;
}

const nodes = [];
const BROKER = "mqtt_broker_hivemq";
nodes.push({
  id: BROKER,
  type: "mqtt-broker",
  name: "MQTT broker (MQTT_HOST:MQTT_PORT trong .env)",
  // ${...} được Node-RED thay bằng biến môi trường lúc chạy (xem settings.js và .env).
  broker: "${MQTT_HOST}",
  port: "${MQTT_PORT}",
  clientid: "",
  autoConnect: true,
  usetls: false,
  protocolVersion: "4",
  keepalive: "30",
  cleansession: true,
  autoUnsubscribe: true,
  birthTopic: "", birthQos: "0", birthRetain: "false", birthPayload: "", birthMsg: {},
  closeTopic: "", closeQos: "0", closeRetain: "false", closePayload: "", closeMsg: {},
  willTopic: "", willQos: "0", willRetain: "false", willPayload: "", willMsg: {},
  userProps: "",
  sessionExpiry: "",
});

function tab(id, label, info) {
  nodes.push({ id, type: "tab", label, disabled: false, info });
  let y = 60;
  const row = () => (y += 80);
  const comment = (name, info) => nodes.push({ id: `${id}_note`, type: "comment", z: id, name, info, x: 260, y: 40, wires: [] });
  const mqttOut = { id: `${id}_out`, type: "mqtt out", z: id, name: "publish", topic: "", qos: "", retain: "", respTopic: "", contentType: "", userProps: "", correl: "", expiry: "", broker: BROKER, x: 820, y: 140, wires: [] };
  nodes.push(mqttOut);
  const fn = (key, name, info, y) => {
    nodes.push({
      id: `${id}_${key}`, type: "function", z: id, name, info, func: functionCode(key), outputs: 1,
      timeout: 0, noerr: 0, initialize: "", finalize: "", libs: [{ var: "crypto", module: "crypto" }],
      x: 560, y, wires: [[mqttOut.id]],
    });
    return `${id}_${key}`;
  };
  return {
    comment,
    mqttIn(suffix, qos, key, name, info) {
      const y = row();
      const fid = fn(key, name, info, y);
      nodes.push({
        id: `${id}_in_${key}`, type: "mqtt in", z: id, name: suffix, topic: `${TOPIC_PREFIX}/+/${suffix}`,
        qos: String(qos), datatype: "utf8", broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0,
        x: 230, y, wires: [[fid]],
      });
    },
    every(seconds, key, name, info) {
      const y = row();
      const fid = fn(key, name, info, y);
      nodes.push({
        id: `${id}_tick_${key}`, type: "inject", z: id, name: `mỗi ${seconds} s`, props: [{ p: "payload" }],
        repeat: String(seconds), crontab: "", once: true, onceDelay: "1", topic: "", payload: "", payloadType: "date",
        x: 230, y, wires: [[fid]],
      });
    },
  };
}

const auth = tab("tab_auth", "1. Authentication", "Bước 1b/1c: kiểm tra id/passwd, cấp session key.");
auth.comment("auth/request → kiểm tra → auth/result (PASS + key | FAIL + reason)", "Xem docs/ARCHITECTURE.md mục 3.1.");
auth.mqttIn("auth/request", 1, "auth", "Authentication service", "Vào {id,passwd,fw}; ra auth/result và app/status.");

const collect = tab("tab_collect", "2. Collect", "Bước 2b: nhận dữ liệu cảm biến, kiểm tra key và miền giá trị.");
collect.comment("collect → kiểm tra key + range → app/telemetry", "Xem docs/ARCHITECTURE.md mục 3.2 và 4.");
collect.mqttIn("collect", 0, "collect", "Collect service", "Vào collect; ra app/telemetry hoặc auth/result SESSION_EXPIRED.");
const collectFunction = nodes.find(n => n.id === "tab_collect_collect");
collectFunction.outputs = 2;
collectFunction.wires.push(["live_notifications"]);
nodes.push({id:"live_notifications",type:"function",z:"tab_collect",name:"Telegram LIVE events",func:functionCode("notifications"),outputs:0,
  timeout:0,noerr:0,initialize:"",finalize:"",libs:[],x:820,y:230,wires:[]});

const control = tab("tab_control", "3. Control", "Bước 3a/3d: chuyển yêu cầu của web thành lệnh có key, theo dõi ack.");
control.comment("app/control/request → control → control/ack → app/control/result", "Xem docs/ARCHITECTURE.md mục 3.3 và 4.");
control.mqttIn("app/control/request", 1, "control-request", "Control service (gửi lệnh)", "Vào {reqId,cmd} từ web.");
control.mqttIn("control/ack", 1, "control-ack", "Control service (nhận ack)", "Vào ack từ ESP32.");
control.every(1, "control-timeout", "Control service (timeout ack)", "Báo TIMEOUT khi quá CONTROL_ACK_TIMEOUT_MS.");

const keep = tab("tab_keepalive", "4. Keep_alive", "Bước 4b: theo dõi keepalive/LWT, phát app/status cho web.");
keep.comment("keepalive / LWT → online/offline → app/status", "Xem docs/ARCHITECTURE.md mục 3.4 và 4.");
keep.mqttIn("keepalive", 0, "keepalive", "Keep_alive service", "Vào keepalive hoặc LWT OFFLINE.");
keep.every(5, "keepalive-watchdog", "Keep_alive watchdog", "OFFLINE khi quá KEEPALIVE_TIMEOUT_MS.");
keep.every(5, "status", "Phát app/status", "Nhịp 5 s để web biết Node-RED còn chạy.");

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(new URL("flows.json", root), JSON.stringify(nodes, null, 2) + "\n");
  console.log(`flows.json: ${nodes.length} nodes`);
}
export default nodes;
