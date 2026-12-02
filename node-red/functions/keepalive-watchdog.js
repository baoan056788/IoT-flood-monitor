// Keep_alive service — chạy mỗi 5 s: thiết bị quá KEEPALIVE_TIMEOUT_MS không keepalive thì OFFLINE.
const all = devices();
const msgs = [];
for (const dev of Object.values(all)) {
  if (!dev.online) continue;
  if (dev.lastSeen != null && now - dev.lastSeen <= KEEPALIVE_TIMEOUT_MS) continue;
  dev.online = false;
  dev.since = now;
  msgs.push(statusMsg(dev));
  node.warn(`keepalive timeout ${dev.id}`);
}
save(all);
return msgs.length ? [msgs] : null;
