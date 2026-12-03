import * as T from "three";
import { WATER, waterSurfaceHeight, flowVisible } from "./water-model.js";
export function createWaterInstrumentation(scene, host) {
  const group = new T.Group();
  scene.add(group);
  const owned = [];
  function box(w, h, d, x, y, z, color) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color, roughness: 0.6 }),
    );
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  // Pit liner has a front cutaway. The original architectural slab is locally cut in the asset material.
  box(1.28, 0.07, 1.28, 4, WATER.bottom - 0.035, 2.8, "#586567");
  box(0.06, 0.6, 1.28, 3.37, -0.26, 2.8, "#899797");
  box(0.06, 0.6, 1.28, 4.63, -0.26, 2.8, "#899797");
  box(1.28, 0.6, 0.06, 4, -0.26, 2.17, "#899797");
  for (const x of [3.35, 4.65]) box(0.08, 0.08, 1.4, x, 0.07, 2.8, "#455a61");
  box(1.4, 0.08, 0.08, 4, 0.07, 2.1, "#455a61");
  const gaugeX = 3.45,
    gaugeZ = 3.32;
  const gaugeBack = box(0.2, 1, 0.06, gaugeX, 0.04, gaugeZ, "#e1e8e7");
  const gaugeMarks = [];
  for (let p = 0; p <= 100; p += 10) {
    const color = p >= 70 ? "#ca624b" : p >= 40 ? "#c8a252" : "#37998e";
    const mesh = box(
      p % 20 === 0 ? 0.19 : 0.11,
      0.012,
      0.025,
      gaugeX,
      0,
      gaugeZ + 0.045,
      color,
    );
    gaugeMarks.push({ percent: p, mesh });
  }
  function label(text, color) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fffffff0";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = color;
    ctx.font = "bold 24px Arial";
    ctx.fillText(text, 8, 41);
    const tex = new T.CanvasTexture(c);
    owned.push(tex);
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: tex, depthTest: true }),
    );
    sprite.scale.set(0.9, 0.225, 1);
    group.add(sprite);
    return sprite;
  }
  for (const [p, text, color] of [
    [0, "0%", "#398f88"],
    [100, "100%", "#b64f3e"],
  ]) {
    const mesh = label(text, color);
    mesh.position.set(gaugeX - 0.58, 0, gaugeZ + 0.07);
    gaugeMarks.push({ percent: p, mesh });
  }
  const pumpTicks = [
    box(0.27, 0.022, 0.026, gaugeX + 0.18, 0, gaugeZ + 0.06, "#f2ea1e"),
    box(0.27, 0.022, 0.026, gaugeX - 0.18, 0, gaugeZ + 0.06, "#0c1b48"),
  ];
  const marker = box(0.3, 0.045, 0.06, gaugeX, 0.04, gaugeZ + 0.1, "#269c94");
  const readout = document.createElement("div");
  readout.className = "sensor-readout";
  host.append(readout);
  const overlay=document.createElement("div");overlay.className="gauge-overlay";overlay.innerHTML=`<b>SIMULATED · Water Sensor</b><div class="gauge-track"><span style="top:0">100%</span><span style="top:30%">70% · Ngập</span><span style="top:60%">40% · An toàn</span><em data-pump="on"></em><em data-pump="off"></em><span style="top:100%">0%</span><i></i></div><small></small><div class="gauge-pump-label"></div>`;host.append(overlay);
  const pumpMarks = [...overlay.querySelectorAll("[data-pump]")];
  const pumpLabel = overlay.querySelector(".gauge-pump-label");
  const note = document.createElement("div");
  note.className = "gauge-note";
  host.append(note);
  const pitWater = new T.Mesh(
    new T.BoxGeometry(1.2, 1, 1.2),
    new T.MeshPhysicalMaterial({
      color: "#147d89",
      transparent: true,
      opacity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
      depthWrite: false,
    }),
  );
  pitWater.position.set(4, 0, 2.8);
  group.add(pitWater);
  const intake = [];
  const geo = new T.SphereGeometry(0.045, 8, 6),
    material = new T.MeshBasicMaterial({ color: "#9cdeeb" });
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(geo, material);
    group.add(m);
    intake.push(m);
  }
  const splash = [];
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(geo, material);
    group.add(m);
    splash.push(m);
  }
  let prev = null;
  let previousSource;
  const metres = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return {
    update(s, camera, explain) {
      const level = s.waterLevel;
      overlay.hidden=level==null;overlay.querySelector("i").style.top=`${100-(level??0)}%`;overlay.querySelector("b").textContent=`${s.source} · ${level?.toFixed(1)??"—"}%`;
      if (s.source !== previousSource) {
        const top = waterSurfaceHeight(100, s.source);
        gaugeBack.scale.y = top - WATER.bottom + 0.08;
        gaugeBack.position.y = (top + WATER.bottom) / 2;
        for (const { percent, mesh } of gaugeMarks) mesh.position.y = waterSurfaceHeight(percent, s.source);
        overlay.querySelector("small").textContent = s.source === "DEMO" ? "Thang ngập chuẩn hóa" : "Phần trăm cảm biến";
        previousSource = s.source;
        prev = null;
      }
      const pair = s.controlMode === "AUTO" && s.autoStrategy === "HYSTERESIS" ? s.thresholds : null;
      const marks = [pair?.pumpOnThreshold, pair?.pumpOffThreshold];
      marks.forEach((percent, index) => {
        const tick = pumpTicks[index];
        tick.visible = explain && percent != null;
        pumpMarks[index].hidden = percent == null;
        if (percent != null) {
          tick.position.y = waterSurfaceHeight(percent, s.source);
          pumpMarks[index].style.top = (100 - percent) + "%";
        }
      });
      const pumpText = pair ? "Bơm · Bật " + pair.pumpOnThreshold + "% / Tắt " + pair.pumpOffThreshold + "%" : "";
      if (pumpLabel.textContent !== pumpText) pumpLabel.textContent = pumpText;
      const h = waterSurfaceHeight(level, s.source);
      note.textContent = s.source === "DEMO"
        ? `DEMO · ${level <= 0 ? "Khô" : h <= WATER.floor ? "Nước trong hố thu" : "Trên sàn " + metres.format(h - WATER.floor) + " m"} · 100% = ${metres.format(waterSurfaceHeight(100, "DEMO") - WATER.floor)} m trên sàn`
        : "LIVE · % từ ESP32. Chiều cao 3D chỉ minh họa, chưa hiệu chuẩn.";
      const flow = flowVisible(s),
        t = s.simulationTime || 0;
      gaugeBack.visible = explain;
      for (const { mesh } of gaugeMarks) mesh.visible = explain;
      marker.visible = explain && level != null;
      marker.position.y = h;
      marker.material.color.set(
        level >= 70 ? "#cb614b" : level >= 40 ? "#c39a43" : "#269c94",
      );
      const depth = Math.max(0, Math.min(h, WATER.floor) - WATER.bottom);
      pitWater.visible = level != null && depth > 0;
      pitWater.scale.y = Math.max(0.001, depth);
      pitWater.position.y = WATER.bottom + depth / 2;
      const p = new T.Vector3(gaugeX - 0.3, h, gaugeZ).project(camera);
      readout.hidden = level == null || p.z > 1;
      readout.style.left = `${(p.x * 0.5 + 0.5) * host.clientWidth}px`;
      readout.style.top = `${(-p.y * 0.5 + 0.5) * host.clientHeight}px`;
      const readoutText = explain
        ? `${s.source} · ${level?.toFixed(1) ?? "—"}% ${prev == null ? "" : level > prev ? "↑" : level < prev ? "↓" : "→"}`
        : `Mực nước · ${level?.toFixed(1) ?? "—"}%`;
      if (readout.textContent !== readoutText) readout.textContent = readoutText;
      if (level != null) prev = level;
      intake.forEach((m, i) => {
        m.visible = flow;
        const f = (t * 0.8 + i / 8) % 1,
          a = i * 2.4,
          r = 0.85 * (1 - f);
        m.position.set(
          4 + Math.cos(a) * r,
          h+.018-f*f*Math.max(0,h-WATER.intake),
          2.8 + Math.sin(a) * r,
        );
      });
      splash.forEach((m, i) => {
        m.visible = flow;
        const f = (t * 1.5 + i / 8) % 1,
          a = i * 2.4;
        m.position.set(
          7.15 + Math.cos(a) * f * 0.18,
          3.3 + Math.sin(f * Math.PI) * 0.13,
          2.8 + Math.sin(a) * f * 0.18,
        );
      });
    },
    dispose() {
      overlay.remove();readout.remove();
      note.remove();
      owned.forEach((t) => t.dispose());
    },
  };
}

