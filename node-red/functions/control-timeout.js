// Control service — chạy mỗi 1 s: lệnh nào quá CONTROL_ACK_TIMEOUT_MS chưa có ack thì báo TIMEOUT.
const all = devices();
const msgs = [];
for (const dev of Object.values(all)) {
  for (const [cmdId, pending] of Object.entries(dev.pending)) {
    if (now - pending.at < CONTROL_ACK_TIMEOUT_MS) continue;
    delete dev.pending[cmdId];
    msgs.push(out(`${dev.base}/app/control/result`, { reqId: pending.reqId, cmdId, status: "TIMEOUT" }, 1));
  }
}
save(all);
return msgs.length ? [msgs] : null;
