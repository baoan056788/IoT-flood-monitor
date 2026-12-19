import { DemoDirector } from "./demo-director.js";
import { EventNotices } from "./notifications.js";
import "./telegram-settings.css";
import { mountTelegramSettings } from "./telegram-settings.js";
import { mountWebAccount } from "./web-account.js";
import { bindCloudSimulation } from "./cloud-simulation.js";
import { mountHistory } from "./history.js";
import { createDemoNotificationPublisher } from "./demo-notifications.js";
import { formatFillPct, volumeLiters, labels, decisionText, sensorText, floodDisplayBand, sceneInstrumentState } from "./water-model.js";
import { DEFAULT_THRESHOLDS, loadDemoThresholds, saveDemoThresholds, hysteresisRule } from "./hysteresis.js";
import { makeThresholdControls } from "./threshold-controls.js";
import "./style.css";
import "./dashboard.css";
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
  Camera, Waves, Layers, Target, Activity, SlidersHorizontal, Maximize, Hand, CloudDrizzle, CloudLightning, Pause, Mail, Pencil, Trash2, Check,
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
  Camera, Waves, Layers, Target, Activity, SlidersHorizontal, Maximize, Hand, CloudDrizzle, CloudLightning, Pause, Mail, Pencil, Trash2, Check,
};
import { Simulation, FLOW } from "./simulation";
import { LiveAdapter, APP, DEFAULT_ENDPOINT } from "./live";
import { createScene } from "./scene";
const $ = (s) => document.querySelector(s);
const icon = (n) => `<i data-lucide="${n}"></i>`;
const localSim = new Simulation(loadDemoThresholds()),
  live = new LiveAdapter();
const sharedSim = new Simulation();
let sim = localSim, cloud;
const director = new DemoDirector();
const demoNotifications = createDemoNotificationPublisher();
sim.afterTick = (s) => {
  director.observe(s);
  demoNotifications.observe(s);
};
let source = "DEMO",
  selected = null,
  explain = false;
