import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { WATER, waterSurfaceHeight, sceneInstrumentState } from "../src/water-model.js";
import { createWaterInstrumentation } from "../src/water-instrumentation.js";
import { createSceneDevices } from "../src/scene-devices.js";
import { applySceneLabelPositions } from "../src/scene-label-layout.js";
import { createRainParticles } from "../src/scene.js";

const pair = { pumpOnThreshold: 70, pumpOffThreshold: 40 };
const demo = { source: "DEMO", controlMode: "AUTO", autoStrategy: "HYSTERESIS", thresholds: pair };

test("wet frames update Three.js rain geometry in DEMO and LIVE and dry frames hide it", () => {
  const scene = new T.Scene();
  const update = createRainParticles(scene);
  const [rain] = scene.children;
  const position = rain.geometry.getAttribute("position");
  position.setXYZ(0, 6, 12, 0);
  position.setXYZ(1, 5.96, 12.32, 0);

  for (const [state, count] of [
    [{ ...demo, rainEnabled: true, rainPercent: 25 }, 400],
    [{ ...demo, rainEnabled: true, rainPercent: 50 }, 800],
    [{ ...demo, rainEnabled: true, rainPercent: 75 }, 1200],
    [{ ...demo, rainEnabled: true, rainPercent: 100 }, 1600],
    [{ source: "LIVE", rainEnabled: true }, 1040],
    [{ source: "LIVE", rainEnabled: false }, 0],
    [{ source: "LIVE", rainEnabled: null }, 0],
  ]) {
    const y = position.getY(0);
    const version = position.version;
    assert.equal(update(state, 0.016).rainCount, count);
    assert.equal(rain.visible, count > 0);
    assert.equal(rain.geometry.drawRange.count, count * 2);
    assert.equal(position.version, version + Number(count > 0));
    assert.equal(position.getY(0) < y, count > 0);
  }
});

test("physical scale and moving marker use the shared surface height at all requested levels", () => {
  const original = globalThis.document;
  globalThis.document = { createElement: () => ({
    dataset: {}, getContext: () => ({ fillRect() {}, fillText() {} }),
  }) };
  try {
    const scene = new T.Scene();
    const instruments = createWaterInstrumentation(scene, { append() {} });
    const find = name => scene.getObjectByName(name);
    for (const cm of [0,12,24,42,60,90,120]) {
      for (const prefix of ["Gauge ","Scale number "]) {
        const tick = find(prefix+cm+" cm");
        assert.ok(tick.visible);
        assert.equal(tick.position.y,waterSurfaceHeight(0,cm));
      }
    }
    for (const p of [0, 5, 10, 20, 40, 46.2, 50, 70, 90, 100]) {
      const height = waterSurfaceHeight(p);
      instruments.update({ ...demo, waterLevel: p }, height);
      assert.equal(find("Current water marker").position.y, height);
      assert.equal(instruments.readout.textContent, "Hố " + String(p).replace(".", ",") + "%");
      assert.equal(find("Sump water").visible, p > 0);
      if (p > 0) {
        const pit = find("Sump water");
        assert.ok(Math.abs(pit.position.y + pit.scale.y/2 - Math.min(height, WATER.floor)) < 1e-9);
      }
    }
    for (const [p, text] of [[0.01, "Hố <0,1%"], [99.99, "Hố >99,9%"]]) {
      instruments.update({ ...demo, waterLevel: p }, waterSurfaceHeight(p));
      assert.equal(instruments.readout.textContent, text);
    }
    instruments.update({ ...demo, waterLevel: 50, thresholds: { pumpOnThreshold: 65, pumpOffThreshold: 35 } }, waterSurfaceHeight(50));
    assert.equal(find("Pump on threshold"), undefined);
    assert.equal(find("Pump off threshold"), undefined);
    assert.equal(find("Current water marker").position.y, waterSurfaceHeight(50));
    for (const variant of [{ controlMode: "MANUAL" }, { autoStrategy: "DRAIN" },
      { source: "LIVE", systemStatus: "OFFLINE" }, { source: "LIVE", systemStatus: "ONLINE", waterLevel: null }]) {
      const state = sceneInstrumentState({ ...demo, waterLevel: 50, ...variant });
      instruments.update(state, waterSurfaceHeight(state.waterLevel));
      if (variant.source === "LIVE") {
        assert.equal(find("Current water marker").visible, false);
        assert.equal(find("Sump water").visible, false);
      }
    }
  } finally { globalThis.document = original; }
});

