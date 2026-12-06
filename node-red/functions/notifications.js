// Only the internal, authenticated Collect output reaches this function.
const telegram = global.get("telegram");
if (!telegram) return null;
const sample = msg.payload;
telegram.observe(sample, () => {
  const device = devices()[sample?.deviceId];
  return device?.auth === "PASS" && device.online &&
    Date.now() - device.lastSeen < KEEPALIVE_TIMEOUT_MS &&
    device.notificationSession === sample.session;
});
const status = telegram.status();
node.status({fill:status.transportConfigured?"blue":"grey",shape:"dot",
  text:`Telegram ${status.deliveryState} · ${status.lastResult} · sent=${status.sent}`});
return null;