$("#app").innerHTML =
  `<header><div class="brand">${icon("house")}<div><h1>HỆ THỐNG <em>IOT</em></h1><span>Cảnh báo ngập tầng hầm & tự bơm</span></div></div><nav>${[
    ["overview", "house", "Tổng quan"],
    ["data", "notebook-text", "Dữ liệu"],
    ["history", "notebook-text", "Lịch sử & Thống kê"],
    ["settings", "settings", "Cài đặt"],
  ]
    .map(
      ([id, i, t]) =>
        `<button data-nav="${id}" class="${id === "overview" ? "active" : ""}">${icon(i)}${t}</button>`,
    )
    .join(
      "",
    )}</nav><div class="connection">${icon("radio")}<div>MQTT<small id="mqtt">Disconnected</small></div></div></header>
<main class="dashboard"><div class="dashboard-primary"><section class="viewport" aria-label="Trực quan tầng hầm 3D"><div id="scene"><div id="loading">Đang dựng mô hình 3D…</div></div><div class="scene-top"><div class="segmented"><button id="demo" class="active">DEMO</button><button id="live">LIVE</button></div></div><div class="scene-bottom"><button id="explain">${icon("workflow")} Chế độ kỹ thuật</button></div><div class="camera-bar"><label class="camera-field">${icon("camera")}<span>Góc nhìn</span><select id="camera" aria-label="Góc camera"><option value="overview">Toàn cảnh</option><option value="rain">Mưa & đường dốc</option><option value="rain-sensor">Cảm biến mưa</option><option value="esp">Tủ điều khiển IoT</option><option value="basement">Tầng hầm cắt lớp</option><option value="pump">Máy bơm</option><option value="sump">Hố thu nước</option><option value="sensor">Thước và đầu dò</option><option value="drain">Ống thoát nước</option></select></label><button id="reset-camera" title="Reset camera">${icon("rotate-ccw")}</button><label><input id="house" type="checkbox" checked> Hiện nhà</label><label class="camera-field"><span>Chất lượng</span><select id="quality" aria-label="Chất lượng"><option value="high">Cao</option><option value="medium">Cân bằng</option><option value="low">Tiết kiệm GPU</option></select></label></div><div id="explanation" hidden> Cảm biến mưa và mực nước → ESP32 → Relay minh họa → Bơm. Mốc 100% là miệng hố. Ngập khi nước vượt sàn. <p id="decision"></p></div><div id="detail" hidden></div></section></div>
<aside><section class="card system-card"><div class="section-title"><h3>${icon("activity")}Trạng thái hệ thống</h3><span id="system-status" class="badge">DEMO</span></div>
<div class="status-grid">
<div class="stat">${icon("waves")}<span>Đầy hố thu</span><strong id="level">—</strong><small id="water-condition"></small><div class="water-track"><span id="progress"></span></div></div>
<div class="stat pump">${icon("fan")}<span>Relay bơm</span><strong id="pump">—</strong></div>
<div class="stat">${icon("cloud-rain")}<span>Mưa</span><strong id="rain">—</strong></div>
<div class="stat">${icon("layers")}<span>Chế độ</span><strong id="status-mode">—</strong></div>
<div class="stat">${icon("target")}<span>Chiến lược</span><strong id="status-strategy">—</strong></div></div>
<div class="physical"><div><span>Từ đáy hố</span><b id="height-cm"></b></div><div><span>Ngập sàn</span><b id="depth-cm"></b></div><div><span>Thể tích ước tính</span><b id="volume-l"></b></div></div>
<div id="measurement-info" aria-live="polite"></div></section>
<section class="card" id="chart-card"><div class="section-title"><h3>${icon("chart-no-axes-combined")}Độ đầy hố thu</h3><span id="chart-time">Thời gian mô phỏng</span></div><svg id="chart" viewBox="0 0 700 145" role="img" aria-label="Độ đầy hố thu từ 0 đến 100 phần trăm"></svg><div class="chart-legend"><span>● Hố thu</span><span id="chart-thresholds"></span></div></section>
<section class="card" id="controls"><div class="section-title"><h3>${icon("sliders-horizontal")}Điều khiển mô phỏng</h3><span id="clock">00:00</span></div><label class="scenario-select">Kịch bản <select id="scenario"><option value="hysteresis">Hysteresis</option><option value="drain">Auto Drain cơ bản</option><option value="storm">Auto Drain — Mưa vượt công suất</option><option value="free">Chạy tự do</option></select></label><button id="start" class="primary"></button><div class="v2-controls"><label><input id="auto-camera" type="checkbox" checked> Auto Camera</label><button id="resume-camera">Tiếp tục Auto Camera</button><label><input id="xray" type="checkbox"> X-ray Pipe</label><select id="demo-kind" aria-label="Kiểu DEMO"><option value="full">Full Auto Demo</option><option value="guided">Guided Demo</option></select><button id="next-step" disabled>Bước tiếp</button><span id="checkpoint" aria-live="polite"></span></div><div class="run-controls"><button id="pause">Tạm dừng</button><button id="reset">Reset</button><select id="speed" aria-label="Tốc độ mô phỏng"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option><option value="20">20×</option><option value="60">60×</option></select></div><p id="stage">Sẵn sàng · Bắt đầu một chu trình tự động</p><div class="mode-choices" role="group" aria-label="Chế độ điều khiển">
<button id="auto" aria-pressed="true">${icon("activity")}Hysteresis</button><button id="auto-drain" aria-pressed="false">${icon("rotate-ccw")}Auto Drain</button><button id="manual" aria-pressed="false">${icon("hand")}Thủ công</button></div>
<div class="rain-controls"><label for="intensity">Cường độ mưa <output id="rain-percent" for="intensity">0%</output></label><input id="intensity" type="range" min="0" max="100" step="1" value="0">
<div class="rain-presets" role="group" aria-label="Mức mưa"><button data-rain="0">${icon("cloud-off")}<span>Tạnh</span><small>0%</small></button><button data-rain="25">${icon("cloud-drizzle")}<span>Nhẹ</span><small>25%</small></button><button data-rain="50">${icon("cloud-rain")}<span>Vừa</span><small>50%</small></button><button data-rain="75">${icon("cloud-rain")}<span>Lớn</span><small>75%</small></button><button data-rain="100">${icon("cloud-lightning")}<span>Cực lớn</span><small>100%</small></button></div>
<p id="flow-trend"></p></div>
<details class="flow-details"><summary>Lưu lượng nước</summary><dl class="flow-metrics"><div><dt>Nước vào</dt><dd id="flow-in">0</dd></div><div><dt>Bơm ra</dt><dd id="flow-out">0</dd></div><div><dt>Chênh lệch</dt><dd id="flow-net">0</dd></div><div id="overflow-metric" hidden><dt>Tràn dư</dt><dd id="flow-overflow">0</dd></div></dl><small>Lít/giây mô phỏng. Vượt dung tích hình học <output id="flow-overflow-total">0,0</output> lít.</small></details>
<details><summary>Điều chỉnh thử nghiệm</summary><div class="two"><button id="rain-on">Bật lại mưa</button></div><label>Chiều cao từ đáy (cm) <output id="height-draft"></output><input id="initial" type="range" min="0" max="125" step="1" value="6"></label><div class="two"><button id="pump-on">Bật bơm</button><button id="pump-off">Tắt bơm</button></div></details></section>
<section class="card" id="events-card" hidden><div class="section-title"><h3 id="event-title">Nhật ký sự kiện</h3><button id="expand-events" title="Mở rộng sự kiện">Xem thêm</button></div><table id="event-table" aria-labelledby="event-title"><thead><tr><th scope="col">Thời gian</th><th scope="col">Sự kiện</th><th scope="col">Nguồn</th><th scope="col">Giá trị</th><th scope="col">Trạng thái</th></tr></thead><tbody id="events"></tbody></table></section>
<section class="card" id="settings-card" hidden><div class="section-title"><h3>${icon("settings")}Kết nối LIVE</h3></div><label for="endpoint">MQTT WebSocket</label><input id="endpoint" aria-label="MQTT WebSocket endpoint"><div class="two"><button id="connect" class="primary">Kết nối</button><button id="disconnect">Ngắt kết nối</button></div><p id="connection-error" role="status"></p>
<details><summary>Chẩn đoán kết nối và 3D</summary><div id="live-fields"></div><p id="live-diagnostics"></p><label><input id="show-diagnostics" type="checkbox"> Hiện số liệu render</label></details></section></aside></main>`;
$(".dashboard-primary").append($("#chart-card"));
const cameraBar = $(".camera-bar");
const advancedCamera = document.createElement("details");
advancedCamera.className = "camera-options";
advancedCamera.innerHTML = "<summary>Tùy chọn 3D</summary><div></div>";
$("#reset-camera").append(" Đặt lại góc nhìn");
advancedCamera.querySelector("div").append($("#house").closest("label"), $("#reset-camera"), $("#resume-camera"), $("#explain"));
const fullscreen = document.createElement("button");
fullscreen.id = "fullscreen";
fullscreen.title = "Toàn màn hình";
fullscreen.setAttribute("aria-label", "Toàn màn hình");
fullscreen.innerHTML = icon("maximize");
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $(".viewport").requestFullscreen();
  } catch { fullscreen.title = "Không thể mở toàn màn hình"; }
};
const deviceLabels = document.createElement("label");
deviceLabels.innerHTML = '<input id="device-labels" type="checkbox" checked> Hiển thị nhãn thiết bị';
const deviceLabelsToggle = deviceLabels.querySelector("input");
cameraBar.querySelector(".camera-field").after($("#auto-camera").closest("label"), $("#xray").closest("label"), deviceLabels);
cameraBar.append(advancedCamera, fullscreen);
$(".scene-bottom").remove();
$("#show-diagnostics").onchange = event => $("#scene").classList.toggle("show-diagnostics", event.target.checked);
const simulationOptions = document.createElement("div");
simulationOptions.className = "simulation-options";
simulationOptions.append($("#scenario").closest("label"), $("#demo-kind"), $("#speed"));
$(".run-controls").prepend($("#start"));
$("#start").innerHTML = icon("play") + '<span id="start-label">Chạy mô phỏng</span>';
$("#pause").innerHTML = icon("pause") + '<span id="pause-label">Tạm dừng</span>';
$("#reset").innerHTML = icon("rotate-ccw") + 'Đặt lại';
$(".rain-controls").after($(".run-controls"));
$(".run-controls").after(simulationOptions, $("#stage"), $(".v2-controls"), $(".flow-details"));
$("#controls .section-title").after($(".mode-choices"));
const manualControls = $("#pump-on").parentElement;
manualControls.id = "manual-controls";
manualControls.hidden = true;
$(".mode-choices").after(manualControls);
const telegramCard = mountTelegramSettings({
  refreshIcons: () => createIcons({ icons }),
  onSettings: demoNotifications.configure,
});
$("#events-card").before(telegramCard);
telegramCard.dataset.operatorOnly = "";
const telemetryCard = document.createElement("section");
telemetryCard.id = "telemetry-card";
telemetryCard.className = "card live-telemetry";
telemetryCard.hidden = true;
telemetryCard.innerHTML = `<div class="section-title"><h3>${icon("radio")}Điều khiển LIVE</h3></div><p id="live-summary" aria-live="polite"></p><button id="live-connection">Cài đặt kết nối</button><div class="two live-control"><button id="live-pump-on">Bơm ON</button><button id="live-pump-off">Bơm OFF</button></div><div class="two live-control" role="group" aria-label="Chọn chiến lược AUTO"><button id="live-hysteresis">AUTO HYSTERESIS</button><button id="live-drain">AUTO DRAIN</button></div><p id="live-strategy"></p><p id="live-control-state" class="live-field" aria-live="polite"></p>`;
$("#system-status").closest("section").after(telemetryCard);
createIcons({ icons });
const noticePanel = document.createElement("p");
noticePanel.id = "state-notice";
noticePanel.setAttribute("role", "status");
noticePanel.hidden = true;
$("#system-status").closest("section").append(noticePanel);
let notices = new EventNotices();
const liveRows = Object.fromEntries(["auth", "collect", "keepalive", "nodered"].map((name) => {
  const row = document.createElement("p");
  row.id = `live-field-${name}`;
  row.className = "live-field";
  $("#live-fields").append(row);
  return [name, row];
}));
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
  MANUAL_MODE: "gạt GPIO25 về AUTO để cấu hình",
  CONNECTION_LOST: "mất kết nối MQTT, chưa xác nhận cấu hình",
  NOT_HYSTERESIS: "thiết bị chưa ở chế độ Hysteresis",
  UNSUPPORTED_THRESHOLDS: "firmware chưa hỗ trợ cấu hình ngưỡng",
  BAD_THRESHOLDS: "tắt từ 25%, bật tối đa 90%, chênh ít nhất 10 điểm %",
  STORAGE_FAILED: "ESP32 không lưu được cấu hình vào bộ nhớ",
  LOCAL_STORAGE: "trình duyệt không lưu được cấu hình DEMO",
  UNSUPPORTED_STRATEGY: "firmware chưa báo hỗ trợ đổi chiến lược",
  BAD_STRATEGY: "chiến lược không hợp lệ",
  BAD_CMD: "lệnh không hợp lệ",
  BAD_PAYLOAD: "yêu cầu sai định dạng",
};
const controlText = (code) => CONTROL_TEXT[code] || code;
const thresholdControls = makeThresholdControls({
  save(mode, pair) {
    if (mode === "LIVE") {
      live.sendControl("SET_THRESHOLDS", pair);
      return live.thresholdRequest;
    }
    if (cloud?.sharing) {
      const command = { thresholds: pair, status: "PENDING" };
      void cloud.demoCommand("SET_THRESHOLDS", pair).then(applied => {
        command.status = applied ? "APPLIED" : "UNCONFIRMED";
      });
      return command;
    }
    try { saveDemoThresholds(pair); }
    catch { throw new Error("LOCAL_STORAGE"); }
    sim.setThresholds(pair);
    return null;
  },
  describe: (status, reason) => reason ? controlText(status) + " · " + controlText(reason) : controlText(status),
});
const ago = (field) => (field.ageSeconds == null ? "chưa có" : `${field.ageSeconds.toFixed(1)}s trước`);
// Chỉ kết nối broker từ cấu hình LIVE khi người dùng yêu cầu.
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
      ...sim.metrics, source,
      controlMode: sim.controlMode,
      autoStrategy: sim.autoStrategy,
      thresholds: sim.thresholds,
      rainPercent: sim.rainPercent,
      pumpOutflow: sim.pumpOutflow,
      simulationStatus: sim.simulationStatus,
      waterLevel: sim.waterLevel,
      rainEnabled: sim.rainEnabled,
      pumpState: sim.pumpState,
      simulationTime: sim.simulationTime,
    };
  return sceneInstrumentState(live.snapshot(performance.now() / 1000));
}
function fillDescription(s) {
  const legacy = s.source === "LIVE" && s.schemaVersion !== 2;
  return (legacy ? "Thang cũ v1 " : "Đầy hố thu ") + formatFillPct(s.waterLevel);
}
function liveDecision(s) {
  if (s.sensorValid === false) return "LIVE · " + s.sensorStatus + " · " + s.pumpSafetyStatus;
  if (s.waterLevel == null) return "LIVE · Chưa có collect mới, không suy đoán quyết định.";
  const level = fillDescription(s);
  if (s.controlMode === "MANUAL") return `LIVE · MANUAL: bơm theo lệnh điều khiển · ${level} · Pump ${s.pumpState ? "ON" : "OFF"}`;
  if (s.autoStrategy === "DRAIN") return `LIVE · AUTO DRAIN · ${level} · Bơm ${s.pumpState ? "ON" : "OFF"}`;
  if (!s.autoStrategy) return `LIVE · AUTO · Strategy chưa báo · ${level} · Bơm ${s.pumpState ? "ON" : "OFF"}`;
  const rule = s.thresholds ? hysteresisRule(s.waterLevel, s.thresholds) : "chưa xác nhận ngưỡng Hysteresis";
  return `LIVE · AUTO: ${rule} · ${level} · Pump ${s.pumpState ? "ON" : "OFF"}`;
}
function detailInfo(input) {
  const s = sceneInstrumentState(input);
  const level = s.waterLevel == null ? "Chưa có dữ liệu" : fillDescription(s);
  const rain = s.rainEnabled == null ? "Chưa có dữ liệu" : !s.rainEnabled ? "Khô"
    : s.source === "DEMO" ? "Phát hiện mưa · " + s.rainPercent + "%" : "Phát hiện mưa";
  const pump = s.pumpState == null ? "—" : s.pumpState ? "ON" : "OFF";
  const esp = (s.source === "DEMO" ? "Mô phỏng" : s.systemStatus ?? "Chờ kết nối") +
    " · " + (s.controlMode ?? "—") + " · Relay " + pump;
  return {
    rain: ["Cảm biến mưa", explain ? "GPIO27 · Digital · " + rain : rain,
      "Gửi tín hiệu phát hiện mưa về ESP32.", "rain-sensor"],
    water: ["Cảm biến mực nước", explain ? sensorText(s) : level,
      "SEN0627 đo khe khí d từ mặt phát xuống nước. Chiều cao từ đáy h = 150 − d (cm). Hai phao ở 8 và 58 cm.", "sensor"],
    esp: ["Tủ điều khiển IoT", explain ? esp + " · GPIO25 chọn AUTO/MANUAL" : esp,
      explain ? "ESP32 đọc UART, hai phao, tiếp điểm sàn và tín hiệu mưa. GPIO26 điều khiển relay minh họa."
        : "ESP32 đọc cảm biến và điều khiển máy bơm.", "esp"],
    pump: ["Máy bơm", explain ? "GPIO26 · Bơm " + pump : "Bơm " + pump,
      "Hút nước trong hố thu và đẩy qua ống xả.", "pump"],
    led: ["Đèn máy bơm", "GPIO26 · Bơm " + pump, "Đèn phản ánh đầu ra máy bơm.", "esp"],
    drain: ["Ống thoát nước", "Bơm → ống đứng → miệng xả ngoài", "Dòng xả minh họa theo trạng thái bơm.", "drain"],
  };
}
function renderDetail() {
  if (!selected) return;
  const [title, value, description, camera] = detailInfo(state())[selected];
  $("#detail").hidden = false;
  $("#detail").innerHTML =
    `<button id="close-detail">×</button><span class="eyebrow">${source}</span><h3>${title}</h3><p>${value}</p><small>${description}</small><button id="focus-device">Đến thiết bị</button>`;
  $("#close-detail").onclick = () => {
    selected = null;
    $("#detail").hidden = true;
  };
  $("#focus-device").onclick = () => {
    director.userControl();
    scene?.focus(camera);
  };
}
function switchSource(next) {
  if (source === next) return;
  demoNotifications.reset();
  notices = new EventNotices();
  noticePanel.hidden = true;
  source = next;
  if (next === "LIVE" && !cloud?.sharing) {
    if (sim.simulationStatus === "running") sim.pause();
    director.reset();
    sim.scenario = false;
    sim.stage = 0;
  } else if (next === "DEMO") live.disconnect();
  $("#demo").classList.toggle("active", next === "DEMO");
  $("#live").classList.toggle("active", next === "LIVE");
  $("#controls").hidden = next === "LIVE";

  telemetryCard.hidden = next !== "LIVE";
  renderDetail();
}
$("#demo").onclick = () => switchSource("DEMO");
$("#live").onclick = () => {
  switchSource("LIVE");
  if (import.meta.env.VITE_WEB_SESSION === "true" && import.meta.env.VITE_MQTT_ENDPOINT && !live.client) {
    connectLive();
  }
};
$("#start").onclick = () => {
  const scenario = $("#scenario").value;
  if (cloud?.sharing) return cloud.demoCommand("START", sim.controlMode === "MANUAL" ? "free" : scenario);
  if (scenario === "free" || sim.controlMode === "MANUAL") {
    if (sim.scenario) director.reset(false, { keepCamera: true });
    $("#scenario").value = "free";
    if (sim.simulationStatus === "completed") sim.simulationStatus = "ready";
    sim.scenario = false;
    sim.stage = 0;
    director.observe(sim);
    sim.play();
    demoNotifications.observe(sim);
    return;
  }
  director.reset($("#demo-kind").value === "guided");
  demoNotifications.reset();
  notices = new EventNotices();
  noticePanel.hidden = true;

  sim.start(scenario);
  demoNotifications.observe(sim);
  $("#speed").value = String(sim.simulationSpeed);
  director.queueView("overview");
};
$("#pause").onclick = () => cloud?.sharing
  ? cloud.demoCommand("PAUSE", sim.simulationStatus === "running")
  : sim.simulationStatus === "running"
    ? sim.pause()
    : director.waiting
      ? director.next(sim)
      : sim.play();
