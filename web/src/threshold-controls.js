
import { DEFAULT_THRESHOLDS, sameThresholds, validThresholds } from "./hysteresis.js";

const fields = [
  ["pumpOnThreshold", "Ngưỡng bật bơm"],
  ["pumpOffThreshold", "Ngưỡng tắt bơm"],
];

export function makeThresholdControls({ save, describe }) {
  const element = document.createElement("details");
  element.className = "hysteresis-settings";
  element.hidden = true;
  element.innerHTML = '<summary>Cấu hình ngưỡng Hysteresis</summary>' +
    '<fieldset><p data-applied></p>' +
    fields.map(([field, label]) =>
      '<label><span>' + label + '</span><output></output><input type="range" min="0" max="100" step="1" name="' + field + '"></label>'
    ).join("") +
    '<div class="threshold-actions"><button type="button" class="primary">Lưu cấu hình</button>' +
    '<button type="button" data-default>Khôi phục mặc định 70%/40%</button></div></fieldset><p data-message role="status"></p>';

  const sliders = [...element.querySelectorAll("input")];
  const applied = element.querySelector("[data-applied]");
  const message = element.querySelector("[data-message]");
  const saveButton = element.querySelector(".primary");
  const resetButton = element.querySelector("[data-default]");
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let source, confirmed, blocker, stale, request, status, failure, dirty;

  const draft = () => Object.fromEntries(sliders.map(input => [input.name, input.valueAsNumber]));
  const setDraft = pair => {
    sliders.forEach(input => { input.value = pair[input.name]; });
    dirty = false;
  };
  function paint() {
    const pair = draft();
    const valid = validThresholds(pair);
    for (const input of sliders) {
      setText(input.previousElementSibling, input.value + "%");
      input.setAttribute("aria-invalid", String(!valid));
    }
    setText(applied, confirmed
      ? (stale ? "Xác nhận lần cuối" : "Đang áp dụng") + " · Bật " +
        confirmed.pumpOnThreshold + "% / Tắt " + confirmed.pumpOffThreshold + "%"
      : "Chưa có cấu hình do ESP32 xác nhận");
    sliders.forEach(input => { input.disabled = Boolean(blocker); });
    saveButton.disabled = Boolean(blocker) || !valid || sameThresholds(confirmed, pair);
    resetButton.disabled = Boolean(blocker) || (sameThresholds(confirmed, DEFAULT_THRESHOLDS) && !dirty);
    setText(message, !valid ? "Ngưỡng tắt phải nhỏ hơn ngưỡng bật." :
      failure || (status === "APPLIED" ? (source === "DEMO" ? "Đã lưu cấu hình DEMO." : "ESP32 đã xác nhận cấu hình.") :
      status ? describe(status, request?.reason) : blocker ? describe(blocker) : ""));
  }
  function submit(pair) {
    if (blocker || !validThresholds(pair)) return;
    failure = "";
    try {
      request = save(source, pair);
      status = request ? "PENDING" : "APPLIED";
      if (!request) {
        confirmed = pair;
        setDraft(pair);
      } else blocker = "BUSY";
    } catch (error) {
      status = null;
      failure = describe(error.message);
    }
    paint();
  }
  sliders.forEach(input => input.addEventListener("input", () => {
    dirty = true;
    status = failure = null;
    paint();
  }));
  saveButton.onclick = () => submit(draft());
  resetButton.onclick = () => {
    setDraft(DEFAULT_THRESHOLDS);
    if (sameThresholds(confirmed, DEFAULT_THRESHOLDS)) {
      status = failure = null;
      paint();
    } else submit(DEFAULT_THRESHOLDS);
  };

  return {
    element,
    update(nextSource, nextConfirmed, nextBlocker, visible, isStale, commandStatus) {
      element.hidden = !visible;
      if (source !== nextSource) {
        source = nextSource;
        request = status = failure = null;
        setDraft(nextConfirmed ?? DEFAULT_THRESHOLDS);
        element.open = false;
      }
      if (request) {
        status = commandStatus(request);
        if (status === "APPLIED") {
          setDraft(nextConfirmed ?? request.thresholds);
          request = null;
        }
      }
      if (!dirty && nextConfirmed && !sameThresholds(confirmed, nextConfirmed)) setDraft(nextConfirmed);
      confirmed = nextConfirmed;
      blocker = nextBlocker;
      stale = isStale;
      if (visible) paint();
    },
  };
}
