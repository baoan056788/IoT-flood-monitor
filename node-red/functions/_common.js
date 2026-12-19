// ===== Phần dùng chung =====
// tools/build-flows.mjs chèn đoạn này vào đầu mọi function node.
// Biến có sẵn trong function node của Node-RED: msg, node, global, env.
// `crypto` là module Node.js được khai báo trong "libs" của từng function node.

// Quá thời gian này (ms) không có keepalive hợp lệ thì coi thiết bị OFFLINE.
// Mặc định 30000 = 3 chu kỳ keepalive 10 s của firmware, chịu được mất 2 gói liên tiếp.
const KEEPALIVE_TIMEOUT_MS = Number(env.get("KEEPALIVE_TIMEOUT_MS")) || 30000;
// Quá thời gian này (ms) sau khi gửi lệnh control mà ESP32 chưa ack thì báo TIMEOUT cho web.
const CONTROL_ACK_TIMEOUT_MS = Number(env.get("CONTROL_ACK_TIMEOUT_MS")) || 5000;
// Khoảng cách tối thiểu (ms) giữa hai lần báo SESSION_EXPIRED cho cùng một thiết bị,
// tránh trả lời dồn dập khi thiết bị gửi collect mỗi 2 s bằng key cũ.
const EXPIRED_NOTICE_GAP_MS = 5000;
// Mã thiết bị được phép đăng nhập (cấu hình trong node-red/.env).
const DEVICE_ID = env.get("DEVICE_ID");

const now = Date.now();
const isStrategy = strategy => strategy === "HYSTERESIS" || strategy === "DRAIN";
const validThresholds = pair => Boolean(pair && Number.isInteger(pair.pumpOffThreshold)
  && Number.isInteger(pair.pumpOnThreshold) && pair.pumpOffThreshold >= 25
  && pair.pumpOnThreshold - pair.pumpOffThreshold >= 10 && pair.pumpOnThreshold <= 90);
const iso = (t) => (t == null ? null : new Date(t).toISOString());

// Trạng thái tất cả thiết bị nằm trong global context (bộ nhớ RAM của Node-RED,
// mất khi Node-RED khởi động lại). Mỗi phần tử:
//   id        mã thiết bị
//   base      "TOPIC_PREFIX/{id}", để ghép topic trả lời
//   auth      "NONE" | "PASS" | "FAIL"  kết quả auth gần nhất
//   key       session key hiện tại (chỉ có khi PASS)
//   online    true khi keepalive còn trong hạn
//   lastSeen  ms epoch của keepalive hợp lệ gần nhất
//   since     ms epoch lần cuối `online` đổi giá trị
//   mode      "AUTO" | "MANUAL" thấy trong collect gần nhất
//   fw        phiên bản firmware khai khi auth
//   rejected  số tin thiết bị bị bỏ
//   pending   { cmdId: { reqId, at } } các lệnh control đang chờ ack
//   lastExpiredNotice  ms epoch lần cuối gửi SESSION_EXPIRED
function devices() {
  return global.get("devices") || {};
}
function save(all) {
  global.set("devices", all);
}
function deviceOf(all, id, base) {
  if (!all[id]) {
    all[id] = {
      id, base, auth: "NONE", key: null, online: false, lastSeen: null, since: now,
      mode: null, autoStrategy: null, thresholds: null, fw: null, rejected: 0, pending: {}, lastExpiredNotice: 0,
    };
  }
  if (base) all[id].base = base;
  return all[id];
}
// Thiết bị đã biết, hoặc thiết bị được cấu hình (tạo mới sau khi Node-RED khởi động lại).
function knownDevice(all, id, base) {
  return id === DEVICE_ID ? deviceOf(all, id, base) : all[id] || null;
}
// Tách "{prefix}/{id}/<đuôi gồm tailLength segment>" thành id và base = "{prefix}/{id}".
function topicParts(topic, tailLength) {
  const parts = String(topic).split("/");
  return { id: parts[parts.length - tailLength - 1], base: parts.slice(0, -tailLength).join("/") };
}
// Payload JSON object hợp lệ và không retained, ngược lại null.
function parse(msg) {
  if (msg.retain) return null;
  try {
    const p = typeof msg.payload === "string" ? JSON.parse(msg.payload) : msg.payload;
    return p && typeof p === "object" && !Array.isArray(p) ? p : null;
  } catch {
    return null;
  }
}
// Tin gửi ra node "mqtt out": topic, payload (object được tự chuyển thành JSON), QoS, không retained.
function out(topic, payload, qos = 0) {
  return { topic, payload, qos, retain: false };
}
function statusMsg(dev) {
  return out(`${dev.base}/app/status`, {
    auth: dev.auth, online: dev.online, lastSeen: iso(dev.lastSeen), since: iso(dev.since),
    mode: dev.mode, fw: dev.fw, rejected: dev.rejected, at: iso(now),
  });
}
// Thiết bị dùng key không hợp lệ: báo FAIL SESSION_EXPIRED để nó auth lại (giới hạn tần suất).
function expiredNotice(dev) {
  if (now - dev.lastExpiredNotice < EXPIRED_NOTICE_GAP_MS) return null;
  dev.lastExpiredNotice = now;
  return out(`${dev.base}/auth/result`, { id: dev.id, result: "FAIL", reason: "SESSION_EXPIRED" }, 1);
}
function validKey(dev, p) {
  return dev.auth === "PASS" && typeof p.key === "string" && p.key === dev.key;
}
// ===== Hết phần dùng chung =====