$("#reset").onclick = () => {
  if (cloud?.sharing) return cloud.demoCommand("RESET",
    $("#scenario").value === "free" ? "drain" : $("#scenario").value);
  director.reset();
  demoNotifications.reset();
  notices = new EventNotices();
  noticePanel.hidden = true;
  const scenario = $("#scenario").value;
  const mode = sim.controlMode;
  const strategy = sim.autoStrategy;
  sim.reset(scenario === "free" && strategy === "DRAIN" ? "storm" : scenario);
  if (scenario === "free") {
    sim.controlMode = mode;
    sim.autoStrategy = strategy;
    director.observe(sim);
  }
  scene?.focus("overview");
  $("#speed").value = "1";
};
$("#speed").onchange = e => {
  const speed = Number(e.target.value);
  if (cloud?.sharing) return cloud.demoCommand("SPEED", speed);
  sim.simulationSpeed = speed;
};
function experiment(fn, scenario = "free", start = true) {
  if (source !== "DEMO") return;
  const paused = sim.simulationStatus === "paused" && !director.waiting;
  if (sim.scenario) director.reset(false, { keepCamera: true });
  sim.scenario = false;
  director.observe(sim);
  $("#scenario").value = scenario;
  if (sim.simulationStatus === "completed") sim.simulationStatus = "ready";
  sim.stage = 0;
  if (start) demoNotifications.observe(sim, { beforeInput: true });
  fn();
  sim.control();
  sim.updateFlows();
  director.observe(sim);
  if (start && !paused) sim.play();
}
function selectAuto(strategy) {
  if (cloud?.sharing) return cloud.demoCommand("SET_STRATEGY", strategy);
  experiment(() => {
    sim.controlMode = "AUTO";
    sim.autoStrategy = strategy;
  }, strategy === "DRAIN" ? "storm" : "hysteresis", false);
}
$("#auto").onclick = () => selectAuto("HYSTERESIS");
$("#auto-drain").onclick = () => selectAuto("DRAIN");
$("#manual").onclick = () => cloud?.sharing ? cloud.demoCommand("SET_MODE", "MANUAL")
  : experiment(() => (sim.controlMode = "MANUAL"));