function makeEquipment(t) {
  const original = globalThis.document;
  globalThis.document = { createElement() {
    const printed = [];
    return { printed, getContext: () => ({ fillRect() {}, fillText(value) { printed.push(value); } }) };
  } };
  t.after(() => { globalThis.document = original; });
  const scene = new T.Scene(), architecture = new T.Group();
  scene.add(architecture);
  const mesh = (geometry, x, y, z, material, parent = scene) => {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  };
  const equipment = createSceneDevices(scene, architecture, {
    box: (w,h,d,x,y,z,m,p) => mesh(new T.BoxGeometry(w,h,d),x,y,z,m,p),
    cyl: (r,h,x,y,z,m,p) => mesh(new T.CylinderGeometry(r,r,h),x,y,z,m,p),
    mat: (color, roughness = 0.6, metalness = 0) => new T.MeshStandardMaterial({color, roughness, metalness}),
  });
  return { scene, equipment };
}

test("cabinet clears maximum water and alert lamps follow physical flood bands", t => {
  const { scene, equipment } = makeEquipment(t);
  const cabinet = scene.getObjectByName("IoT control cabinet");
  assert.ok(new T.Box3().setFromObject(cabinet).min.y > waterSurfaceHeight(100));
  const probe = new T.Box3().setFromObject(equipment.probe);
  assert.ok(Math.abs(probe.min.y-WATER.floor-.9)<.001);
  assert.equal(equipment.probe.geometry.type, "CylinderGeometry");
  const post = new T.Box3().setFromObject(equipment.probePost);
  const radius = (probe.min.y-WATER.bottom)*Math.tan(Math.PI/24);
  assert.ok(equipment.probe.position.x-post.max.x>radius);
  assert.ok(equipment.probe.position.x-radius>WATER.pitX-.6);
  assert.ok(equipment.probe.position.z+radius<WATER.pitZ+.6);
  assert.equal(equipment.anchor.water[0], equipment.probe.position.x);
  assert.equal(equipment.anchor.water[2], equipment.probe.position.z);
  assert.ok(probe.containsPoint(new T.Vector3(...equipment.anchor.water)));
  assert.ok(Math.hypot(equipment.probe.position.x - WATER.pitX,
    equipment.probe.position.z - WATER.pitZ) > 0.35);
  assert.ok(probe.min.y > -0.405); // The sump pump base ends at this height.
  assert.equal(scene.getObjectByName("Water level signal cable").material.color.getHexString(), "172328");
  assert.ok(equipment.rainBoard.getWorldPosition(new T.Vector3()).y > 7.5);
  const lit = () => ["safe", "warning", "flood"].filter(band =>
    scene.getObjectByName("Water alert " + band).material.emissiveIntensity > 0);
  for (const [waterLevel, band, basementFloodDepthCm] of [[0,"safe",0],[70,"safe",0],[90,"warning",0],[100,"warning",0],[100,"flood",1]]) {
    equipment.update({...demo,waterLevel,basementFloodDepthCm});
    assert.deepEqual(lit(), [band]);
  }
  equipment.update(sceneInstrumentState({ ...demo, source: "LIVE", systemStatus: "OFFLINE", waterLevel: 90, pumpState: true }));
  assert.deepEqual(lit(), []);
  assert.equal(equipment.pumpLamp.material.emissiveIntensity, 0);
});

test("cabinet face displays live or demo water independently of floating labels", t => {
  const { scene, equipment } = makeEquipment(t);
  const display = scene.getObjectByName("Cabinet water level display");
  assert.ok(display.isMesh);
  assert.equal(display.parent.name, "IoT control cabinet");
  scene.updateMatrixWorld(true);
  assert.ok(new T.Box3().setFromObject(display).min.y > waterSurfaceHeight(100));
  const end = display.material.map.image.printed;
  const start = equipment.probe.position.clone();
  assert.equal(end.at(-1), "--");
  for (const [source, systemStatus, waterLevel, value] of [
    ["DEMO", null, 46.2, "46.2%"],
    ["DEMO", null, 48.4, "48.4%"],
    ["LIVE", "ONLINE", 70, "70.0%"],
    ["LIVE", "OFFLINE", 70, "--"],
    ["LIVE", "ONLINE", null, "--"],
    ["LIVE", "ONLINE", 0, "0.0%"],
  ]) {
    equipment.update(sceneInstrumentState({ ...demo, source, systemStatus, waterLevel }));
    assert.equal(end.at(-1), value);
    const count = end.length;
    const label = { el: { style: {} } };
    applySceneLabelPositions([label], [null]);
    equipment.update(sceneInstrumentState({ ...demo, source, systemStatus, waterLevel }));
    assert.equal(label.el.style.visibility, "hidden");
    assert.ok(display.visible);
    assert.equal(end.length, count);
    assert.ok(equipment.probe.position.equals(start));
  }
});
