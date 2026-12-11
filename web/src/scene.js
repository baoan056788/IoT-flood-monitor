import { CAMERA_PRESETS, ORBIT_LIMITS, constrainCamera, createCameraCollider } from "./camera-bounds.js";
import { WATER, FLOOD_GEOMETRY, waterSurfaceHeight, waterWaveAmplitude, flowVisible, sceneInstrumentState } from "./water-model.js";
import { createWaterInstrumentation } from "./water-instrumentation.js";
import { applySceneLabelPositions, layoutSceneLabels } from "./scene-label-layout.js";
import { createSceneDevices } from "./scene-devices.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { loadArchitecturalAssets } from "./architectural-assets.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export function createRainParticles(scene) {
  const count = 1600;
  const vertices = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 28;
    const y = Math.random() * 16;
    const z = (Math.random() - 0.5) * 22;
    vertices.set([x, y, z, x - 0.04, y + 0.32, z], i * 6);
  }
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(vertices, 3);
  geometry.setAttribute("position", position);
  const rain = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: "#c5dde5", transparent: true,
  }));
  rain.visible = false;
  scene.add(rain);

  return function updateRain(state, dt) {
    // LIVE only has a wet/dry signal. Use a constant particle density when wet.
    const rainAmount = !state.rainEnabled ? 0 : state.source === "DEMO" ? state.rainPercent / 100 : 0.65;
    const rainCount = Math.round(count * rainAmount);
    rain.visible = rainCount > 0;
    geometry.setDrawRange(0, rainCount * 2);
    rain.material.opacity = 0.18 + rainAmount * 0.52;
    if (!rain.visible) return { rainAmount, rainCount };

    const fall = dt * (8 + rainAmount * 5);
    for (let i = 0; i < rainCount; i++) {
      const j = i * 6;
      vertices[j + 1] -= fall;
      vertices[j + 4] -= fall;
      const roof = Math.abs(vertices[j]) < 5.2 && Math.abs(vertices[j + 2]) < 4.2 ? 9.1 : 3.2;
      if (vertices[j + 1] < roof) {
        vertices[j + 1] = 16;
        vertices[j + 4] = 16.32;
      }
    }
    position.needsUpdate = true;
    return { rainAmount, rainCount };
  };
}

