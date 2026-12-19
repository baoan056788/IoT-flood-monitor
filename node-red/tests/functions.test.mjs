// Kiểm thử logic 4 service bằng cách chạy code function node với msg/global/env giả.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import nodes, { functionCode, TOPIC_PREFIX, normalizeFunctionSource } from "../tools/build-flows.mjs";

const BASE = `${TOPIC_PREFIX}/esp32-01`;

test("LF/CRLF checkouts generate identical function strings and executable service code", () => {
  for (const file of ["_common", "auth", "collect", "control-request", "control-ack", "status"]) {
    const lf = readFileSync(new URL(`../functions/${file}.js`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
    assert.equal(normalizeFunctionSource(lf.replaceAll("\n", "\r\n")), normalizeFunctionSource(lf));
  }
  assert.doesNotThrow(() => new Function("msg", "node", "global", "env", "crypto", functionCode("auth")));
});

function runtime(envOverrides = {}) {
  const store = {};
  let clock = 1_000_000;
  const env = { DEVICE_ID: "esp32-01", DEVICE_PASSWD: "secret", KEEPALIVE_TIMEOUT_MS: "30000", CONTROL_ACK_TIMEOUT_MS: "5000", ...envOverrides };
  const ctx = {
    global: { get: (k) => store[k], set: (k, v) => { store[k] = v; } },
    env: { get: (k) => env[k] },
    node: { warn() {}, status() {} },
  };
  const realNow = Date.now;
  const outputs = (name, msg = {}) => {
    Date.now = () => clock;
    try {
      const fn = new Function("msg", "node", "global", "env", "crypto", functionCode(name));
      return fn(msg, ctx.node, ctx.global, ctx.env, crypto);
    } finally {
      Date.now = realNow;
    }
  };
  const run = (name, msg = {}) => outputs(name, msg)?.[0] || [];
  const send = (suffix, name, payload, extra = {}) =>
    run(name, { topic: `${BASE}/${suffix}`, payload: typeof payload === "string" ? payload : JSON.stringify(payload), ...extra });
  return { run, outputs, send, store, advance: (ms) => (clock += ms) };
}
const find = (msgs, suffix) => msgs.find((m) => m.topic.endsWith(suffix));
const reading = (key, extra = {}) => ({ id: "esp32-01", key, seq: 1, water: 72.5, rain: true, pump: true, mode: "MANUAL", rssi: -55, uptime: 30, ...extra });

function online(rt) {
  const res = find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "secret", fw: "2.0.0" }), "auth/result");
  const key = res.payload.key;
  rt.send("keepalive", "keepalive", { id: "esp32-01", key, uptime: 10 });
  rt.send("collect", "collect", reading(key));
  return key;
}

test("auth: đúng mật khẩu → PASS kèm key mới mỗi lần, QoS 1, không retained", () => {
  const rt = runtime();
  const first = rt.send("auth/request", "auth", { id: "esp32-01", passwd: "secret", fw: "2.0.0" });
  const res = find(first, "auth/result");
  assert.equal(res.payload.result, "PASS");
  assert.match(res.payload.key, /^[0-9a-f-]{36}$/);
  assert.equal(res.qos, 1);
  assert.equal(res.retain, false);
  assert.equal(find(first, "app/status").payload.auth, "PASS");
  const again = find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "secret" }), "auth/result");
  assert.notEqual(again.payload.key, res.payload.key);
});

test("auth: sai mật khẩu, id lạ, JSON hỏng, retained → FAIL không có key", () => {
  const rt = runtime();
  assert.equal(find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "x" }), "auth/result").payload.reason, "BAD_CREDENTIALS");
  assert.equal(rt.store.devices["esp32-01"].auth, "FAIL");
  const other = rt.run("auth", { topic: `${TOPIC_PREFIX}/esp32-99/auth/request`, payload: JSON.stringify({ id: "esp32-99", passwd: "secret" }) });
  assert.equal(other[0].payload.reason, "UNKNOWN_DEVICE");
  assert.equal(rt.store.devices["esp32-99"], undefined);
  assert.equal(find(rt.send("auth/request", "auth", "{bad"), "auth/result").payload.reason, "BAD_PAYLOAD");
  assert.equal(find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "secret" }, { retain: true }), "auth/result").payload.reason, "BAD_PAYLOAD");
  for (const msg of rt.send("auth/request", "auth", { id: "esp32-01", passwd: "x" })) assert.equal(msg.payload.key, undefined);
});