const changeRain = percent => cloud?.sharing ? cloud.demoCommand("SET_RAIN", Number(percent))
  : experiment(() => sim.setRain(percent));
$("#rain-on").onclick = () => changeRain(sim.rainPercent || 80);
$("#intensity").oninput = e => { if (!cloud?.sharing) changeRain(e.target.value); };
$("#intensity").onchange = e => { if (cloud?.sharing) changeRain(e.target.value); };
const rainPresets = document.querySelectorAll("[data-rain]");
rainPresets.forEach(button => { button.onclick = () => changeRain(button.dataset.rain); });
$("#initial").oninput = (e) => {
  if (cloud?.sharing) return;
  const paused=sim.simulationStatus==="paused";
  experiment(() => sim.setHeight(e.target.valueAsNumber));
  if(paused)sim.pause();
};
$("#initial").onchange = e => { if (cloud?.sharing) cloud.demoCommand("SET_HEIGHT_CM", Number(e.target.value)); };
$("#pump-on").onclick = () => cloud?.sharing ? cloud.demoCommand("SET_PUMP", true)
  : experiment(() => (sim.manualCommand = true));
$("#pump-off").onclick = () => cloud?.sharing ? cloud.demoCommand("SET_PUMP", false)
  : experiment(() => (sim.manualCommand = false));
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
  else director.resume();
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
  renderDetail();
};
function connectLive() {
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
}
$("#connect").onclick = connectLive;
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
$("#expand-events").onclick = () => {
  expanded = !expanded;
  $("#expand-events").textContent = expanded ? "Thu gọn" : "Xem thêm";
  $("#expand-events").setAttribute("aria-expanded", String(expanded));
};
$("#expand-events").textContent = "Xem thêm";
$("#expand-events").setAttribute("aria-expanded", "false");
const navButtons = [...document.querySelectorAll("[data-nav]")];
const historyPage = document.createElement("main");
historyPage.className = "history-page";
historyPage.hidden = true;
$(".dashboard").after(historyPage);
const refreshHistory = mountHistory(historyPage);
function navigate(id) {
  for (const button of navButtons) {
    const active = button.dataset.nav === id;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "location");
    else button.removeAttribute("aria-current");
  }
  $("#events-card").hidden = id !== "data";
  $("#settings-card").hidden = id !== "settings";
  $(".dashboard").hidden = id === "history";
  historyPage.hidden = id !== "history";
  $("#app > header").classList.toggle("history-active", id === "history");
  if (id === "history") {
    void refreshHistory();
    window.scrollTo(0, 0);
    return;
  }
  if (id === "overview") scene?.focus("overview");
  const target = { overview: ".dashboard", data: "#events-card", settings: "#settings-card" }[id];
  $(target)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
}
for (const button of navButtons) button.onclick = () => navigate(button.dataset.nav);
navButtons[0].setAttribute("aria-current", "location");
$("#live-connection").onclick = () => navigate("settings");

