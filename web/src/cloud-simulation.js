export function bindCloudSimulation({ demoPanel, livePanel, onDemo }) {
  let account, sharing = false, chosen = false, revision = 0;
  let busy = false, checking = false, environment;
  const demo = document.createElement("div");
  demo.className = "cloud-simulation";
  demo.innerHTML = '<label><input type="checkbox" data-shared> Đồng bộ với Mobile</label> <span role="status"></span>';
  const live = document.createElement("fieldset");
  live.className = "cloud-simulation";
  live.innerHTML = '<legend>Môi trường Wokwi</legend><p role="status"></p>' +
    '<label>Cao từ đáy hố <output>—</output><input type="range" min="0" max="125"></label>' +
    '<label><input type="checkbox" data-rain-switch> Mưa</label> ' +
    '<label>Chế độ <select><option value="AUTO">Auto</option><option value="MANUAL">Manual</option></select></label>';
  demoPanel.querySelector(".section-title").after(demo);
  livePanel.querySelector(".section-title").after(live);
  const toggle = demo.querySelector("input");
  const demoMessage = demo.querySelector("span");
  const environmentMessage = live.querySelector("p");
  const water = live.querySelector('input[type="range"]');
  const rain = live.querySelector('input[type="checkbox"]');
  const mode = live.querySelector("select");
  const output = live.querySelector("output");
  let dragging = false, environmentFeedback = "";

  async function request(path, body, query = "") {
    const response = await fetch("/api/iot/" + path + query, {
      cache: "no-store", signal: AbortSignal.timeout(5000),
      ...(body && { method: "POST", headers: { "Content-Type": "application/json", "X-Iot-CSRF": account.csrf },
        body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  }
  async function refresh() {
    if (!account || checking || document.hidden) return;
    checking = true;
    const version = revision;
    try {
      if (!livePanel.hidden) environment = await request("environment");
      else if (!demoPanel.hidden && (sharing || !chosen)) {
        const state = await request("demo");
        if (version !== revision || busy) return;
        if (state.active) {
          sharing = toggle.checked = true;
          demoMessage.textContent = "Đang dùng phiên chung";
          onDemo(state);
        } else if (sharing) {
          onDemo(null);
          demoMessage.textContent = "Phiên chung đã kết thúc";
        }
      }
    } catch {
      if (!livePanel.hidden) environment = null;
      else if (sharing) demoMessage.textContent = "Mất kết nối phiên chung";
    } finally {
      checking = false;
    }
  }
  async function demoCommand(cmd, value) {
    if (account?.role !== "operator" || busy) return false;
    busy = true;
    revision++;
    try {
      const state = await request("demo", { cmd, value });
      if (sharing) onDemo(state);
      demoMessage.textContent = "Đang dùng phiên chung";
      return true;
    } catch {
      demoMessage.textContent = "Chưa áp dụng thay đổi";
      return false;
    } finally { busy = false; }
  }
  toggle.onchange = async () => {
    chosen = true;
    revision++;
    sharing = toggle.checked;
    if (!sharing) {
      onDemo(null);
      demoMessage.textContent = "";
    } else if (account?.role === "operator") {
      await demoCommand("JOIN");
    } else await refresh();
  };
  async function environmentCommand(cmd, value) {
    if (account?.role !== "operator" || !environment?.ready || busy) return;
    busy = true;
    environmentFeedback = "Đang chờ ESP32 xác nhận…";
    const reqId = crypto.randomUUID();
    try {
      let result = await request("environment", { reqId, cmd, value });
      const deadline = performance.now() + 15500;
      while (["PENDING", "RUNNING"].includes(result.status) && performance.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 550));
        result = await request("environment", null, "?id=" + reqId);
      }
      environmentFeedback = result.status === "APPLIED" ? "Đã xác nhận qua Serial ESP32" : "ESP32 chưa xác nhận";
    } catch {
      environmentFeedback = "Không gửi được yêu cầu hoặc mất kết nối";
    } finally { busy = false; }
  }
  water.oninput = () => { dragging = true; output.value = water.value + " cm"; };
  water.onchange = () => { dragging = false; void environmentCommand("SET_HEIGHT_CM", water.valueAsNumber); };
  water.onblur = () => { dragging = false; };
  live.onpointercancel = () => { dragging = false; };
  rain.onchange = () => void environmentCommand("SET_RAIN", rain.checked);
  mode.onchange = () => void environmentCommand("SET_MODE", mode.value);
  document.addEventListener("iot-web-account", event => { account = event.detail; void refresh(); });
  setInterval(() => void refresh(), 650);
  return {
    get sharing() { return sharing; },
    get canEdit() { return account?.role === "operator" && !busy; },
    demoCommand,
    renderLive(state) {
      const canWrite = account?.role === "operator" && environment?.ready && (state.waterHeightCm != null || state.sensorStatus==="OUT_OF_RANGE") && !busy;
      water.disabled = !canWrite;
      mode.disabled = !canWrite || !environment.switches;
      rain.indeterminate = state.rainEnabled == null;
      rain.disabled = mode.disabled || rain.indeterminate;
      if (!dragging && !busy) {
        water.value = state.waterHeightCm ?? 0;
        output.value = state.waterHeightCm == null ? "—" : Math.round(state.waterHeightCm) + " cm";
      }
      rain.checked = state.rainEnabled === true;
      mode.value = state.controlMode === "MANUAL" ? "MANUAL" : "AUTO";
      environmentMessage.textContent = !environment?.connected ? "Controller mất kết nối" :
        !environment.ready ? "Controller đang chờ thiết bị" :
        environmentFeedback || (environment.status === "AUTOMATIC" ? "Mô phỏng tự động" :
          environment.status === "MANUAL" ? "Điều chỉnh thủ công" : "Controller tạm dừng");
    },
  };
}