export function createScene(host, onSelect) {
  const scene = new T.Scene();
  scene.background = new T.Color("#dce4e8");
  scene.fog = new T.Fog("#dce4e8", 38, 85);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  host.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(39, 1, 0.1, 150);
  camera.position.set(-13.5, 9.4, 22);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 3.6, 0);
  controls.enableDamping = true;
  Object.assign(controls, ORBIT_LIMITS);
  scene.add(new T.HemisphereLight(0xd8ebff, 0x685345, 0.35));
  const sun = new T.DirectionalLight(0xffe2bb, 3);
  sun.position.set(-10, 18, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 17,
    bottom: -17,
  });
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  const mat = (color, roughness = 0.6, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const dark = mat("#273137", 0.35, 0.5),
    wood = mat("#875335"),
    grass = mat("#65734a"),
    steel = mat("#91a1a8", 0.24, 0.8),
    blue = mat("#096276", 0.3, 0.5),
    glass = new T.MeshPhysicalMaterial({
      color: "#b6d4d7",
      metalness: 0.1,
      roughness: 0.08,
      transparent: true,
      opacity: 0.38,
      side: T.DoubleSide,
    });
  const architecture = new T.Group();
  scene.add(architecture);
  const devices = [];
  const solidEquipment = [];
  function box(w, h, d, x, y, z, m, parent = scene) {
    const a = new T.Mesh(
      parent?.userData?.rounded
        ? new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.2)
        : new T.BoxGeometry(w, h, d),
      m,
    );
    a.position.set(x, y, z);
    a.castShadow = true;
    a.receiveShadow = true;
    parent.add(a);
    solidEquipment.push(a);
    return a;
  }
  function cyl(r, h, x, y, z, m, parent = scene) {
    let a = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), m);
    a.position.set(x, y, z);
    a.castShadow = true;
    a.receiveShadow = true;
    parent.add(a);
    solidEquipment.push(a);
    return a;
  }
  function pipe(points, r, m, solid = true) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      false,
      "catmullrom",
      0.08,
    );
    const mesh = new T.Mesh(new T.TubeGeometry(curve, 80, r, 12, false), m);
    mesh.castShadow = true;
    scene.add(mesh);
    if (solid) solidEquipment.push(mesh);
    return curve;
  }
  const status = document.createElement("div");
  status.className = "asset-status";
  host.append(status);
  const assets = loadArchitecturalAssets(scene, architecture, renderer, status);
  assets.ready.catch(() => {});
  for (const x of [-3.5, 0, 3.5]) {
    const l = new T.PointLight("#ffbc78", 22, 8, 2);
    l.position.set(x, 3.05, 0.8);
    scene.add(l);
  }
  for (const x of [-2.5, 1.7]) {
    const l = new T.PointLight("#ffc98b", 28, 8, 2);
    l.position.set(x, 5.8, -0.5);
    architecture.add(l);
  }
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new SSAOPass(scene, camera, 512, 512, 12);
  ao.kernelRadius = 0.45;
  ao.minDistance = 0.001;
  ao.maxDistance = 0.12;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  let quality = "high";
  const performanceLabel = document.createElement("div");
  performanceLabel.className = "render-performance";
  host.append(performanceLabel);
  let perfStart = performance.now(),
    frames = 0;
  const frameTimes = [];
  let lastFrame = performance.now();
  renderer.info.autoReset = false;
  const acceptanceSamples=[];const acceptanceStart=performance.now();
  const instrumentation = createWaterInstrumentation(scene, host);
  let xray = false,
    manualCallback = () => {},
    previousPump = false,
    highlightUntil = 0,previousVisualTime=0;
  const pump = new T.Group();
  pump.position.set(4, -0.48, 2.8);
  scene.add(pump);
  cyl(0.65, 0.15, 0, 0, 0, dark, pump);
  cyl(0.38, 0.65, 0, 0.4, 0, blue, pump);
  cyl(0.29, 0.5, 0, 0.95, 0, dark, pump);
  for (let i = 0; i < 12; i++) {
    let a = (i * Math.PI) / 6;
    box(
      0.04,
      0.42,
      0.04,
      Math.cos(a) * 0.31,
      0.95,
      Math.sin(a) * 0.31,
      steel,
      pump,
    );
  }
  for (const y of [0.18, 0.75, 1.22]) {
    cyl(0.4, 0.08, 0, y, 0, steel, pump);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      cyl(
        0.035,
        0.1,
        Math.cos(a) * 0.32,
        y + 0.04,
        Math.sin(a) * 0.32,
        dark,
        pump,
      );
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    box(
      0.035,
      0.18,
      0.035,
      Math.cos(a) * 0.42,
      0.12,
      Math.sin(a) * 0.42,
      dark,
      pump,
    );
  }
  box(0.22, 0.25, 0.16, 0.3, 0.9, 0.12, blue, pump);
  const rotor = box(0.55, 0.04, 0.08, 0, 1.24, 0, steel, pump);
  pipe(
    [
      [4, -0.35, 2.8],
      [4, -0.4, 2.8],
      [4, -0.51, 2.8],
    ],
    0.16,
    dark,
  );
  const pipeShell = steel.clone();
  pipe([[4,.76,2.8],[4,1,2.8]],.13,steel);
  const flowPath = pipe(
    [
      [4, 1, 2.8],
      [4.6, 1, 2.8],
      [4.8, 1.4, 2.8],
      [4.8, 4.2, 2.8],
      [5.1, 4.6, 2.8],
      [6.1, 4.6, 2.8],
      [6.5, 4.35, 2.8],
    ],
    0.13,
    pipeShell,
  );
  pipe(
    [
      [4, 1, 2.8],
      [4.6, 1, 2.8],
      [4.8, 1.4, 2.8],
      [4.8, 4.2, 2.8],
      [5.1, 4.6, 2.8],
      [6.1, 4.6, 2.8],
      [6.5, 4.35, 2.8],
    ],
    0.09,
    blue,
  );
  const pipeCore = scene.children.at(-1);
  pipeCore.material=pipeCore.material.clone();pipeCore.material.transparent=true;pipeCore.material.opacity=.18;pipeCore.material.depthWrite=false;
  for (const y of [1.6, 2.6, 3.8]) {
    cyl(0.18, 0.14, 4.8, y, 2.8, blue);
    box(0.55, 0.06, 0.1, 5.01, y, 2.8, steel);
  }
  const markers = [];
  for (let i = 0; i < 6; i++) {
    let a = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), mat("#38c9f3", 0.2));
    a.material.depthTest=true;a.renderOrder=5;
    scene.add(a);
    markers.push(a);
  }
  const jetCurve = pipe(
    [
      [6.5, 4.35, 2.8],
      [6.8, 4.1, 2.8],
      [7.15, 3.45, 2.8],
    ],
    0.07,
    new T.MeshPhysicalMaterial({
      color: "#40b7da",
      transparent: true,
      opacity: 0.7,
      roughness: 0.15,
    }),
    false,
  );
  const jet = scene.children.at(-1);
  const droplets = [];
  for (let i = 0; i < 14; i++) {
    const d = new T.Mesh(
      new T.SphereGeometry(0.045, 8, 6),
      waterDropMaterial(),
    );
    scene.add(d);
    droplets.push(d);
  }
  function waterDropMaterial() {
    return new T.MeshStandardMaterial({
      color: "#52bad2",
      metalness: 0.35,
      roughness: 0.15,
    });
  }
  const equipment = createSceneDevices(scene, architecture, { box, cyl, mat });
  const labels = [];
  function device(id, name, p, obj) {
    obj.userData.device = id;
    devices.push(obj);
    const el = document.createElement("button");
    el.className = "device-label";
    el.dataset.device = id;
    el.textContent = name;
    el.onclick = () => onSelect(id);
    host.append(el);
    labels.push({ el, p: new T.Vector3(...p), id });
  }
  device("rain", "Cảm biến mưa", equipment.anchor.rain, equipment.rainBoard);
  device("esp", "Tủ điều khiển IoT", equipment.anchor.esp, equipment.cabinetBack);
  device("water", "Cảm biến mực nước", equipment.anchor.water, equipment.probe);
  device("pump", "Máy bơm", [4, 0.7, 2.8], pump.children[1]);
  device("drain", "Ống thoát nước", [6.2, 4.9, 2.8], jet);
  device("led", "Đèn bơm", equipment.pumpLamp.getWorldPosition(new T.Vector3()).toArray(), equipment.pumpLamp);
  const waterMat = new T.MeshPhysicalMaterial({
    color: "#086477",
    transparent: true,
    opacity: 0.38,
    roughness: 0.18,
    metalness: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const volume = box(FLOOD_GEOMETRY.width, 1, FLOOD_GEOMETRY.length, 0, 0.5, 0, waterMat);
  volume.castShadow = false;
  const waterGeo = new T.PlaneGeometry(FLOOD_GEOMETRY.width, FLOOD_GEOMETRY.length, 70, 55);
  waterGeo.rotateX(-Math.PI / 2);
  const waterNormal = new T.TextureLoader().load("/assets/water-normal.png");
  waterNormal.wrapS = waterNormal.wrapT = T.RepeatWrapping;
  waterNormal.repeat.set(4, 3.2);
  const waterUniforms = { time: { value: 0 }, pump: { value: 0 } };
  const surfaceMaterial = new T.MeshPhysicalMaterial({
    color: "#147d89",
    normalMap: waterNormal,
    normalScale: new T.Vector2(0.3, 0.3),
    transparent: true,
    opacity: 0.67,
    roughness: 0.17,
    metalness: 0.32,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    side: T.DoubleSide,
    depthWrite: false,
  });
  surfaceMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = waterUniforms.time;
    shader.uniforms.pumpActive = waterUniforms.pump;
    shader.fragmentShader =
      "uniform float waterTime; uniform float pumpActive;\n" +
      shader.fragmentShader;
    let normals = T.ShaderChunk.normal_fragment_maps.replace(
      "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
      `vec2 uvA=vNormalMapUv+vec2(waterTime*.012,waterTime*.008);
      vec2 uvB=vNormalMapUv*1.43-vec2(waterTime*.009,waterTime*.014);
      vec3 mapN=(texture2D(normalMap,uvA).xyz+texture2D(normalMap,uvB).xyz)-1.0;
      float r=length(vNormalMapUv-vec2(3.58,2.7));
      mapN.xy+=pumpActive*.12*sin(r*45.-waterTime*6.)*exp(-r*3.)*normalize(vNormalMapUv-vec2(3.58,2.7));`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      normals,
    );
  };
  const surface = new T.Mesh(waterGeo, surfaceMaterial);
  scene.add(surface);
  const updateRain = createRainParticles(scene);
  const runoff = [];
  const runoffGeometry = new T.SphereGeometry(0.07, 8, 6);
  for (let i = 0; i < 18; i++) {
    const d = new T.Mesh(runoffGeometry, blue);
    scene.add(d);
    runoff.push(d);
  }
  let transition = null;
  let cameraClear = createCameraCollider([...solidEquipment, ...equipment.colliders, ...instrumentation.colliders]);
  assets.structureReady.then(() => {
    cameraClear = createCameraCollider([...solidEquipment, ...equipment.colliders,
      ...instrumentation.colliders, ...assets.colliders]);
    if (!cameraClear(camera.position)) {
      camera.position.fromArray(CAMERA_PRESETS.overview.position);
      controls.target.fromArray(CAMERA_PRESETS.overview.target);
      camera.lookAt(controls.target);
    }
  }).catch(() => {});
  function focus(key) {
    const preset = CAMERA_PRESETS[key] ?? CAMERA_PRESETS.overview;
    transition = {
      position: new T.Vector3(...preset.position),
      target: new T.Vector3(...preset.target),
      fov: preset.fov ?? 39,
    };
  }
  const ray = new T.Raycaster();
  renderer.domElement.addEventListener("click", (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      ),
      camera,
    );
    const hit = ray.intersectObjects(devices)[0];
    if (hit) onSelect(hit.object.userData.device);
  });
  controls.addEventListener("start", () => {
    transition = null;
    manualCallback();
  });
  const resize = new ResizeObserver(() => {
    let w = host.clientWidth,
      h = host.clientHeight;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    ao.setSize(Math.round(w * 0.65), Math.round(h * 0.65));
    camera.aspect = w / h;
    camera.zoom = Math.min(1, camera.aspect / 1.1);
    camera.updateProjectionMatrix();
  });
  resize.observe(host);
  const waterReadout = instrumentation.readout;
  const projection = new T.Vector3();
  const previousCamera = new T.Vector3();
  const targetMin = new T.Vector3(-9,-.5,-6), targetMax = new T.Vector3(9,9,6);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const readouts = [{ id: "readout", el: waterReadout }, ...labels];
  const probeLabelIndex = readouts.findIndex(({ id }) => id === "water");
  const svg = "http://www.w3.org/2000/svg";
  const probeCallout = document.createElementNS(svg, "svg");
  probeCallout.classList.add("probe-callout");
  probeCallout.setAttribute("aria-hidden", "true");
  const probeLeader = document.createElementNS(svg, "line");
  const probeDot = document.createElementNS(svg, "circle");
  probeDot.setAttribute("r", "2.7");
  probeCallout.append(probeLeader, probeDot);
  host.append(probeCallout);
  const sizes = new WeakMap();
  const measure = new ResizeObserver(entries => {
    for (const { target, borderBoxSize } of entries) {
      const size = borderBoxSize?.[0];
      if (size?.inlineSize && size.blockSize)
        sizes.set(target, { width: size.inlineSize, height: size.blockSize });
    }
  });
  for (const {el} of readouts) measure.observe(el);
  const labelsById = {
    water: ["Cảm biến mực nước", "GPIO34 · Analog"],
    rain: ["Cảm biến mưa", "GPIO27 · Digital"],
    esp: ["Tủ điều khiển IoT", "ESP32 · GPIO25"],
    drain: ["Ống thoát nước", "Ống thoát nước"],
    led: ["Đèn bơm", "Đèn bơm · GPIO26"],
  };
  function update(input, dt, explain, labelsVisible = true) {
    const s = sceneInstrumentState(input);
    const t = s.simulationTime || 0, level = s.waterLevel ?? 0;
    const height = waterSurfaceHeight(level);
    const h = Math.max(0.001, height - WATER.floor);
    const flowing = flowVisible(s);
    instrumentation.update(s, height);
    equipment.update(s);
    volume.scale.y = h;
    volume.position.y = h / 2 + WATER.floor;
    surface.position.y = height;
    volume.visible = surface.visible =
      s.waterLevel != null && height > WATER.floor;
    if (surface.visible) {
      const attr = waterGeo.attributes.position;
      const amplitude = waterWaveAmplitude(height);
      for (let i = 0; i < attr.count; i++) {
        const x = attr.getX(i), z = attr.getZ(i);
        attr.setY(i, Math.sin(x * 3 + t * 1.5) * Math.cos(z * 2 + t) * amplitude);
      }
      attr.needsUpdate = true;
      waterGeo.computeVertexNormals();
    }
    const { rainAmount, rainCount } = updateRain(s, dt);
    const runoffCount = Math.round(runoff.length * rainAmount);
    assets.wet(!!s.rainEnabled);
    waterUniforms.time.value = t;
    waterUniforms.pump.value = flowing ? 1 : 0;
    waterMat.opacity = 0.24 + level * 0.002;
    scene.environmentIntensity = s.rainEnabled ? 0.4 : 0.55;
    scene.backgroundIntensity = s.rainEnabled ? 0.45 : 0.65;
    if(t<previousVisualTime){highlightUntil=0;previousPump=false;}previousVisualTime=t;
    if (s.pumpState && !previousPump) highlightUntil = t + 1.2;
    previousPump = s.pumpState;
    rotor.rotation.y = s.pumpState ? t * 18 : 0;
    jet.visible = flowing;
    droplets.forEach((d, i) => {
      d.visible = flowing;
      let f = (t * 1.7 + i / 14) % 1;
      d.position.set(
        6.5 + f * 0.75,
        4.35 - f * f * 1.35,
        2.8 + Math.sin(i) * 0.05,
      );
    });
    markers.forEach((m, i) => {
      m.visible = flowing && xray;
      m.position.copy(flowPath.getPointAt((t * 0.3 + i / 6) % 1));
    });
    runoff.forEach((m, i) => {
      m.visible = i < runoffCount;
      if (!m.visible) return;
      const f = (t * (0.33 + rainAmount * 0.30) + i / runoffCount) % 1;
      m.scale.set(1 + rainAmount * 2, 0.75, 1 + rainAmount * 3);
      m.position.set(-6.9 + Math.sin(i) * rainAmount * 0.75, 3.1 - f * 2.8, -0.6 + f * 7);
    });
    pipeCore.visible = xray && flowing;
    pipeShell.transparent = xray;
    pipeShell.opacity = xray ? 0.07 : 1;
    pipeShell.metalness=xray?0:.8;
    pipeShell.depthWrite = !xray;
    previousCamera.copy(camera.position);
    if (transition) {
      const blend = reducedMotion.matches ? 1 : .08;
      camera.position.lerp(transition.position, blend);
      controls.target.lerp(transition.target, blend);
      camera.fov += (transition.fov - camera.fov) * blend;
      camera.updateProjectionMatrix();
    }
    controls.update();
    const blocked = constrainCamera(camera.position, previousCamera, cameraClear);
    if (transition && (blocked || camera.position.distanceToSquared(transition.position) < .0004)) {
      // Cut between outdoor and indoor presets if a wall blocks the continuous path.
      if (cameraClear(transition.position)) {
        camera.position.copy(transition.position);
        controls.target.copy(transition.target);
      }
      camera.fov = transition.fov;
      camera.updateProjectionMatrix();
      transition = null;
    }
    controls.target.clamp(targetMin, targetMax);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    const width = host.clientWidth, hostHeight = host.clientHeight;
    const candidates = readouts.map(({ el, p, id }) => {
      if (!labelsVisible) return null;
      if ((!explain && (id === "led" || id === "drain")) || (id === "rain" && !architecture.visible)) return null;
      const point = id === "readout"
        ? instrumentation.projectReadout(height, camera, projection)
        : projection.copy(p).project(camera);
      if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
      if (id !== "readout") {
        const pumpText = s.pumpState == null ? "Máy bơm · —" : s.pumpState ? "Máy bơm · Đang chạy" : "Máy bơm · Đã tắt";
        const text = id === "pump" ? pumpText : labelsById[id][explain ? 1 : 0];
        if (text !== el.textContent) { el.textContent = text; sizes.delete(el); }
        if (id === "pump") el.dataset.running = String(s.pumpState === true);
        el.classList.toggle("explaining", explain);
        el.classList.toggle("highlight", t < highlightUntil && (id === "pump" || id === "led"));
      }
      const size = sizes.get(el) ?? { width: el.offsetWidth, height: el.offsetHeight };
      const anchorX = (point.x * .5 + .5) * width;
      const anchorY = (-point.y * .5 + .5) * hostHeight;
      return {
        ...size, anchorX, anchorY,
        x: anchorX - (id === "water" ? 35 : 0),
        y: anchorY - size.height / 2 - 15,
      };
    });
    const probeAnchor = candidates[probeLabelIndex];
    const reserved = [{ x: 105, y: 34, width: 184, height: 42 }];
    if (probeAnchor) reserved.push({ x: probeAnchor.anchorX, y: probeAnchor.anchorY, width: 8, height: 8 });
    const labelPositions = layoutSceneLabels(candidates, width, hostHeight, {
      reserved,
    });
    applySceneLabelPositions(readouts, labelPositions);
    const probeLabel = labelPositions[probeLabelIndex];
    probeCallout.style.visibility = probeLabel ? "" : "hidden";
    if (probeLabel) {
      const { anchorX, anchorY } = probeAnchor;
      probeLeader.setAttribute("x1", Math.round(probeLabel.x));
      probeLeader.setAttribute("y1", Math.round(probeLabel.y));
      probeLeader.setAttribute("x2", anchorX);
      probeLeader.setAttribute("y2", anchorY);
      probeDot.setAttribute("cx", anchorX);
      probeDot.setAttribute("cy", anchorY);
    }
    host.classList.toggle("show-technical", explain);
    const now = performance.now();
    frameTimes.push(now - lastFrame);
    lastFrame = now;
    frames++;
    renderer.info.reset();
    if (quality === "low") renderer.render(scene, camera);
    else composer.render();
    if (now - perfStart >= 2000) {
      const fps = (frames * 1000) / (now - perfStart);
      const sorted = frameTimes.slice().sort((a, b) => a - b);
      performanceLabel.textContent = `${fps.toFixed(0)} FPS · ${Math.round(renderer.info.render.triangles / 1000)}k tris · ${renderer.info.render.calls} calls · ${quality}`;
      performanceLabel.dataset.metrics = JSON.stringify({
        fps,
        p95FrameMs: sorted[Math.floor(sorted.length * 0.95)],
        p99FrameMs: sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.99))],
        elapsedSeconds:(now-acceptanceStart)/1000,
        heapUsed:performance.memory?.usedJSHeapSize??null,
        heapTotal:performance.memory?.totalJSHeapSize??null,
        geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
        source:s.source,level:s.waterLevel,waterSurfaceY:s.waterLevel==null?null:height,floorWaterVisible:surface.visible,rain:s.rainEnabled,rainCount,runoffCount,pump:s.pumpState,flow:s.pumpOutflow,flowIllustrative:s.flowIllustrative===true,xray,explain,
        camera:camera.position.toArray(),target:controls.target.toArray(),
        triangles: renderer.info.render.triangles,
        drawCalls: renderer.info.render.calls,
        quality,
        width: host.clientWidth,
        height: host.clientHeight,
        pixelRatio: renderer.getPixelRatio(),
      });
      acceptanceSamples.push(JSON.parse(performanceLabel.dataset.metrics));if(acceptanceSamples.length>400)acceptanceSamples.shift();
      performanceLabel.dataset.acceptance=JSON.stringify(acceptanceSamples);
      frames = 0;
      frameTimes.length = 0;
      perfStart = now;
    }
  }
  return {
    update,
    setXray(v) {
      xray = v;pipeShell.needsUpdate=true;
    },
    onManualCamera(fn) {
      manualCallback = fn;
    },
    cancelCamera() {
      transition = null;
    },
    focus,
    toggleHouse(v) {
      architecture.visible = v;
    },
    quality(v) {
      quality = v;
      assets.quality(v);
      ao.enabled = v === "high";
      renderer.setPixelRatio(v === "low" ? 1 : Math.min(devicePixelRatio, 1.7));
      renderer.shadowMap.enabled = v !== "low";
    },
    dispose() {
      instrumentation.dispose();
      probeCallout.remove();
      labels.forEach((l) => l.el.remove());
      measure.disconnect();
      resize.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          for (const m of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
      assets.dispose();
      ao.dispose();
      composer.dispose();
      waterNormal.dispose();
      status.remove();
      performanceLabel.remove();
      renderer.dispose();
    },
  };
}
