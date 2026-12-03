import { DemoDirector } from "./demo-director.js";
import { EventNotices } from "./notifications.js";
import { decisionText, sensorText } from "./water-model.js";
import "./style.css";
import {
  createIcons,
  House,
  Box,
  ChartNoAxesCombined,
  NotebookText,
  Settings,
  Radio,
  Workflow,
  RotateCcw,
  Droplet,
  CloudRain,
  Fan,
  Siren,
  Play,
  CloudOff,
  List,
} from "lucide";
const icons = {
  House,
  Box,
  ChartNoAxesCombined,
  NotebookText,
  Settings,
  Radio,
  Workflow,
  RotateCcw,
  Droplet,
  CloudRain,
  Fan,
  Siren,
  Play,
  CloudOff,
  List,
};
import { Simulation, FLOW } from "./simulation";
import { LiveAdapter, APP, DEFAULT_ENDPOINT } from "./live";
import { createScene } from "./scene";
const $ = (s) => document.querySelector(s);
const icon = (n) => `<i data-lucide="${n}"></i>`;
const sim = new Simulation(),
  live = new LiveAdapter();
const director = new DemoDirector();
sim.afterTick = (s) => director.observe(s);
let source = "DEMO",
  selected = null,
  explain = false;
$("#app").innerHTML =
  `<header><div class="brand">${icon("house")}<div><h1>HỆ THỐNG IOT</h1><span>Cảnh báo ngập tầng hầm & tự bơm</span></div></div><nav>${[
    ["overview", "house", "Tổng quan"],
    ["3d", "box", "Trực quan 3D"],
    ["chart", "chart-no-axes-combined", "Biểu đồ"],
    ["data", "notebook-text", "Dữ liệu"],
    ["settings", "settings", "Cài đặt"],
  ]
    .map(
      ([id, i, t]) =>
        `<button data-nav="${id}" class="${id === "overview" ? "active" : ""}">${icon(i)}${t}</button>`,
    )
    .join(
      "",
    )}</nav><div class="connection">${icon("radio")}<div>MQTT<small id="mqtt">Disconnected</small></div></div></header>
<main><section class="viewport"><div id="scene"><div id="loading">Đang dựng mô hình 3D…</div></div><div class="scene-top"><span class="eyebrow">DIGITAL TWIN <b>01 / BASEMENT</b></span><div class="segmented"><button id="demo" class="active">DEMO</button><button id="live">LIVE</button></div></div><div class="scene-bottom"><div><span class="eyebrow">SMART BASEMENT</span><h2>Quan sát. Phát hiện. Bảo vệ.</h2><p id="scene-caption">Mô hình tương tác · Dữ liệu mô phỏng</p></div><button id="explain">${icon("workflow")} Giải thích hệ thống</button></div><div class="camera-bar"><select id="camera" aria-label="Góc camera"><option value="overview">Toàn cảnh</option><option value="rain">Mưa & đường dốc</option><option value="esp">ESP32</option><option value="basement">Tầng hầm cắt lớp</option><option value="pump">Máy bơm</option><option value="sensor">Cảm biến</option><option value="drain">Ống thoát nước</option></select><button id="reset-camera" title="Reset camera">${icon("rotate-ccw")}</button><label><input id="house" type="checkbox" checked> Hiện nhà</label><select id="quality" aria-label="Chất lượng"><option value="high">Chất lượng cao</option><option value="medium">Cân bằng</option><option value="low">Tiết kiệm GPU</option></select></div><div id="explanation" hidden> Cảm biến mưa + mực nước → ESP32 → Điều khiển bơm → GPIO26 / LED → Ống xả <p id="decision"></p></div><div id="detail" hidden></div></section>
<aside><section class="card"><div class="section-title"><h3>Trạng thái hiện tại</h3><span id="system-status" class="badge">● DEMO</span></div><div class="status-grid"><div class="stat">${icon("droplet")}<div><span>Mực nước</span><strong id="level">10%</strong></div><div class="progress"><b id="progress"></b></div></div><div class="stat">${icon("cloud-rain")}<div><span>Mưa</span><strong id="rain">KHÔNG</strong></div></div><div class="stat pump">${icon("fan")}<div><span>Bơm</span><strong id="pump">TẮT</strong></div></div><div class="stat led">${icon("siren")}<div><span>LED · GPIO26</span><strong id="led">TẮT</strong></div></div></div></section>
<section class="card" id="chart-card"><div class="section-title"><h3>Biểu đồ mực nước</h3><span id="chart-time">Thời gian mô phỏng</span></div><svg id="chart" viewBox="0 0 360 160" role="img" aria-label="Biểu đồ mực nước từ 0 đến 100 phần trăm"></svg><div class="chart-legend"><span>● Mực nước</span><span>— Bật 70% / Tắt 40%</span></div></section>
<section class="card" id="controls"><div class="section-title"><h3>Điều khiển mô phỏng</h3><span id="clock">00:00</span></div><label class="scenario-select">Kịch bản <select id="scenario"><option value="hysteresis">Hysteresis 70%/40%</option><option value="drain">Auto Drain cơ bản</option><option value="storm">Mưa cực lớn và bơm cạn</option><option value="free">Chạy tự do</option></select></label><button id="start" class="primary">${icon("play")} CHẠY MÔ PHỎNG</button><div class="v2-controls"><label><input id="auto-camera" type="checkbox" checked> AUTO CAMERA</label><button id="resume-camera">Resume Auto Camera</button><label><input id="xray" type="checkbox"> X-ray Pipe</label><select id="demo-kind" aria-label="Kiểu DEMO"><option value="full">Full Auto Demo</option><option value="guided">Guided Demo</option></select><button id="next-step" disabled>NEXT STEP</button><span id="checkpoint" aria-live="polite"></span></div><div class="run-controls"><button id="pause">Tạm dừng</button><button id="reset">Reset</button><select id="speed" aria-label="Tốc độ mô phỏng"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></div><p id="stage">Sẵn sàng · Bắt đầu một chu trình tự động</p><div class="mode-choices" role="group" aria-label="Chế độ điều khiển">
<button id="auto" aria-pressed="true">AUTO HYSTERESIS</button><button id="auto-drain" aria-pressed="false">AUTO DRAIN</button><button id="manual" aria-pressed="false">MANUAL</button></div>
<div class="rain-controls"><label for="intensity">Cường độ mưa <output id="rain-percent" for="intensity">0%</output></label><input id="intensity" type="range" min="0" max="100" step="1" value="0">
<div class="rain-presets" role="group" aria-label="Mức mưa"><button data-rain="0">Tạnh · 0%</button><button data-rain="25">Nhẹ · 25%</button><button data-rain="50">Vừa · 50%</button><button data-rain="75">Lớn · 75%</button><button data-rain="100">Cực lớn · 100%</button></div>
<dl class="flow-metrics"><div><dt>Nước vào</dt><dd id="flow-in">0</dd></div><div><dt>Bơm ra</dt><dd id="flow-out">0</dd></div><div><dt>Chênh lệch</dt><dd id="flow-net">0</dd></div></dl><small>Điểm % mực nước/giây mô phỏng</small><p id="flow-trend"></p></div>
<details><summary>Điều chỉnh thử nghiệm</summary><div class="two"><button id="rain-on">Bật mưa</button><button id="rain-off">Tắt mưa</button></div><label>Mức nước ban đầu <input id="initial" type="range" min="0" max="100" value="10"></label><div class="two"><button id="pump-on">Bật bơm</button><button id="pump-off">Tắt bơm</button></div><small>Thao tác thử nghiệm kết thúc kịch bản tự động. Thang đo mô phỏng chưa hiệu chuẩn thực địa.</small></details></section>
<section class="card" id="events-card"><div class="section-title"><h3 id="event-title">SIMULATED EVENTS</h3><button id="expand-events" title="Mở rộng sự kiện">•••</button></div><div id="events"></div><button class="wide" id="data-view">${icon("list")} Xem luồng dữ liệu</button></section>
<section class="card" id="settings-card" hidden><h3>Kết nối LIVE</h3><p>ESP32 và Node-RED dùng broker.hivemq.com:1883 (TCP). Web dùng endpoint WebSocket của cùng broker.</p><input id="endpoint" placeholder="wss://broker-endpoint/mqtt" aria-label="MQTT WebSocket endpoint"><button id="connect">Kết nối</button><button id="disconnect">Ngắt kết nối</button><p id="connection-error"></p><small>Web nhận dữ liệu qua Node-RED (app/telemetry, app/status) và gửi yêu cầu điều khiển cho Node-RED (app/control/request). Node-RED phải đang chạy. Chế độ AUTO/MANUAL do công tắc GPIO25 quyết định, web không đổi được.</small></section></aside></main>`;
createIcons({ icons });
// LIVE-only status panel. DEMO controls/engine and its rendering state are unchanged.
const telemetryCard = document.createElement("section");
telemetryCard.id = "telemetry-card";
telemetryCard.className = "card live-telemetry";
telemetryCard.hidden = true;
telemetryCard.innerHTML = `<h3>LIVE · 4 tầng MQTT</h3><p id="live-summary" aria-live="polite"></p><div id="live-fields"></div><div class="two live-control"><button id="live-pump-on">Bơm ON</button><button id="live-pump-off">Bơm OFF</button></div><div class="two live-control" role="group" aria-label="Chọn chiến lược AUTO"><button id="live-hysteresis">AUTO HYSTERESIS</button><button id="live-drain">AUTO DRAIN</button></div><p id="live-strategy"></p><p id="live-control-state" class="live-field" aria-live="polite"></p><small>Thời điểm đo = lúc Node-RED nhận collect; firmware không có đồng hồ thực. LED phản ánh output GPIO26. Hình học nước là minh họa theo %, không phải thể tích thực đo.</small><p id="live-diagnostics"></p>`;
$("#system-status").closest("section").after(telemetryCard);
const noticePanel = document.createElement("p");
noticePanel.id = "state-notice";
noticePanel.setAttribute("role", "status");
noticePanel.hidden = true;
$("#system-status").closest("section").append(noticePanel);
let notices = new EventNotices();
// Mỗi dòng là một tầng: authentication, collect, keep_alive và nhịp app/status của Node-RED.
const liveRows = Object.fromEntries(["auth", "collect", "keepalive", "nodered"].map((name) => {
  const row = document.createElement("p");
  row.id = `live-field-${name}`;
  row.className = "live-field";
  $("#live-fields").append(row);
  return [name, row];
}));
// Ý nghĩa các mã lý do của tầng control (docs/ARCHITECTURE.md mục 4).
const CONTROL_TEXT = {
  PENDING: "đang gửi tới Node-RED",
  SENT: "Node-RED đã gửi lệnh xuống ESP32, chờ ack",
  APPLIED: "ESP32 đã áp dụng",
  IGNORED: "ESP32 bỏ qua lệnh",
  REJECTED: "Node-RED từ chối",
  TIMEOUT: "ESP32 không ack trong 5 s",
  NO_RESPONSE: "không có phản hồi từ Node-RED (Node-RED có đang chạy?)",
  NOT_CONNECTED: "web chưa kết nối broker",
  NODE_RED_SILENT: "không nhận app/status từ Node-RED trong 10 s",
  NOT_AUTHENTICATED: "thiết bị chưa auth PASS",
  DEVICE_OFFLINE: "thiết bị OFFLINE (không có keepalive)",
  NO_TELEMETRY: "chưa có collect mới trong 10 s",
  MODE_UNKNOWN: "chưa biết chế độ của thiết bị",
  AUTO_MODE: "thiết bị đang AUTO, gạt GPIO25 sang MANUAL để điều khiển",
  BUSY: "đang chờ kết quả lệnh trước",
  MANUAL_MODE: "gạt GPIO25 về AUTO để đổi chiến lược",
  UNSUPPORTED_STRATEGY: "firmware chưa báo hỗ trợ đổi chiến lược",
  BAD_STRATEGY: "chiến lược không hợp lệ",
  BAD_CMD: "lệnh không hợp lệ",
  BAD_PAYLOAD: "yêu cầu sai định dạng",
};
const controlText = (code) => CONTROL_TEXT[code] || code;
const ago = (field) => (field.ageSeconds == null ? "chưa có" : `${field.ageSeconds.toFixed(1)}s trước`);
// HiveMQ public listener cho browser. Không tự kết nối, không có dữ liệu/ONLINE giả.
$("#endpoint").value = import.meta.env.VITE_MQTT_ENDPOINT || DEFAULT_ENDPOINT;
let scene;
try {
  scene = createScene($("#scene"), (id) => {
    selected = id;
    renderDetail();
  });
  scene.onManualCamera(() => director.userControl());
  $("#loading").remove();
} catch (e) {
  $("#loading").textContent = "Không khởi tạo được WebGL: " + e.message;
}
const time = (t) =>
  `${Math.floor(t / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(t % 60)
    .toString()
    .padStart(2, "0")}`;