test("auth: thiếu DEVICE_PASSWD thì không ai PASS", () => {
  const rt = runtime({ DEVICE_PASSWD: "" });
  assert.equal(find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "" }), "auth/result").payload.result, "FAIL");
});

test("collect: đúng key → app/telemetry không chứa key", () => {
  const rt = runtime();
  const key = online(rt);
  const [msg] = rt.send("collect", "collect", reading(key, { water: 0, rain: false, pump: false, mode: "AUTO" }));
  assert.equal(msg.topic, `${BASE}/app/telemetry`);
  assert.deepEqual({ ...msg.payload, receivedAt: undefined }, { seq: 1, water: 0, rain: false, pump: false, mode: "AUTO", rssi: -55, uptime: 30, receivedAt: undefined });
  assert.equal(msg.payload.key, undefined);
  assert.equal(rt.store.devices["esp32-01"].mode, "AUTO");
});

test("collect: sai key → SESSION_EXPIRED (giới hạn tần suất), sai miền giá trị → bỏ", () => {
  const rt = runtime();
  const key = online(rt);
  const before = rt.store.devices["esp32-01"].rejected;
  const [notice] = rt.send("collect", "collect", reading("old-key"));
  assert.equal(notice.topic, `${BASE}/auth/result`);
  assert.equal(notice.payload.reason, "SESSION_EXPIRED");
  assert.deepEqual(rt.send("collect", "collect", reading("old-key")), []);
  rt.advance(5000);
  assert.equal(rt.send("collect", "collect", reading("old-key")).length, 1);
  for (const bad of [{ water: 100.5 }, { water: -1 }, { water: "50" }, { rain: 1 }, { pump: "ON" }, { mode: "auto" }, { seq: 1.5 }, { rssi: null }, { uptime: -1 }, { id: "esp32-02" }]) {
    assert.deepEqual(rt.send("collect", "collect", reading(key, bad)), [], JSON.stringify(bad));
  }
  assert.deepEqual(rt.send("collect", "collect", reading(key), { retain: true }), []);
  assert.equal(rt.store.devices["esp32-01"].rejected, before + 14);
});

test("collect: sau khi Node-RED khởi động lại (mất global), thiết bị cấu hình được báo auth lại", () => {
  const rt = runtime();
  const [notice] = rt.send("collect", "collect", reading("key-from-before-restart"));
  assert.equal(notice.payload.reason, "SESSION_EXPIRED");
  const stranger = rt.run("collect", { topic: `${TOPIC_PREFIX}/esp32-99/collect`, payload: JSON.stringify(reading("k", { id: "esp32-99" })) });
  assert.deepEqual(stranger, []);
});

test("keep_alive: keepalive → ONLINE, quá 30 s → OFFLINE, LWT → OFFLINE ngay", () => {
  const rt = runtime();
  const key = find(rt.send("auth/request", "auth", { id: "esp32-01", passwd: "secret" }), "auth/result").payload.key;
  const [status] = rt.send("keepalive", "keepalive", { id: "esp32-01", key, uptime: 10 });
  assert.equal(status.payload.online, true);
  assert.deepEqual(rt.send("keepalive", "keepalive", { id: "esp32-01", key, uptime: 20 }), []);
  rt.advance(30000);
  assert.deepEqual(rt.run("keepalive-watchdog"), []);
  rt.advance(1);
  const [timeout] = rt.run("keepalive-watchdog");
  assert.equal(timeout.payload.online, false);
  rt.send("keepalive", "keepalive", { id: "esp32-01", key, uptime: 50 });
  const [lwt] = rt.send("keepalive", "keepalive", { id: "esp32-01", status: "OFFLINE" });
  assert.equal(lwt.payload.online, false);
  const [bad] = rt.send("keepalive", "keepalive", { id: "esp32-01", key: "wrong", uptime: 1 });
  assert.equal(bad.payload.reason, "SESSION_EXPIRED");
  assert.equal(rt.store.devices["esp32-01"].online, false);
});

