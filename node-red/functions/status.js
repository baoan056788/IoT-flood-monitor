// Gửi app/status của mọi thiết bị mỗi 5 s. Web dựa vào nhịp này để biết Node-RED còn chạy:
// quá 10 s không có app/status thì web báo Node-RED mất kết nối.
const all = devices();
const history = global.get("history");
for (const dev of Object.values(all)) {
  if (dev.fw && !/EMULATED|SIMULATED|FIXTURE/i.test(dev.fw)) history?.connection(dev.id, now,
    dev.auth === "PASS" && dev.online && now - dev.lastSeen < KEEPALIVE_TIMEOUT_MS);
}
const msgs = Object.values(all).map(statusMsg);
return msgs.length ? [msgs] : null;
