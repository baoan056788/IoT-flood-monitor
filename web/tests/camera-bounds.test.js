import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMERA_PRESETS, ORBIT_LIMITS, constrainCamera, createCameraCollider } from "../src/camera-bounds.js";
import { createSceneDevices } from "../src/scene-devices.js";
import { createWaterInstrumentation } from "../src/water-instrumentation.js";

async function loadRoom() {
  const bin = await readFile(new URL("../public/assets/residence.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), "");
  return scene;
}

test("the orbit sweep stops at walls, equipment and floor even on large steps", () => {
  const room = new T.Group();
  function box(w, h, d, x, y, z) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d));
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  }
  const clear = createCameraCollider([
    box(.08, 3, 6, 0, 1.5, 0),
    box(.65, .9, .65, -1, .70, 0),
  ]);
  const from = new T.Vector3(-2, 1, 0);
  const throughPump = new T.Vector3(-.4, 1, 0);
  assert.ok(constrainCamera(throughPump, from, clear));
  assert.ok(throughPump.x < -1.32 && clear(throughPump));
  const acrossWall = new T.Vector3(2, 1, 1.5);
  assert.ok(constrainCamera(acrossWall, new T.Vector3(-2, 1, 1.5), clear));
  assert.ok(acrossWall.x < -.04 && clear(acrossWall));
  const orbit = new T.Vector3(-2, 1.25, -1.4);
  assert.equal(constrainCamera(orbit, from, clear), false);
  assert.equal(orbit.z, -1.4);
  const down = new T.Vector3(-2, -5, 0);
  constrainCamera(down, from, clear);
  assert.equal(down.y, .25);
});

test("OrbitControls accepts views from all quadrants and zooms close to a cabinet", () => {
  const camera = new T.PerspectiveCamera();
  const controls = new OrbitControls(camera);
  Object.assign(controls, ORBIT_LIMITS);
  controls.target.set(0, 2, 0);
  for (const [x,z] of [[1,1],[-1,1],[-1,-1],[1,-1]]) {
    camera.position.set(2*x,1,2*z);
    controls.update();
    assert.equal(Math.sign(camera.position.x), x);
    assert.equal(Math.sign(camera.position.z), z);
    assert.ok(camera.position.y < controls.target.y);
  }
  camera.position.set(.1,2,0);
  controls.update();
  assert.ok(Math.abs(camera.position.distanceTo(controls.target) - 1.05) < 1e-8);
  camera.position.set(50,2,0);
  controls.update();
  assert.ok(Math.abs(camera.position.distanceTo(controls.target) - 39) < 1e-8);
});

test("presets clear the house geometry and frame the cabinet, scale and sump", async t => {
  const room = await loadRoom();
  const architecture = new T.Group();
  room.add(architecture);
  const saved = globalThis.document;
  globalThis.document = { createElement: () => ({
    dataset: {}, getContext: () => ({ fillRect() {}, fillText() {} }),
  }) };
  t.after(() => { globalThis.document = saved; });
  function mesh(geometry, x, y, z, material, parent = room) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  const mat = color => new T.MeshStandardMaterial({ color });
  const box = (w,h,d,x,y,z,m,p) => mesh(new T.BoxGeometry(w,h,d),x,y,z,m,p);
  const cyl = (r,h,x,y,z,m,p) => mesh(new T.CylinderGeometry(r,r,h,24),x,y,z,m,p);
  createSceneDevices(room, architecture, { box, cyl, mat });
  createWaterInstrumentation(room, { append() {} });
  // Pump housing and the straight section of the discharge pipe.
  cyl(.65*.22,.15*.22,4,-.54,2.8,mat("#123345")).name = "Pump base";
  cyl(.38*.22,.65*.22,4,-.54+.4*.22,2.8,mat("#123345")).name = "Pump body";
  cyl(.29*.22,.5*.22,4,-.54+.95*.22,2.8,mat("#123345")).name = "Pump motor";
  cyl(.044,1.27,4,.365,2.8,mat("#123345")).name = "Riser";
  cyl(.044,2.8,4.8,2.8,2.8,mat("#123345")).name = "Outlet pipe";
  room.updateMatrixWorld(true);
  const solids = [];
  room.traverse(o => { if (o.isMesh &&
    !["Sump water", "Current water marker"].includes(o.name) && o.material !== undefined) solids.push(o); });
  const clear = createCameraCollider(solids);
  for (const [name, {position}] of Object.entries(CAMERA_PRESETS)) {
    assert.ok(clear(new T.Vector3(...position)), name + " camera collides");
  }
  const scalePoint = y => [4.449, y, 2.264];
  const samples = {
    esp: [
      ["screen", [4.958, 3.293, 1.917]],
      ["ESP32", [4.972, 3.225, 1.425]],
      ["relay", [4.932, 3.227, 1.667]],
    ],
    sensor: [
      ["120 cm", scalePoint(.64)], ["0 cm", scalePoint(-.56)],
      ["sump lip", scalePoint(.04)], ["danger", scalePoint(.34)],
      ["probe", [3.69, .962, 3.08]], ["cable at the probe", [3.55, 1.021, 3.08]],
    ],
    sump: [["probe", [3.69,.962,3.08]], ["pump", [4,-.452,2.88]]],
    pump: [["motor", [3.96,-.331,2.846]]],
    drain: [["outlet", [6.44, 4.39, 2.8]]],
    "rain-sensor": [["rain sensor", [-3, 7.738, 2.8]]],
  };
  for (const [name, points] of Object.entries(samples)) {
    const { position, target, fov = 39 } = CAMERA_PRESETS[name];
    for (const aspect of [1.55, .82]) {
      const camera = new T.PerspectiveCamera(fov, aspect, .1, 150);
      camera.zoom = Math.min(1, aspect / 1.1);
      camera.updateProjectionMatrix();
      camera.position.fromArray(position);
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      for (const [label, xyz] of points) {
        const point = new T.Vector3(...xyz);
        const projected = point.clone().project(camera);
        assert.ok(Math.abs(projected.x) < .97 && Math.abs(projected.y) < .97,
          name + " " + label + " outside frame at " + aspect + ": " + projected.toArray());
        const direction = point.clone().sub(camera.position);
        const ray = new T.Raycaster(camera.position, direction.clone().normalize(), 0, direction.length() - .018);
        const hit = ray.intersectObjects(solids, false).find(({ point: hitPoint, object }) => {
          const { x, y, z } = hitPoint;
          return !(["Basement_concrete", "Terrain_soil"].includes(object.name)
            && x > 3.4 && x < 4.6 && z > 2.2 && z < 3.4 && y > -.56 && y < .09);
        });
        const targetMesh = { probe: "SEN0627 · UART2", "cable at the probe": "Water level signal cable" }[label];
        assert.ok(!hit || hit.object.name === targetMesh,
          name + " " + label + " hidden behind " + (hit?.object.name || hit?.object.geometry.type) +
          " at " + hit?.point.toArray());
      }
    }
  }
});