test("control: chỉ gửi khi PASS + ONLINE + MANUAL; ack → APPLIED/IGNORED; không ack → TIMEOUT", () => {
  const rt = runtime();
  const req = (reqId, cmd = "PUMP_ON") => rt.send("app/control/request", "control-request", { reqId, cmd });
  assert.equal(req("r0")[0].payload.reason, "NOT_AUTHENTICATED");
  const key = online(rt);
  assert.equal(req("bad", "FLOOD")[0].payload.reason, "BAD_CMD");
  assert.equal(rt.send("app/control/request", "control-request", { cmd: "PUMP_ON" })[0].payload.reason, "BAD_PAYLOAD");

  const sent = req("r1");
  const cmd = find(sent, "/control");
  assert.deepEqual({ ...cmd.payload, cmdId: undefined }, { key, cmdId: undefined, cmd: "PUMP_ON" });
  assert.equal(cmd.qos, 1);
  const result = find(sent, "app/control/result").payload;
  assert.equal(result.status, "SENT");

  assert.deepEqual(rt.send("control/ack", "control-ack", { id: "esp32-01", key: "wrong", cmdId: result.cmdId, applied: true, pump: true }), []);
  const [applied] = rt.send("control/ack", "control-ack", { id: "esp32-01", key, cmdId: result.cmdId, applied: true, pump: true });
  assert.deepEqual(applied.payload, { reqId: "r1", cmdId: result.cmdId, status: "APPLIED" });
  assert.deepEqual(rt.send("control/ack", "control-ack", { id: "esp32-01", key, cmdId: result.cmdId, applied: true }), []);

  const second = find(req("r2", "PUMP_OFF"), "app/control/result").payload;
  const [ignored] = rt.send("control/ack", "control-ack", { id: "esp32-01", key, cmdId: second.cmdId, applied: false, pump: true, reason: "AUTO_MODE" });
  assert.deepEqual(ignored.payload, { reqId: "r2", cmdId: second.cmdId, status: "IGNORED", reason: "AUTO_MODE" });

  req("r3");
  rt.advance(4999);
  assert.deepEqual(rt.run("control-timeout"), []);
  rt.advance(1);
  const [timeout] = rt.run("control-timeout");
  assert.equal(timeout.payload.reqId, "r3");
  assert.equal(timeout.payload.status, "TIMEOUT");

  rt.send("collect", "collect", reading(key, { mode: "AUTO" }));
  assert.equal(req("r4")[0].payload.reason, "AUTO_MODE");
  rt.store.devices["esp32-01"].online = false;
  assert.equal(req("r5")[0].payload.reason, "DEVICE_OFFLINE");
});

test("status: phát app/status cho mọi thiết bị đã biết", () => {
  const rt = runtime();
  assert.deepEqual(rt.run("status"), []);
  online(rt);
  const [status] = rt.run("status");
  assert.equal(status.topic, `${BASE}/app/status`);
  assert.equal(status.payload.auth, "PASS");
  assert.equal(status.payload.online, true);
  assert.equal(status.payload.mode, "MANUAL");
  assert.equal(status.payload.fw, "2.0.0");
  assert.ok(status.payload.at);
});

test("flows.json đã được sinh lại từ functions/*.js", () => {
  const committed = JSON.parse(readFileSync(new URL("../flows.json", import.meta.url), "utf8"));
  assert.deepEqual(committed, JSON.parse(JSON.stringify(nodes)), "chạy npm run build-flows");
  const topics = committed.filter((n) => n.type === "mqtt in").map((n) => n.topic).sort();
  assert.deepEqual(topics, ["app/control/request", "auth/request", "collect", "control/ack", "keepalive"].map((s) => `${TOPIC_PREFIX}/+/${s}`).sort());
});

