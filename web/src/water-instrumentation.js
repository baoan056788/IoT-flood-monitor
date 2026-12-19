import * as T from "three";
import { formatFillPct, WATER, waterSurfaceHeight, flowVisible, floodDisplayBand } from "./water-model.js";

const gaugeX = 4.53;
const gaugeZ = 2.23;
const steel = "#a6b4b8";

export function createWaterInstrumentation(scene, host) {
  const group = new T.Group();
  group.name = "Water instrumentation";
  scene.add(group);
  const materials = new Map();
  function box(w, h, d, x, y, z, color) {
    if (!materials.has(color)) {
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0.24 }));
    }
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), materials.get(color));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  // Pit liner has a front cutaway. The slab opening remains defined by the house asset.
  box(1.28, 0.07, 1.28, 4, WATER.bottom - 0.035, 2.8, "#586567");
  box(0.06, 0.6, 1.28, 3.37, -0.26, 2.8, "#899797");
  box(0.06, 0.6, 1.28, 4.63, -0.26, 2.8, "#899797");
  box(1.28, 0.6, 0.06, 4, -0.26, 2.17, "#899797");
  for (const x of [3.35, 4.65]) box(0.08, 0.08, 1.4, x, 0.07, 2.8, "#455a61");
  box(1.4, 0.08, 0.08, 4, 0.07, 2.1, "#455a61");

  const top = waterSurfaceHeight(100,125);
  const scaleBackground = "#f5f7f6";
  const scaleInk = "#101a20";
  box(0.42, top - WATER.bottom + 0.17, 0.055, gaugeX, (top + WATER.bottom) / 2, gaugeZ, scaleBackground);
  for (const y of [0.42, 0.65]) {
    box(0.70, 0.055, 0.065, 4.78, y, gaugeZ - 0.05, steel);
    box(0.05, 0.16, 0.135, 5.11, y, gaugeZ - 0.05, steel);
  }
  function printScaleNumber(percent, y) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    context.fillStyle = scaleBackground;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = scaleInk;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "bold 38px sans-serif";
    context.fillText(percent + " cm", 80, 33);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const face = new T.Mesh(new T.PlaneGeometry(0.23, 0.112),
      new T.MeshBasicMaterial({ map: texture, toneMapped: false }));
    face.name = "Scale number " + percent + " cm";
    face.position.set(gaugeX - 0.081, y, gaugeZ + 0.033);
    group.add(face);
  }

  for (const cm of [0,12,24,42,60,90,120]) {
    const y = waterSurfaceHeight(0,cm);
    const color = cm === 90 ? "#cc2020" : cm === 60 ? "#d97706" : cm === 42 ? "#007b80" : scaleInk;
    box(.17,.012,.01,gaugeX+.108,y,gaugeZ+.032,color).name = "Gauge "+cm+" cm";
    printScaleNumber(cm,y);
  }
  const colliders = group.children.slice();
  const marker = box(0.16, 0.033, 0.038, gaugeX+.112, WATER.bottom, gaugeZ + 0.064, "#097eaa");
  marker.name = "Current water marker";
  const readout = document.createElement("div");
  readout.className = "sensor-readout";
  host.append(readout);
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
  pitWater.name = "Sump water";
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

  return {
    colliders,
    readout,
    projectReadout(height, camera, target) {
      return target.set(gaugeX - 0.24, height, gaugeZ).project(camera);
    },
    update(s, height) {
      const level = s.waterLevel;
      marker.visible = level != null;
      marker.position.y = height;
      const depth = Math.max(0, Math.min(height, WATER.floor) - WATER.bottom);
      pitWater.visible = level != null && depth > 0;
      pitWater.scale.y = Math.max(0.001, depth);
      pitWater.position.y = WATER.bottom + depth / 2;
      const readoutText = level == null ? "Mực nước · —" : "Hố " + formatFillPct(level) + (s.basementFloodDepthCm>0 ? " · Sàn " + (s.basementFloodDepthCm < .1 ? "<0,1" : "+" + s.basementFloodDepthCm.toFixed(1)) + " cm" : "");
      if (readout.textContent !== readoutText) readout.textContent = readoutText;
      readout.dataset.band = floodDisplayBand(level,s.basementFloodDepthCm);
      const h = height, flow = flowVisible(s), t = s.simulationTime || 0;
      intake.forEach((m, i) => {
        m.visible = flow;
        const f = (t * 0.8 + i / 8) % 1,
          a = i * 2.4,
          r = 0.45 * (1 - f);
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
      readout.remove();
    },
  };
}
