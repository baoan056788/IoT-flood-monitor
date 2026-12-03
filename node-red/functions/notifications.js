// Internal validated Collect wire only; never subscribe to DEMO/app topic for sending.
const email = global.get("email");
const telegram = global.get("telegram");
if (email) email.observe(msg.payload);
if (telegram) telegram.observe(msg.payload);
const result = email?.status();
node.status({fill:result?.configured?"blue":"grey",shape:"dot",text:`Email ${result?.lastResult??"UNAVAILABLE"} sent=${result?.sent??0} failed=${result?.failed??0}`});
return null;