function state() {
  if (source === "DEMO")
    return {
      source,
      controlMode: sim.controlMode,
      autoStrategy: sim.autoStrategy,
      rainPercent: sim.rainPercent,
      pumpOutflow: sim.pumpOutflow,
      simulationStatus: sim.simulationStatus,
      waterLevel: sim.waterLevel,
      rainEnabled: sim.rainEnabled,
      pumpState: sim.pumpState,
      simulationTime: sim.simulationTime,
    };
  return live.snapshot(performance.now() / 1000);
}
function espText(s) {
  const mode = source === "DEMO" ? sim.controlMode : s.controlMode ?? "Mode: —";
  return `${mode} · Pump ${s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF"} · MQTT ${live.status}`;
}
// Câu giải thích quyết định bơm cho LIVE, dựa trên mode và mực nước ESP32 gửi lên.
function liveDecision(s) {
  if (s.waterLevel == null) return "LIVE · Chưa có collect mới, không suy đoán quyết định.";
  const level = `${s.waterLevel.toFixed(1)}%`;
  if (s.controlMode === "MANUAL") return `LIVE · MANUAL: bơm theo lệnh điều khiển · Water ${level} · Pump ${s.pumpState ? "ON" : "OFF"}`;
  if (s.autoStrategy === "DRAIN") return `LIVE · AUTO DRAIN · Nước ${level} · Bơm ${s.pumpState ? "ON" : "OFF"}`;
  if (!s.autoStrategy) return `LIVE · AUTO · Strategy chưa báo · Nước ${level} · Bơm ${s.pumpState ? "ON" : "OFF"}`;
  const rule = s.waterLevel >= 70 ? "≥70% → ON" : s.waterLevel <= 40 ? "≤40% → OFF" : "40–70% → giữ trạng thái trước";
  return `LIVE · AUTO: ${rule} · Water ${level} · Pump ${s.pumpState ? "ON" : "OFF"}`;
}
function renderDetail() {
  if (!selected) return;
  const s = state();
  let descriptions = {
    rain: [
      "CẢM BIẾN MƯA",
      `GPIO27 · INPUT_PULLUP · ${s.rainEnabled == null ? "Chưa có dữ liệu" : s.rainEnabled ? "RAIN / LOW" : "DRY / HIGH"}`,
      "Mưa cung cấp thông tin đầu vào; không trực tiếp bật bơm.",
    ],
    water: [
      "CẢM BIẾN MỰC NƯỚC",
      sensorText(s),
      "Bật bơm ≥70%; tắt ≤40%. Phần trăm DEMO là thang đo mô phỏng.",
    ],
    esp: [
      "ESP32",
      espText(s),
      "GPIO25 chọn chế độ vật lý. AUTO giữ trạng thái bơm giữa 40–70%.",
    ],
    pump: [
      "MÁY BƠM",
      `Output: ${s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF"}`,
      "Lưu lượng DEMO 4% dung tích thang đo mỗi giây mô phỏng, không phải thông số bơm thực.",
    ],
    led: [
      "LED / PUMP INDICATOR",
      "GPIO26 · đồng bộ output bơm",
      "Không phải một đèn cảnh báo ngập độc lập.",
    ],
    drain: [
      "ỐNG THOÁT NƯỚC",
      "Bơm → ống đứng → miệng xả ngoài",
      "Dòng cưỡng bức dừng khi bơm tắt.",
    ],
  };
  let d = descriptions[selected];
  $("#detail").hidden = false;
  $("#detail").innerHTML =
    `<button id="close-detail">×</button><span class="eyebrow">${source === "DEMO" ? "SIMULATED DEVICE" : "LIVE DEVICE"}</span><h3>${d[0]}</h3><p>${d[1]}</p><small>${d[2]}</small><button id="focus-device">Đến thiết bị</button>`;
  $("#close-detail").onclick = () => {
    selected = null;
    $("#detail").hidden = true;
  };
  $("#focus-device").onclick = () =>
    scene?.focus(
      {
        rain: "overview",
        esp: "sensor",
        water: "sensor",
        pump: "pump",
        led: "sensor",
        drain: "drain",
      }[selected],
    );
}
function switchSource(next) {
  if (source === next) return;
  notices = new EventNotices();
  noticePanel.hidden = true;
  source = next;
  if (next === "LIVE") {
    if (sim.simulationStatus === "running") sim.pause();
    director.reset();
    sim.scenario = false;
    sim.stage = 0;
  } else live.disconnect();
  $("#demo").classList.toggle("active", next === "DEMO");
  $("#live").classList.toggle("active", next === "LIVE");
  $("#controls").hidden = next === "LIVE";
  $("#settings-card").hidden = next !== "LIVE";
  telemetryCard.hidden = next !== "LIVE";
  const note = $(".gauge-note");
  if (note) note.textContent = next === "LIVE"
    ? "LIVE · collect % → hình học minh họa · Flow/ADC thô: không có telemetry"
    : "SIMULATED geometry · 40%: dưới sàn 0,12 m · 70%: trên sàn 0,24 m";
  $("#scene-caption").textContent =
    next === "DEMO"
      ? "Mô hình tương tác · Dữ liệu mô phỏng"
      : "ESP32 → MQTT → Node-RED → Web · Dữ liệu quá 10 giây được đánh dấu không khả dụng";
  renderDetail();
}
$("#demo").onclick = () => switchSource("DEMO");
$("#live").onclick = () => switchSource("LIVE");
$("#start").onclick = () => {
  director.reset($("#demo-kind").value === "guided");
  const scenario = $("#scenario").value;
  if (scenario === "free") {
    if (sim.simulationStatus === "completed") sim.simulationStatus = "ready";
    sim.scenario = false;
    sim.stage = 0;
    sim.play();
    return;
  }
  notices = new EventNotices();
  noticePanel.hidden = true;
  sim.start(scenario);
  scene?.focus("overview");
  $("#speed").value = "1";
};
$("#pause").onclick = () =>
  sim.simulationStatus === "running"
    ? sim.pause()
    : director.waiting
      ? director.next(sim)
      : sim.play();
