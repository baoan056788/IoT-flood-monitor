// Control service — chạy mỗi 1 s: lệnh nào quá CONTROL_ACK_TIMEOUT_MS chưa có ack thì báo TIMEOUT.
const all = devices();
const msgs = [];
for (const dev of Object.values(all)) {
  for (const [cmdId, pending] of Object.entries(dev.pending)) {
    if (now - pending.at < CONTROL_ACK_TIMEOUT_MS) continue;
    delete dev.pending[cmdId];
    const result = { reqId: pending.reqId, cmdId, status: "TIMEOUT" };
    if (dev.fw && !/EMULATED|SIMULATED|FIXTURE/i.test(dev.fw)) global.get("history")?.control(dev.id, now, pending.cmd, result);
    msgs.push(out(`${dev.base}/app/control/result`, result, 1));
  }
}
save(all);
return msgs.length ? [msgs] : null;
