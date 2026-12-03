// Internal Collect wire only. Never subscribe directly to app/telemetry for alerts.
const telegram = global.get("telegram");
if (!telegram) { node.status({fill:"grey",shape:"ring",text:"Telegram unavailable"}); return null; }
telegram.observe(msg.payload);
const result = telegram.status();
node.status({fill:result.configured?"blue":"grey",shape:"dot",text:`${result.lastResult} sent=${result.sent} failed=${result.failed}`});
return null;
