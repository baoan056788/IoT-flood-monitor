// Cấu hình Node-RED của project. Chạy bằng: npm start  (= node-red -u . -s settings.js)
const fs = require("fs");
const path = require("path");

// Nạp node-red/.env (dạng KEY=VALUE) vào biến môi trường.
// Biến đã đặt sẵn trong shell được ưu tiên hơn giá trị trong file.
(function loadEnv() {
  const file = path.join(__dirname, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
})();

// Giá trị mặc định khi .env không khai báo. Ý nghĩa từng biến: xem .env.example.
const defaults = {
  MQTT_HOST: "broker.hivemq.com",
  MQTT_PORT: "1883",
  DEVICE_ID: "esp32-01",
  // Trùng DEVICE_PASSWD trong include/secrets.example.h để demo chạy ngay sau khi clone.
  // Đây là mật khẩu công khai; đổi ở cả hai nơi nếu muốn riêng.
  DEVICE_PASSWD: "flood-demo-2026",
  KEEPALIVE_TIMEOUT_MS: "30000",
  CONTROL_ACK_TIMEOUT_MS: "5000",
};
for (const [key, value] of Object.entries(defaults)) {
  if (!process.env[key]) process.env[key] = value;
}

const notificationSettings = require("./services/telegram-settings.cjs").createTelegramSettings({
  file: process.env.NODE_RED_TELEGRAM_SETTINGS_FILE || path.join(__dirname, ".runtime", "telegram-settings.json"),
  enabled: process.env.TELEGRAM_ENABLED === "true",
  demoEnabled: process.env.TELEGRAM_DEMO_ENABLED === "true",
});
const telegram = require("./services/telegram.cjs").createTelegramService({
  store: notificationSettings,
  token: process.env.TELEGRAM_BOT_TOKEN || "",
  chatId: process.env.TELEGRAM_CHAT_ID || "",
  username: process.env.TELEGRAM_BOT_USERNAME || "",
  deviceId: process.env.DEVICE_ID,
});
const notificationApi = require("./services/telegram-api.cjs").createTelegramApi({
  store: notificationSettings, telegram, port: Number(process.env.NODE_RED_PORT) || 1880,
});

module.exports = {
  functionGlobalContext: { telegram },
  httpAdminMiddleware(req, res, next) {
    if (String(req.url).startsWith("/api/notifications/")) return notificationApi(req, res, next);
    if (req.method === "GET" && req.path === "/qa/telegram-status") {
      res.setHeader("Cache-Control", "no-store");
      return res.json(telegram.status());
    }
    next();
  },
  // Địa chỉ/cổng của editor Node-RED. 127.0.0.1 = chỉ máy này truy cập được.
  uiHost: process.env.NODE_RED_HOST || "127.0.0.1",
  uiPort: Number(process.env.NODE_RED_PORT) || 1880,
  // File flow được commit vào Git (sinh bởi tools/build-flows.mjs).
  flowFile: process.env.NODE_RED_FLOW_FILE || "flows.json",
  flowFilePretty: true,
  // Khóa mã hóa flows_cred.json. Flow này không lưu credential nên để false.
  credentialSecret: process.env.NODE_RED_CREDENTIAL_SECRET || false,
  // Cho phép function node khai báo module trong "libs" (ở đây chỉ dùng module có sẵn "crypto").
  functionExternalModules: true,
  // Global context lưu trong RAM: trạng thái thiết bị mất khi khởi động lại,
  // thiết bị sẽ được báo SESSION_EXPIRED và tự auth lại.
  contextStorage: { default: { module: "memory" } },
  editorTheme: { projects: { enabled: false }, tours: false },
  logging: { console: { level: "info", metrics: false, audit: false } },
};