function chart(s) {
  const liveChart = source === "LIVE";
  const h = liveChart ? live.history : sim.history;
  const first = h[0], last = h.at(-1);
  const start = first?.time ?? 0;
  const end = last?.time > start ? last.time : start + 1;
  const x = t => 48 + (t - start) / (end - start) * 615;
  const y = level => 115 - level;
  const dateLabel = t => liveChart ? new Date(t * 1000).toLocaleTimeString("vi-VN") : time(t);
  const ticks = h.length ? (first === last ? [start] : [start, start+(end-start)/2, end]) : [];
  const points = h.map(p => `${x(p.time)},${y(p.level)}`).join(" ");
  const pair = s.controlMode === "AUTO" && s.autoStrategy === "HYSTERESIS" ? s.thresholds : null;
  const pumpLines = pair ? [["off", pair.pumpOffThreshold], ["on", pair.pumpOnThreshold]] : [];
  $("#chart-thresholds").hidden = !pair;
  if (pair) $("#chart-thresholds").textContent = "Bơm: bật " + pair.pumpOnThreshold + "% / tắt " + pair.pumpOffThreshold + "%";
  $("#chart").innerHTML = `
    <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="var(--sky)" stop-opacity=".24"/><stop offset="1" stop-color="var(--sky)" stop-opacity=".04"/></linearGradient></defs>
    ${[0,25,50,75,100].map(v => `<line x1="48" x2="663" y1="${y(v)}" y2="${y(v)}"/><text x="40" y="${y(v)+4}" text-anchor="end">${v}%</text>`).join("")}
    ${[40, 70].map(v => `<line class="chart-alert" x1="48" x2="663" y1="${y(v)}" y2="${y(v)}"/>`).join("")}
    ${pumpLines.map(([kind, v]) => `<line class="chart-threshold chart-threshold-${kind}" x1="48" x2="622" y1="${y(v)}" y2="${y(v)}"><title>Ngưỡng ${kind === "on" ? "bật" : "tắt"} bơm ${v}%</title></line>`).join("")}
    ${last ? `<polygon points="48,115 ${points} ${x(last.time)},115" fill="url(#fill)"/><polyline points="${points}" fill="none" class="chart-series" stroke-width="2.8"/>
      <circle cx="${x(last.time)}" cy="${y(last.level)}" r="4.5" class="chart-point" stroke-width="2"><title>${formatFillPct(last.level)} · ${dateLabel(last.time)}</title></circle>` : '<text x="350" y="66" text-anchor="middle">Chưa có mẫu mực nước</text>'}
    ${ticks.map((t,i) => `<text x="${x(t)}" y="137" text-anchor="${i===0?"start":i===2?"end":"middle"}">${dateLabel(t)}</text>`).join("")}`;
}
function renderLive(s) {
  const status = live.telemetry(APP.status);
  const collect = live.telemetry(APP.telemetry);
  const st = status.value, t = collect.value;
  liveRows.auth.dataset.freshness = status.freshness;
  liveRows.auth.textContent = `Authentication: ${st ? st.auth : "—"}${st?.fw ? ` · fw ${st.fw}` : ""}`;
  liveRows.collect.dataset.freshness = s.systemStatus === "ONLINE" ? collect.freshness : "unavailable";
  liveRows.collect.textContent = t && s.systemStatus === "ONLINE"
    ? `Collect · ${t.schemaVersion === 2 ? "Đầy hố thu" : "Thang cũ v1"} ${formatFillPct(t.water)} · ${t.rain ? "RAIN" : "DRY"} · Pump ${t.pump ? "ON" : "OFF"} · ${t.mode} · RSSI ${t.rssi} dBm · seq ${t.seq} · ${ago(collect)}`
    : `Collect: — · ${s.systemStatus === "ONLINE" ? collect.freshness : "chờ thiết bị ONLINE"} · lần cuối ${ago(collect)}`;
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

  $("#live-summary").textContent = live.status !== "Connected" ? "MQTT chưa kết nối"
    : s.systemStatus === "OFFLINE" ? "Thiết bị offline"
    : !st ? "Đang chờ trạng thái thiết bị"
    : !t ? "Chưa có telemetry mới" : "Telemetry đang cập nhật";
  $("#live-diagnostics").textContent = `Web đã bỏ ${live.rejected} gói sai contract/retained. Dòng ống chỉ minh họa pump ON khi còn nước; không đo lưu lượng và không tự giảm mức nước LIVE.`;
  $("#connection-error").textContent = live.error;
}
function render() {
  let s = state(),
    unknown = "—";
  $("#level").textContent =
    s.waterLevel == null ? unknown : formatFillPct(s.waterLevel);
  $("#progress").style.width = (s.waterLevel || 0) + "%";
  const legacy = source==="LIVE" && s.waterLevel!=null && s.schemaVersion!==2;
  $("#level").previousElementSibling.textContent = legacy ? "Thang cũ v1" : "Đầy hố thu";
  const noticesNow = notices.observe(s, performance.now());
  if (noticePanel.dataset.state !== s.floodState) noticePanel.hidden = true;
  noticePanel.dataset.state = s.floodState;
  if (noticesNow.length) {
    noticePanel.textContent = noticesNow.join(" · ");
    noticePanel.hidden = false;
  }
  const p = s.waterLevel;
  const waterCondition = s.dangerLatched ? "Nguy hiểm · ngập cao" :
    s.floorWet ? "Đầu báo sàn ướt" : labels[s.floodState] ?? (p == null ? "" : "Dữ liệu v1");
  const unit = (v, suffix) => v == null ? "—" : v > 0 && v < .1 ? "<0,1 " + suffix : v.toLocaleString("vi-VN", {maximumFractionDigits:1})+" "+suffix;
  $("#height-cm").textContent = unit(s.waterHeightCm,"cm");
  $("#depth-cm").textContent = unit(s.basementFloodDepthCm,"cm");
  const measured = source === "LIVE" && s.sensorValid === true;
  const h = s.waterHeightCm;
  $("#volume-l").textContent = measured
    ? Math.floor(volumeLiters(Math.max(0,h-2)))+"–"+Math.ceil(volumeLiters(h+2))+" L"
    : unit(s.waterVolumeLiters,"L");
  const safety = {RISING_WITH_RELAY:"Mực nước tăng dù relay bật",LOW_STOP:"Dừng bảo vệ mức thấp",SENSOR_LOCK:"Khóa bơm do lỗi đo",FLOAT_CONFLICT:"Phao mâu thuẫn",
    FLOAT_BACKUP:"Điều khiển bằng phao",HIGH_FLOAT:"Phao cao đang ướt",HYSTERESIS_STOP:"Dừng theo ngưỡng",
    READY:"Bảo vệ sẵn sàng",INFLOW_EXCEEDS_PUMP:"Nước vào vượt công suất"};
  $("#measurement-info").textContent = [source==="DEMO" ? "Mô hình lưu lượng" : sensorText(s),
    measured ? "±2 cm" : "", measured && Math.abs(h-60)<=2 ? "Chưa chắc tràn sàn" : "",
    s.floorWet == null ? "" : s.floorWet ? "Tiếp điểm sàn ướt" : "Tiếp điểm sàn khô",
    s.highWet ? "Phao cao" : "", s.dangerLatched ? "Giữ cảnh báo nguy hiểm" : "",
    safety[s.pumpSafetyStatus], s.basementFloodDepthCm>0 ? unit(s.basementHeightPct,"% chiều cao hầm") : ""].filter(Boolean).join(" · ");
  const rain = sim.rainPercent;
  $("#rain").textContent = source === "DEMO"
    ? rain === 0 ? "Tạnh" : rain <= 25 ? "Nhẹ" : rain <= 50 ? "Vừa" : rain < 100 ? "Lớn" : "Cực lớn"
    : s.rainEnabled == null ? "Chờ dữ liệu" : s.rainEnabled ? "Có mưa" : "Không mưa";
  $("#water-condition").textContent = waterCondition;
  $("#pump").textContent = s.pumpState == null ? unknown : s.pumpState ? "Đã bật" : "Đã tắt";
  $("#pump").dataset.running = String(s.pumpState === true);
  $("#status-mode").textContent = s.controlMode === "AUTO" ? "Tự động" : s.controlMode === "MANUAL" ? "Thủ công" : unknown;
  $("#status-strategy").textContent = s.controlMode !== "AUTO" ? unknown : s.autoStrategy === "DRAIN" ? "Auto Drain" : s.autoStrategy === "HYSTERESIS" ? "Hysteresis" : unknown;
  $("#mqtt").textContent = source === "DEMO"
    ? cloud?.sharing ? "DEMO · Phiên chung" : "DEMO · Độc lập"
    : live.status === "Connected" ? "Đã kết nối" : live.status === "Connecting" ? "Đang kết nối" : "Chưa kết nối";
  $(".connection").dataset.connected = String(source === "LIVE" && live.status === "Connected");
  const badge = $("#system-status");
  const fresh = source === "LIVE" && live.fresh(APP.telemetry);
  const healthy = source === "DEMO" || (s.systemStatus === "ONLINE" && fresh);
  const offline = source === "LIVE" && (s.systemStatus === "OFFLINE" || live.status !== "Connected");
  badge.textContent = !healthy ? offline ? "LIVE · Offline" : live.telemetry(APP.telemetry).freshness === "stale" ? "LIVE · Dữ liệu cũ" : "LIVE · Chờ dữ liệu mới"
    : (source === "DEMO" ? "DEMO · " : "LIVE · ") + (waterCondition || "Chờ mẫu");
  badge.dataset.tone = !healthy ? "neutral" : s.dangerLatched || s.floorWet || s.sensorValid===false || s.pumpSafetyStatus==="FLOAT_CONFLICT" ? "danger" : { flood: "danger", warning: "warning", safe: "success", unknown: "neutral" }[floodDisplayBand(p,s.basementFloodDepthCm)];
  const liveMode = source === "LIVE";
  if (liveMode) { renderLive(s); cloud?.renderLive(s); }
  const modeChoices = $(liveMode ? "#live-hysteresis" : "#auto").parentElement;
  if (modeChoices.nextElementSibling !== thresholdControls.element) modeChoices.after(thresholdControls.element);
  thresholdControls.element.dataset.liveThresholds = String(liveMode);
  const selectedHysteresis = liveMode ? live.thresholdsSelected : s.controlMode === "AUTO" && s.autoStrategy === "HYSTERESIS";
  thresholdControls.update(source, s.thresholds,
    liveMode ? live.controlBlocker("SET_THRESHOLDS", s.thresholds ?? DEFAULT_THRESHOLDS)
      : cloud?.sharing && !cloud.canEdit ? "BUSY" : null,
    selectedHysteresis, liveMode && (!fresh || live.thresholdSyncBlocked),
    command => liveMode ? live.commandStatus(command) : command.status);
  $("#clock").textContent = time(sim.simulationTime);
  $("#pause-label").textContent = sim.simulationStatus === "paused" ? "Tiếp tục" : "Tạm dừng";
  const sharedReadOnly = Boolean(cloud?.sharing && !cloud.canEdit);
  $("#pause").disabled = sharedReadOnly || ["ready", "completed"].includes(sim.simulationStatus);
  for (const id of ["start", "reset", "speed", "auto", "auto-drain", "manual", "intensity",
    "initial", "rain-on", "pump-on", "pump-off"]) {
    $("#" + id).disabled = sharedReadOnly;
  }
  rainPresets.forEach(button => { button.disabled = sharedReadOnly; });
  $("#start-label").textContent = sim.simulationStatus === "completed" ? "Chạy lại" : "Chạy mô phỏng";
  const phase =
    sim.stage === 4
      ? (sim.scenarioName === "hysteresis"
        ? `Hoàn tất Hysteresis · Đầy hố thu ${formatFillPct(sim.waterLevel)} (ngưỡng tắt ${sim.thresholds.pumpOffThreshold}%) · Bơm đã tắt`
        : "Hoàn tất · Dừng ở 12 cm, còn 172,8 L")
        : sim.stage === 2 && sim.scenarioName === "storm"
          ? labels[sim.metrics.floodState] + " · Mưa vượt công suất bơm"
        : sim.stage === 3
          ? (sim.autoStrategy === "DRAIN" ? "03 / Tạnh mưa · Xả đến 12 cm" : "03 / Bơm đang xả · Độ đầy hố giảm về " + sim.thresholds.pumpOffThreshold + "%")
          : sim.stage === 2
            ? (sim.autoStrategy === "DRAIN" ? "02 / Mưa · Bật bơm ở 18 cm" : "02 / Mưa · Độ đầy hố đến " + sim.thresholds.pumpOnThreshold + "%")
            : sim.stage === 1
              ? sim.scenarioName === "storm" ? "Tầng hầm khô · Chờ mưa" : "Khởi tạo · Chờ mưa"
              : sim.simulationStatus === "ready" ? "Sẵn sàng" : "Chạy tự do";
  $("#stage").textContent = sim.simulationStatus === "paused" ? "Đã tạm dừng · " + phase : phase;
  for (const [id, selected] of [["auto", sim.controlMode === "AUTO" && sim.autoStrategy === "HYSTERESIS"], ["auto-drain", sim.controlMode === "AUTO" && sim.autoStrategy === "DRAIN"], ["manual", sim.controlMode === "MANUAL"]]) {
    $("#" + id).classList.toggle("active", selected);
    $("#" + id).setAttribute("aria-pressed", String(selected));
  }
  if (!cloud?.sharing || document.activeElement !== $("#intensity")) {
    $("#intensity").value = String(sim.rainPercent);
  }
  if (document.activeElement !== $("#initial")) $("#initial").value = String(sim.waterHeightCm);
  $("#height-draft").value = $("#initial").value;
  $("#speed").value = String(sim.simulationSpeed);
  $("#intensity").style.setProperty("--rain-fill", sim.rainPercent + "%");
  $("#rain-percent").textContent = sim.rainPercent*2 + " mm/h";
  rainPresets.forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.rain) === sim.rainPercent)));
  $("#flow-in").textContent = sim.inflowRate.toFixed(1);
  $("#flow-out").textContent = sim.pumpOutflow.toFixed(1);
  $("#flow-net").textContent = (sim.inflowRate - sim.pumpOutflow).toFixed(1);
  $("#flow-overflow").textContent = sim.overflowRate.toFixed(1);
  $("#flow-overflow-total").textContent = sim.overflowTotal.toFixed(1);
  const overloaded = sim.pumpState && sim.inflowRate > FLOW.pumpCapacity;
  const atLimit = sim.waterHeightCm >= 346;
  const overflowing = sim.overflowRate > 1e-8;
  // Over the whole floor a 2.5 L/s surplus raises the surface by only 0.003 cm/s.
  const trend = sim.levelTrend > 1e-8 ? "Nước đang dâng" : sim.levelTrend < -1e-8 ? "Đang thoát nước" : "Mực nước ổn định";
  const waterStatus = labels[sim.metrics.floodState];
  $("#flow-trend").textContent = atLimit
    ? `NGẬP TỐI ĐA · ${overflowing ? "VƯỢT KHẢ NĂNG THOÁT NƯỚC" : "Đạt giới hạn ngập của mô hình"}`
    : `${waterStatus} · ${trend}${overloaded ? " · Nước vào vượt công suất bơm" : ""}`;
  $("#flow-trend").classList.toggle("flow-warning", overloaded || sim.waterHeightCm >= 54);
  $("#manual-controls").hidden = sim.controlMode !== "MANUAL";
  $("#next-step").hidden = cloud?.sharing || $("#demo-kind").value !== "guided";
  $("#demo-kind").disabled = Boolean(cloud?.sharing);
  $("#overflow-metric").hidden = !atLimit && !overflowing;
  $("#chart-time").textContent =
    source === "DEMO" ? "Thời gian mô phỏng" : "Timestamp thực";
  const ev = source === "DEMO" ? sim.events : live.events;
  if (!$("#events-card").hidden) $("#events").replaceChildren(
    ...ev.slice(0, expanded ? 100 : 4).map((e) => {
      const row = document.createElement("tr");
      let status = "–";
      if (e.topic === "system/status" || e.topic === "pump/state") {
        status = e.payload;
      } else if (source === "LIVE" && e.topic === "app/status") {
        status = JSON.parse(e.payload).online ? "ONLINE" : "OFFLINE";
      } else if (source === "LIVE" && e.topic === "app/control/result") {
        status = JSON.parse(e.payload).status;
      }
      for (const value of [
        typeof e.time === "number" ? time(e.time) : e.time,
        e.topic,
        source === "DEMO" ? "SIMULATED" : "LIVE",
        e.payload,
        status,
      ]) {
        row.insertCell().textContent = value;
      }
      return row;
    }),
  );
  $("#decision").textContent =
    (source === "LIVE" ? liveDecision(s) : decisionText(s)) + " · Đường tín hiệu là minh họa, không đo điện thực.";
  $("#checkpoint").textContent = director.checkpoint
    ? `${director.checkpoint.title} · Hố ${formatFillPct(director.checkpoint.level)}${director.manual ? " · Camera thủ công" : ""}`
    : "";
  $("#next-step").disabled = !director.waiting;
  $("#resume-camera").disabled = !director.manual || !director.enabled;
  if (selected && $("#detail p")) $("#detail p").textContent = detailInfo(s)[selected][1];
  chart(s);
}
let prev = performance.now(),
  ui = 0;
