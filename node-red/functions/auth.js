// Authentication service — bước (1b) nhận auth/request, (1c) trả auth/result.
// Vào: topic "{prefix}/{id}/auth/request", payload {id, passwd, fw}.
// Ra : "{prefix}/{id}/auth/result" {id, result, key | reason} (QoS 1) và app/status.
const { id, base } = topicParts(msg.topic, 2);
const all = devices();
const p = parse(msg);
const reply = (body) => out(`${base}/auth/result`, { id, ...body }, 1);
// Mật khẩu đúng của thiết bị, đặt trong node-red/.env (DEVICE_PASSWD).
const expectedPasswd = env.get("DEVICE_PASSWD");

let reason = null;
if (!p) reason = "BAD_PAYLOAD";
else if (id !== DEVICE_ID || p.id !== id) reason = "UNKNOWN_DEVICE";
else if (!expectedPasswd || typeof p.passwd !== "string" || p.passwd !== expectedPasswd) reason = "BAD_CREDENTIALS";

if (reason) {
  node.warn(`auth FAIL ${id}: ${reason}`);
  // Không tạo bản ghi cho id lạ, tránh người ngoài làm đầy bộ nhớ bằng id ngẫu nhiên.
  if (id !== DEVICE_ID) return [[reply({ result: "FAIL", reason })]];
  const dev = deviceOf(all, id, base);
  dev.auth = "FAIL";
  dev.key = null;
  dev.pending = {};
  dev.rejected++;
  save(all);
  node.status({ fill: "red", shape: "ring", text: `${id} FAIL ${reason}` });
  return [[reply({ result: "FAIL", reason }), statusMsg(dev)]];
}

const dev = deviceOf(all, id, base);
dev.auth = "PASS";
dev.autoStrategy = null;
dev.thresholds = null;
dev.mode = null;
dev.key = crypto.randomUUID(); // key mới cho mỗi phiên
dev.notificationSession = crypto.randomUUID(); // internal alert dedup id; never the session key
dev.fw = typeof p.fw === "string" ? p.fw.slice(0, 32) : null;
dev.pending = {}; // lệnh của phiên cũ không còn ack được
save(all);
node.status({ fill: "green", shape: "dot", text: `${id} PASS` });
return [[reply({ result: "PASS", key: dev.key }), statusMsg(dev)]];
