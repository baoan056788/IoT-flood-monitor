import "./email-settings.css";

const endpoint = "/api/notifications/settings";
const states = {
  READY: "Sẵn sàng gửi email", DISABLED: "Đã tắt gửi email",
  NO_RECIPIENTS: "Không có người nhận. Email sẽ không được gửi.",
  SMTP_NOT_CONFIGURED: "Chưa cấu hình SMTP",
  CONFIG_ERROR: "Lỗi đọc cấu hình đã lưu. Email đang bị ngừng gửi.",
};

export function mountEmailSettings(container, { refreshIcons = () => {}, onSettings = () => {} } = {}) {
  const panel = document.createElement("section");
  panel.className = "card email-settings";
  panel.innerHTML = `
    <div class="section-title"><h3><i data-lucide="mail"></i>Thông báo Email</h3><span data-count>—/10 người nhận</span></div>
    <div id="email-settings-fields">
      <p data-status role="status">Thông báo LIVE</p>
      <fieldset disabled>
        <label class="email-switch">Bật thông báo Email <input data-enabled type="checkbox" role="switch"></label>
        <label class="email-switch">Gửi Email khi chạy DEMO <input data-demo-enabled type="checkbox" role="switch"></label>
        <ul data-recipients></ul>
        <div class="email-settings-row"><input id="new-notification-email" aria-label="Địa chỉ email người nhận" placeholder="Nhập email người nhận" type="email" maxlength="254" autocomplete="off">
        <button type="button" data-add>Thêm</button><button type="button" data-cancel hidden>Hủy sửa</button></div>
        <p data-input-error role="status"></p>
        <button type="button" data-save class="primary" disabled><i data-lucide="check"></i>Lưu cấu hình</button>
      </fieldset>
      <p data-message role="status" aria-live="polite"></p>
      <details><summary>Sự kiện và cài đặt</summary><ul data-events></ul><button type="button" data-reload><i data-lucide="rotate-ccw"></i>Tải lại cấu hình</button></details>
    </div>`;
  container.append(panel);
  const get = selector => panel.querySelector(selector);
  const fields = get("fieldset"), enabled = get("[data-enabled]"), input = get("input[type=email]");
  const demoEnabled = get("[data-demo-enabled]");
  const message = get("[data-message]"), save = get("[data-save]"), add = get("[data-add]"), cancel = get("[data-cancel]");
  let saved, draft, editing = null, busy = false;

  async function request(method = "GET", payload) {
    const headers = { "X-Iot-Admin": "1" };
    if (method === "PUT") Object.assign(headers, { "Content-Type": "application/json", "X-CSRF-Token": saved.csrfToken });
    const response = await fetch(endpoint, { method, headers, body: payload && JSON.stringify(payload), cache: "no-store", signal: AbortSignal.timeout(8000) });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw Error(result?.message || "Không kết nối được Node-RED QA.");
    return result;
  }

  const editable = result => ({ enabled: result.enabled, demoEnabled: result.demoEnabled === true, recipients: result.recipients.map(row => ({ ...row })) });
  const dirty = () => !!draft && JSON.stringify(draft) !== JSON.stringify(editable(saved));
  function render() {
    fields.disabled = busy || !draft;
    get("[data-reload]").disabled = busy;
    save.disabled = busy || !dirty() || editing !== null;
    if (!draft) return;
    get("[data-status]").textContent = (saved.demoEnabled ? "LIVE + DEMO" : "Thông báo LIVE") + " · " + (states[saved.service.state] || saved.service.state);
    enabled.checked = draft.enabled;
    demoEnabled.checked = draft.demoEnabled;
    get("[data-count]").textContent = `${draft.recipients.length}/10 người nhận`;
    add.disabled = editing === null && draft.recipients.length >= 10;
    add.textContent = editing === null ? "Thêm" : "Áp dụng sửa";
    cancel.hidden = editing === null;
    const list = get("[data-recipients]");
    list.replaceChildren(...draft.recipients.map((recipient, index) => {
      const item = document.createElement("li");
      const address = document.createElement("span");
      address.textContent = recipient.email;
      const actions = document.createElement("div");
      for (const action of ["Sửa", "Xóa"]) {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = action === "Sửa" ? '<i data-lucide="pencil"></i>' : '<i data-lucide="trash-2"></i>';
        button.title = action;
        button.classList.toggle("delete-recipient", action === "Xóa");
        button.setAttribute("aria-label", `${action} ${recipient.email}`);
        button.onclick = () => {
          if (action === "Sửa") {
            editing = index;
            input.value = recipient.email;
            input.focus();
          } else {
            if (!confirm(`Xóa ${recipient.email} khỏi danh sách nhận thông báo?`)) return;
            draft.recipients.splice(index, 1);
            resetEditor();
            message.textContent = "Đã xóa trong bản nháp. Bấm Lưu cấu hình để áp dụng.";
          }
          render();
        };
        actions.append(button);
      }
      const envelope = document.createElement("i");
      envelope.setAttribute("data-lucide", "mail");
      item.append(envelope, address, actions);
      return item;
    }));
    refreshIcons();
  }

  function resetEditor() { editing = null; input.value = ""; input.setCustomValidity(""); get("[data-input-error]").textContent = ""; }
  function accept(result) {
    saved = result;
    draft = editable(result);
    onSettings(result);
    const items = result.events.map(event => {
      const item = document.createElement("li");
      item.textContent = event;
      return item;
    });
    get("[data-events]").replaceChildren(...items);
    resetEditor();
  }
  async function load() {
    if ((dirty() || editing !== null) && !confirm("Bỏ thay đổi chưa lưu và tải lại?")) return;
    busy = true; render(); message.textContent = "Đang tải cấu hình…";
    try { accept(await request()); message.textContent = ""; }
    catch (error) { message.textContent = error.message; }
    finally { busy = false; render(); }
  }
  get("[data-reload]").onclick = load;
  enabled.onchange = () => { draft.enabled = enabled.checked; message.textContent = "Thay đổi chưa lưu."; render(); };
  demoEnabled.onchange = () => { draft.demoEnabled = demoEnabled.checked; message.textContent = "Thay đổi chưa lưu."; render(); };
  input.oninput = () => { input.setCustomValidity(""); get("[data-input-error]").textContent = ""; };
  input.onkeydown = event => { if (event.key === "Enter") { event.preventDefault(); if (!add.disabled) add.click(); } };
  cancel.onclick = () => { resetEditor(); render(); };
  add.onclick = () => {
    const email = input.value.trim().toLowerCase();
    input.setCustomValidity(!email || !email.split("@")[1]?.includes(".") ? "Nhập địa chỉ email hợp lệ." :
      draft.recipients.some((r, i) => i !== editing && r.email === email) ? "Email này đã có trong danh sách." : "");
    if (!input.checkValidity()) {
      get("[data-input-error]").textContent = input.validationMessage;
      input.focus();
      return;
    }
    if (editing === null) draft.recipients.push({ email });
    else draft.recipients[editing].email = email;
    resetEditor();
    message.textContent = "Thay đổi chưa lưu.";
    render();
  };
  save.onclick = async () => {
    busy = true; render(); message.textContent = "Đang lưu cấu hình…";
    try { accept(await request("PUT", { ...draft, revision: saved.revision })); message.textContent = "Đã lưu. Danh sách mới áp dụng ngay."; }
    catch (error) { message.textContent = error.message + " Thay đổi vẫn ở bản nháp."; }
    finally { busy = false; render(); }
  };
  void load();
  return panel;
}
