// Keep_alive service — bước (4b): nhận keepalive hoặc LWT, cập nhật online/offline.
// Vào: "{prefix}/{id}/keepalive" {id, key, uptime}, hoặc LWT {id, status: "OFFLINE"} do broker gửi.
// Ra : app/status khi trạng thái online đổi; auth/result FAIL SESSION_EXPIRED khi key sai.
const { id, base } = topicParts(msg.topic, 1);
const all = devices();
const dev = knownDevice(all, id, base);
if (!dev) return null;
const p = parse(msg);

// LWT không có key vì được đăng ký trước khi auth.
if (p && p.status === "OFFLINE" && p.key === undefined) {
  if (dev.online) {
    dev.online = false;
    dev.since = now;
  }
  save(all);
  node.status({ fill: "red", shape: "ring", text: `${id} OFFLINE (LWT)` });
  return [[statusMsg(dev)]];
}

if (!p || !validKey(dev, p) || p.id !== id) {
  dev.rejected++;
  const notice = p ? expiredNotice(dev) : null;
  save(all);
  return notice ? [[notice]] : null;
}

dev.lastSeen = now;
const changed = !dev.online;
if (changed) {
  dev.online = true;
  dev.since = now;
}
save(all);
node.status({ fill: "green", shape: "dot", text: `${id} ONLINE` });
return changed ? [[statusMsg(dev)]] : null;