$("#reset").onclick = () => {
  director.reset();
  notices = new EventNotices();
  noticePanel.hidden = true;
  sim.reset($("#scenario").value === "free" ? sim.scenarioName : $("#scenario").value);
  scene?.focus("overview");
  $("#speed").value = "1";
};
$("#speed").onchange = (e) => (sim.simulationSpeed = Number(e.target.value));
function experiment(fn) {
  if (source !== "DEMO") return;
  const paused = sim.simulationStatus === "paused" && !director.waiting;
  director.reset();
  sim.scenario = false;
  $("#scenario").value = "free";
  if (sim.simulationStatus === "completed") sim.simulationStatus = "ready";
  sim.stage = 0;
  fn();
  sim.control();
  sim.updateFlows();
  if (!paused) sim.play();
}
function selectAuto(strategy) {
  experiment(() => {
    sim.controlMode = "AUTO";
    sim.autoStrategy = strategy;
  });
}
$("#auto").onclick = () => selectAuto("HYSTERESIS");
$("#auto-drain").onclick = () => selectAuto("DRAIN");
$("#manual").onclick = () => experiment(() => (sim.controlMode = "MANUAL"));
const changeRain = percent => experiment(() => sim.setRain(percent));
$("#rain-on").onclick = () => changeRain(sim.rainPercent || 80);
$("#rain-off").onclick = () => changeRain(0);
$("#intensity").oninput = e => changeRain(e.target.value);
const rainPresets = document.querySelectorAll("[data-rain]");
rainPresets.forEach(button => { button.onclick = () => changeRain(button.dataset.rain); });
$("#initial").oninput = (e) => {
  const paused=sim.simulationStatus==="paused";
  experiment(() => sim.setLevel(e.target.value));
  if(paused)sim.pause();
};
$("#pump-on").onclick = () => experiment(() => (sim.manualCommand = true));
$("#pump-off").onclick = () => experiment(() => (sim.manualCommand = false));
$("#camera").onchange = (e) => {
  director.userControl();
  scene?.focus(e.target.value);
};
$("#reset-camera").onclick = () => {
  director.userControl();
  scene?.focus("overview");
};
$("#auto-camera").onchange = (e) => {
  director.enabled = e.target.checked;
  if (!director.enabled) scene?.cancelCamera();
};
$("#resume-camera").onclick = () => director.resume();
$("#xray").onchange = (e) => scene?.setXray(e.target.checked);
$("#next-step").onclick = () => director.next(sim);
$("#house").onchange = (e) => scene?.toggleHouse(e.target.checked);
$("#quality").onchange = (e) => scene?.quality(e.target.value);
$("#explain").onclick = () => {
  explain = !explain;
  $("#explanation").hidden = !explain;
  $("#explain").classList.toggle("active", explain);
};
$("#connect").onclick = () => {
  if (source !== "LIVE") {
    $("#connection-error").textContent = "Chọn LIVE trước khi kết nối telemetry.";
    return;
  }
  try {
    live.connect($("#endpoint").value.trim());
    $("#connection-error").textContent = "";
  } catch (e) {
    live.error = e.message;
    $("#connection-error").textContent = e.message;
  }
};
$("#disconnect").onclick = () => live.disconnect();
// Control GUI: gửi yêu cầu cho Node-RED; Node-RED kèm session key và chuyển xuống ESP32.
let controlError = "";
function requestPump(cmd, strategy) {
  try {
    live.sendControl(cmd, strategy);
    controlError = "";
  } catch (e) {
    controlError = `Không gửi được ${cmd}: ${controlText(e.message)}.`;
  }
  render();
}
$("#live-pump-on").onclick = () => requestPump("PUMP_ON");
$("#live-pump-off").onclick = () => requestPump("PUMP_OFF");
$("#live-hysteresis").onclick = () => requestPump("SET_STRATEGY", "HYSTERESIS");
$("#live-drain").onclick = () => requestPump("SET_STRATEGY", "DRAIN");
let expanded = false;
$("#expand-events").onclick = $("#data-view").onclick = () => {
  expanded = !expanded;
  $("#events").classList.toggle("expanded", expanded);
};
for (const b of document.querySelectorAll("[data-nav]"))
  b.onclick = () => {
    document
      .querySelectorAll("[data-nav]")
      .forEach((x) => x.classList.toggle("active", x === b));
    const id = b.dataset.nav;
    if (id === "3d") scene?.focus("basement");
    if (id === "overview") scene?.focus("overview");
    if (id === "settings") $("#settings-card").hidden = false;
    const target = {
      chart: "#chart-card",
      data: "#events-card",
      settings: "#settings-card",
    }[id];
    if (target)
      $(target).scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
function chart() {
  const h = source === "DEMO" ? sim.history : live.history,
    start = h[0]?.time || 0,
    end = Math.max(start + 10, h.at(-1)?.time || 10);
  let pts = h
    .map(
      (p) =>
        `${35 + ((p.time - start) / (end - start)) * 315},${130 - p.level * 1.1}`,
    )
    .join(" ");
  $("#chart").innerHTML =
    `<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#318ae0" stop-opacity=".38"/><stop offset="1" stop-color="#318ae0" stop-opacity=".03"/></linearGradient></defs>${[0, 25, 50, 75, 100].map((v) => `<line x1="35" x2="350" y1="${130 - v * 1.1}" y2="${130 - v * 1.1}" stroke="#e4eaf1"/><text x="1" y="${134 - v * 1.1}">${v}%</text>`).join("")}<line x1="35" x2="350" y1="53" y2="53" stroke="#c9a68a" stroke-dasharray="4 4"/><line x1="35" x2="350" y1="86" y2="86" stroke="#7db4a5" stroke-dasharray="4 4"/>${h.length ? `<polygon points="35,130 ${pts} ${35 + ((h.at(-1).time - start) / (end - start)) * 315},130" fill="url(#fill)"/><polyline points="${pts}" fill="none" stroke="#1976d2" stroke-width="2.4"/>` : ""}<text x="35" y="153">${source === "DEMO" ? time(start) : "LIVE"}</text><text x="304" y="153">${source === "DEMO" ? time(end) : "now"}</text>`;
}
function renderLive(s) {
  const status = live.telemetry(APP.status);
  const collect = live.telemetry(APP.telemetry);
  const st = status.value, t = collect.value;
  liveRows.auth.dataset.freshness = status.freshness;
  liveRows.auth.textContent = `Authentication: ${st ? st.auth : "—"}${st?.fw ? ` · fw ${st.fw}` : ""}`;
  liveRows.collect.dataset.freshness = collect.freshness;
  liveRows.collect.textContent = t
    ? `Collect: ${t.water.toFixed(2)}% · ${t.rain ? "RAIN" : "DRY"} · Pump ${t.pump ? "ON" : "OFF"} · ${t.mode} · RSSI ${t.rssi} dBm · seq ${t.seq} · ${ago(collect)}`
    : `Collect: — · ${collect.freshness} · lần cuối ${ago(collect)}`;
  liveRows.keepalive.dataset.freshness = status.freshness;
  liveRows.keepalive.textContent = st
    ? `Keep_alive: ${st.online ? "ONLINE" : "OFFLINE"} · keepalive cuối ${st.lastSeen ? new Date(st.lastSeen).toLocaleTimeString() : "chưa có"}`
    : "Keep_alive: —";
  liveRows.nodered.dataset.freshness = status.freshness;
  liveRows.nodered.textContent = `Node-RED: app/status ${status.freshness} · ${ago(status)}${st ? ` · đã bỏ ${st.rejected} gói thiết bị` : ""}`;

  const blocker = live.controlBlocker();
  $("#live-pump-on").disabled = $("#live-pump-off").disabled = blocker !== null;
  $("#live-hysteresis").disabled = live.controlBlocker("SET_STRATEGY", "HYSTERESIS") !== null;
  $("#live-drain").disabled = live.controlBlocker("SET_STRATEGY", "DRAIN") !== null;
  $("#live-strategy").textContent = `GPIO25: ${s.controlMode ?? "—"} · Strategy xác nhận: ${s.autoStrategy ?? "—"}`;
  const last = live.commands[0];
  const lastText = last
    ? `${last.autoStrategy ?? last.cmd}: ${live.commandStatus(last)} · ${controlText(live.commandStatus(last))}${last.reason ? ` (${controlText(last.reason)})` : ""}`
    : "chưa gửi lệnh";
  $("#live-control-state").textContent = `Control: ${lastText}${blocker && blocker !== "BUSY" ? ` · Khóa nút: ${controlText(blocker)}` : ""}${controlError ? ` · ${controlError}` : ""}`;

  $("#live-summary").textContent = live.status !== "Connected"
    ? `${live.status} · Dữ liệu hiện tại không khả dụng; mô hình không hiển thị nước chưa xác định.`
    : !st
      ? "Broker Connected nhưng chưa nhận app/status: kiểm tra Node-RED đang chạy (npm start trong node-red/)."
      : s.systemStatus === "ONLINE"
        ? t ? "Thiết bị đã xác thực, đang gửi collect và keepalive." : "Thiết bị ONLINE, đang chờ collect mới."
        : st.auth === "PASS" ? "Thiết bị đã từng xác thực nhưng hiện OFFLINE (LWT hoặc quá 30 s không keepalive)." : "Thiết bị chưa xác thực với Node-RED.";
  $("#live-diagnostics").textContent = `Web đã bỏ ${live.rejected} gói sai contract/retained. Không có cảm biến lưu lượng; không hiển thị dòng xả giả định.`;
  $("#connection-error").textContent = live.error;
}
function render() {
  let s = state(),
    unknown = "—";
  $("#level").textContent =
    s.waterLevel == null ? unknown : (s.waterLevel > 0 && s.waterLevel < 1 ? s.waterLevel.toFixed(2) : Math.round(s.waterLevel)) + "%";
  $("#progress").style.width = (s.waterLevel || 0) + "%";
  const noticesNow = notices.observe(s, performance.now());
  if (noticesNow.length) {
    noticePanel.textContent = noticesNow.join(" · ");
    noticePanel.hidden = false;
  }
  $("#rain").textContent =
    s.rainEnabled == null ? unknown : s.rainEnabled ? "CÓ" : "KHÔNG";
  $("#pump").textContent =
    s.pumpState == null ? unknown : s.pumpState ? "ĐANG CHẠY" : "TẮT";
  $("#led").textContent =
    s.pumpState == null ? unknown : s.pumpState ? "BẬT" : "TẮT";
  $("#mqtt").textContent = live.status;
  $("#system-status").textContent =
    source === "DEMO"
      ? "● SIMULATED"
      : s.systemStatus === "ONLINE"
        ? live.fresh(APP.telemetry) ? "● LIVE · ONLINE" : "● LIVE · ONLINE · chờ collect"
        : s.systemStatus === "OFFLINE"
          ? "● LIVE · OFFLINE"
          : "● LIVE · chưa xác định";
  if (source === "LIVE") renderLive(s);
  $("#clock").textContent = time(sim.simulationTime);
  $("#pause").textContent =
    sim.simulationStatus === "paused" ? "Tiếp tục" : "Tạm dừng";
  $("#start").innerHTML =
    sim.simulationStatus === "completed" ? "↻ CHẠY LẠI" : "▶ CHẠY MÔ PHỎNG";
  $("#stage").textContent =
    sim.simulationStatus === "paused"
      ? "Đã tạm dừng"
      : sim.stage === 4
        ? (sim.autoStrategy === "DRAIN" ? "Hoàn tất · Tầng hầm khô 0%, bơm đã tắt" : "Hoàn tất · Nước ≤40%, bơm đã tắt")
        : sim.stage === 3
          ? (sim.autoStrategy === "DRAIN" ? "03 / Tạnh mưa · Bơm về 0%" : "03 / Bơm đang xả · Nước giảm về 40%")
          : sim.stage === 2
            ? (sim.autoStrategy === "DRAIN" ? "02 / Mưa · Bơm ngay khi có nước" : "02 / Mưa · Nước dâng đến ngưỡng 70%")
            : sim.stage === 1
              ? "01 / Khởi tạo · Chờ mưa"
              : "Thử nghiệm độc lập · " + sim.simulationStatus;
  for (const [id, selected] of [["auto", sim.controlMode === "AUTO" && sim.autoStrategy === "HYSTERESIS"], ["auto-drain", sim.controlMode === "AUTO" && sim.autoStrategy === "DRAIN"], ["manual", sim.controlMode === "MANUAL"]]) {
    $("#" + id).classList.toggle("active", selected);
    $("#" + id).setAttribute("aria-pressed", String(selected));
  }
  $("#intensity").value = String(sim.rainPercent);
  $("#rain-percent").textContent = sim.rainPercent + "%";
  rainPresets.forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.rain) === sim.rainPercent)));
  $("#flow-in").textContent = sim.inflowRate.toFixed(1);
  $("#flow-out").textContent = sim.pumpOutflow.toFixed(1);
  $("#flow-net").textContent = (sim.inflowRate - sim.pumpOutflow).toFixed(1);
  const overloaded = sim.pumpState && sim.inflowRate > FLOW.pumpCapacity;
  const trend = sim.levelTrend > 0.01 ? "Nước đang dâng" : sim.levelTrend < -0.01 ? "Đang thoát nước" : "Mực nước ổn định";
  const waterStatus = sim.waterLevel >= 70 ? "NGẬP" : sim.waterLevel > 40 ? "CẢNH BÁO NƯỚC CAO" : sim.waterLevel > 0 ? "CÓ NƯỚC" : "KHÔ";
  $("#flow-trend").textContent = `${waterStatus} · ${trend}${overloaded ? " · Nước vào vượt công suất bơm" : ""}`;
  $("#flow-trend").classList.toggle("flow-warning", overloaded || sim.waterLevel > 40);
  $("#pump-on").disabled = $("#pump-off").disabled =
    sim.controlMode !== "MANUAL";
  $("#event-title").textContent =
    source === "DEMO" ? "SIMULATED EVENTS" : "MQTT · LIVE";
  $("#chart-time").textContent =
    source === "DEMO" ? "Thời gian mô phỏng" : "Timestamp thực";
  const ev = source === "DEMO" ? sim.events : live.events;
  $("#events").replaceChildren(
    ...ev.slice(0, expanded ? 100 : 4).map((e) => {
      let row = document.createElement("div");
      row.className = "event";
      for (let t of [
        typeof e.time === "number" ? time(e.time) : e.time,
        e.topic,
        e.payload,
      ]) {
        let span = document.createElement("span");
        span.textContent = t;
        row.append(span);
      }
      return row;
    }),
  );
  $("#decision").textContent =
    (source === "LIVE" ? liveDecision(s) : decisionText(s)) + " · Đường tín hiệu là minh họa, không đo điện thực.";
  $("#checkpoint").textContent = director.checkpoint
    ? `${director.checkpoint.title} · ${director.checkpoint.level.toFixed(1)}%${director.manual ? " · Camera thủ công" : ""}`
    : "";
  $("#next-step").disabled = !director.waiting;
  $("#resume-camera").disabled = !director.manual || !director.enabled;
  if (selected && $("#detail p")) {
    const detailState = {
      water: sensorText(s),
      rain: `GPIO27 · INPUT_PULLUP · ${s.rainEnabled == null ? "Chưa có dữ liệu" : s.rainEnabled ? "RAIN / LOW" : "DRY / HIGH"}`,
      esp: espText(s),
      pump: `Output: ${s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF"}`,
    };
    if (detailState[selected])
      $("#detail p").textContent = detailState[selected];
  }
  chart();
}
let prev = performance.now(),
  ui = 0;
function frame(now) {
  const elapsed = (now - prev) / 1000;
  const dt = document.hidden ? 0 : Math.min(2, Math.max(0, elapsed));
  prev = now;
  if (source === "DEMO") sim.advance(dt);
  let s = state();
  if (source === "DEMO") {
    const camera = director.takeCamera(sim);
    if (camera) scene?.focus(camera);
  }
  scene?.update(
    s,
    source === "DEMO"
      ? sim.simulationStatus === "running"
        ? dt * sim.simulationSpeed
        : 0
      : dt,
    explain,
  );
  if (now - ui > 180) {
    render();
    ui = now;
  }
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
document.addEventListener("visibilitychange", () => { prev = performance.now(); });
window.addEventListener("beforeunload", () => {
  live.disconnect();
  scene?.dispose();
});