function frame(now) {
  const elapsed = (now - prev) / 1000;
  const dt = document.hidden ? 0 : Math.min(2, Math.max(0, elapsed));
  prev = now;
  if (source === "DEMO" && !cloud?.sharing) sim.advance(dt);
  let s = state();
  if (source === "DEMO") {
    if (!cloud?.sharing) demoNotifications.observe(sim);
    const camera = director.takeCamera(sim, now / 1000);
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
    deviceLabelsToggle.checked,
  );
  if (now - ui > 180) {
    render();
    ui = now;
  }
  requestAnimationFrame(frame);
}
if (import.meta.env.VITE_WEB_SESSION === "true") {
  cloud = bindCloudSimulation({ demoPanel: $("#controls"), livePanel: telemetryCard, onDemo(snapshot) {
    if (!snapshot) {
      sim = localSim;
      return;
    }
    if (sim !== sharedSim) {
      demoNotifications.reset();
      director.reset(false, { keepCamera: true });
    }
    const { active, waterLevel, rainPercent, ...fields } = snapshot;
    Object.assign(sharedSim, fields);
    sim = sharedSim;
    if (source === "DEMO") director.observe(sharedSim);
  }});
  void mountWebAccount(document.querySelector("header"), () => live.disconnect());
  for (const selector of ["#live-pump-on", "#live-pump-off", "#live-hysteresis", "#live-drain"]) {
    $(selector).dataset.operatorOnly = "";
  }
}
const mobileView = new URLSearchParams(location.search).get("mobile");
if (import.meta.env.VITE_MQTT_ENDPOINT && mobileView === "live") {
  switchSource("LIVE");
  connectLive();
} else if (mobileView === "telegram") {
  requestAnimationFrame(() => telegramCard.scrollIntoView({ block: "start" }));
}
render();
requestAnimationFrame(frame);
document.addEventListener("visibilitychange", () => { prev = performance.now(); });
window.addEventListener("beforeunload", () => {
  live.disconnect();
  scene?.dispose();
});