test("TOPIC_PREFIX, DEVICE_ID và mật khẩu demo khớp giữa firmware, Node-RED và web", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const config = read("../../include/config.h");
  const secrets = read("../../include/secrets.example.h");
  const live = read("../../web/src/live.js");
  const settings = read("../settings.js");
  assert.match(config, new RegExp(`TOPIC_PREFIX = "${TOPIC_PREFIX}"`));
  assert.match(live, new RegExp(`TOPIC_PREFIX = "${TOPIC_PREFIX}"`));
  const id = secrets.match(/#define DEVICE_ID "([^"]+)"/)[1];
  const passwd = secrets.match(/#define DEVICE_PASSWD "([^"]+)"/)[1];
  assert.match(live, new RegExp(`DEVICE_ID = "${id}"`));
  assert.match(settings, new RegExp(`DEVICE_ID: "${id}"`));
  assert.match(settings, new RegExp(`DEVICE_PASSWD: "${passwd}"`));
});

test("strategy: valid authenticated AUTO request waits for a matching firmware ACK", () => {
  const rt = runtime();
  const key = online(rt);
  assert.equal(rt.send("app/control/request", "control-request", { reqId: "r", cmd: "SET_STRATEGY", autoStrategy: "DRAIN" })[0].payload.reason, "MANUAL_MODE");
  rt.send("collect","collect",reading(key,{mode:"AUTO"}));
  assert.equal(rt.send("app/control/request", "control-request", { reqId: "r", cmd: "SET_STRATEGY", autoStrategy: "DRAIN" })[0].payload.reason, "UNSUPPORTED_STRATEGY");
  rt.send("collect","collect",reading(key,{mode:"AUTO",autoStrategy:"HYSTERESIS"}));
  const messages=rt.send("app/control/request","control-request",{reqId:"r",cmd:"SET_STRATEGY",autoStrategy:"DRAIN"});
  const {cmdId}=find(messages,"/control").payload;
  assert.equal(find(messages,"app/control/result").payload.status,"SENT");
  assert.deepEqual(rt.send("control/ack","control-ack",{id:"esp32-01",key,cmdId,applied:true,autoStrategy:"HYSTERESIS"}),[]);
  assert.deepEqual(rt.send("control/ack","control-ack",{id:"esp32-01",key:"wrong",cmdId,applied:true,autoStrategy:"DRAIN"}),[]);
  const [ack]=rt.send("control/ack","control-ack",{id:"esp32-01",key,cmdId,applied:true,autoStrategy:"DRAIN"});
  assert.deepEqual(ack.payload,{reqId:"r",cmdId,status:"APPLIED",autoStrategy:"DRAIN"});
  const [collect]=rt.send("collect","collect",reading(key,{mode:"AUTO",autoStrategy:"DRAIN"}));
  assert.equal(collect.payload.autoStrategy,"DRAIN");
  assert.equal(collect.payload.key,undefined);
});

test("strategy: reject invalid strategy, unauthenticated device and malformed telemetry", () => {
  const rt=runtime();
  const request=(autoStrategy)=>rt.send("app/control/request","control-request",{reqId:"r",cmd:"SET_STRATEGY",autoStrategy})[0].payload.reason;
  assert.equal(request("INVALID"),"BAD_STRATEGY");
  assert.equal(request("DRAIN"),"NOT_AUTHENTICATED");
  const key=online(rt);
  assert.deepEqual(rt.send("collect","collect",reading(key,{autoStrategy:"INVALID"})),[]);
});

test("Telegram internal wire only receives validated fresh authenticated LIVE collect, never session key", () => {
  const rt=runtime(),key=online(rt);
  const message={topic:`${BASE}/collect`,payload:JSON.stringify(reading(key))};
  const outputs=rt.outputs('collect',message);
  assert.equal(outputs[1][0].payload.source,'LIVE');
  assert.equal(outputs[1][0].payload.deviceId,'esp32-01');
  assert.ok(outputs[1][0].payload.session);
  assert.ok(!JSON.stringify(outputs[1]).includes(key));
  assert.equal(rt.outputs('collect',{...message,retain:true}),null);
  assert.equal(rt.outputs('collect',{...message,payload:JSON.stringify(reading('wrong'))})?.[1],undefined);
  rt.advance(30001);
  assert.equal(rt.outputs('collect',message)[1],null);
});

test("thresholds are validated as a pair and published only after matching authenticated ACK", () => {
  const rt = runtime();
  const key = online(rt);
  const initial = { pumpOnThreshold: 70, pumpOffThreshold: 40 };
  const next = { pumpOnThreshold: 65, pumpOffThreshold: 35 };
  const collect = (extra) => rt.send("collect", "collect", reading(key, extra));
  const request = (thresholds) => rt.send("app/control/request", "control-request", {
    reqId: "threshold", cmd: "SET_THRESHOLDS", thresholds,
  });
  assert.equal(request(next)[0].payload.reason, "MANUAL_MODE");
  collect({ mode: "AUTO", autoStrategy: "HYSTERESIS" });
  assert.equal(request(next)[0].payload.reason, "UNSUPPORTED_THRESHOLDS");
  assert.equal(collect({ mode: "AUTO", autoStrategy: "HYSTERESIS", thresholds: { ...initial, pumpOffThreshold: -1 } }).length, 0);
  const t = collect({ mode: "AUTO", autoStrategy: "HYSTERESIS", thresholds: initial })[0].payload;
  assert.deepEqual(t.thresholds, initial);
  assert.equal(t.key, undefined);
  for (const [pumpOnThreshold, pumpOffThreshold] of [[30, 30], [10, 30], [101, 0], [40, -1]]) {
    assert.equal(request({ pumpOnThreshold, pumpOffThreshold })[0].payload.reason, "BAD_THRESHOLDS");
  }
  const messages = request(next);
  const { cmdId } = find(messages, "/control").payload;
  const ack = { id: "esp32-01", key, cmdId, applied: true, autoStrategy: "HYSTERESIS", thresholds: next };
  assert.deepEqual(find(messages, "/control").payload, { key, cmdId, cmd: "SET_THRESHOLDS", thresholds: next });
  assert.equal(find(messages, "/app/control/result").payload.status, "SENT");
  assert.equal(rt.send("control/ack", "control-ack", { ...ack, key: "wrong-key" }).length, 0);
  assert.equal(rt.send("control/ack", "control-ack", { ...ack, thresholds: initial }).length, 0);
  assert.deepEqual(rt.send("control/ack", "control-ack", ack)[0].payload, {
    reqId: "threshold", cmdId, status: "APPLIED", thresholds: next,
  });
  assert.equal(rt.send("control/ack", "control-ack", ack).length, 0);
});

test("v2 rejects contradictory units, hides credentials and propagates fault without a zero",async()=>{
  const {measurement}=await import('../../web/src/water-model.js');
  const rt=runtime(), key=online(rt);
  const sample=reading(key,{water:undefined,...measurement(61),sensorRawValue:89,sensorDistanceCm:89,
    sensorValid:true,sensorStatus:'OK',pumpSafetyStatus:'READY',lowOK:true,highWet:true});
  const collect=p=>rt.send("collect","collect",p);
  assert.equal(collect({...sample,waterVolumeLiters:864}).length,0);
  assert.equal(collect({...sample,water:10}).length,0);
  assert.equal(collect({...sample,waterElevationCm:-1}).length,0);
  assert.equal(collect({...sample,schemaVersion:3}).length,0);
  const t=collect(sample)[0].payload;
  assert.equal(t.waterBasis,"sumpFillPct");
  assert.equal(t.basementFloodDepthCm,1);
  assert.equal(t.key,undefined);
  const fault=reading(key,{water:undefined,schemaVersion:2,sensorValid:false,sensorStatus:"STALE",
    sensorRawValue:null,pumpSafetyStatus:"FLOAT_BACKUP",lowOK:true,highWet:true,floodState:"SENSOR_FAULT"});
  assert.equal(collect(fault)[0].payload.water,null);
  assert.equal(collect({...fault,sumpFillPct:0}).length,0);
});
