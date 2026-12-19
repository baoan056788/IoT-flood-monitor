import * as T from "three";
import { floodDisplayBand, waterSurfaceHeight } from "./water-model.js";

const wallX = 5.125;
const cabinetPosition = [wallX - .04, 3.18, 1.66];
const rainPosition = [-3, 7.68, 2.8];
const probePosition = [3.69, .94, 3.08];

export function createSceneDevices(scene, architecture, { box, cyl, mat }) {
  const steel = mat("#9babb0", 0.33, 0.7);
  const housing = mat("#495a60", 0.52, 0.28);
  const liner = mat("#d2d8d5", 0.58, 0.14);
  const black = mat("#172328", 0.62, 0.1);
  const brass = mat("#cb9c49", 0.36, 0.65);
  const pcb = mat("#204c42", 0.59);
  const relayBlue = mat("#174c76", 0.55);
  const conduitMaterial = mat("#43565a", 0.53, 0.42);
  const rainGroup = new T.Group();
  architecture.add(rainGroup);
  const colliders = [];

  function route(points, radius, parent, material = conduitMaterial) {
    const vectors = points.map(p => new T.Vector3(...p));
    const geometry = new T.CylinderGeometry(radius, radius, 1, 6);
    const segments = new T.InstancedMesh(geometry, material, vectors.length - 1);
    const vertical = new T.Vector3(0, 1, 0);
    const part = new T.Object3D();
    for (let i = 1; i < vectors.length; i++) {
      const start = vectors[i - 1], end = vectors[i];
      const direction = end.clone().sub(start);
      part.position.copy(start).lerp(end, .5);
      part.scale.set(1, direction.length() + radius, 1);
      part.quaternion.setFromUnitVectors(vertical, direction.normalize());
      part.updateMatrix();
      segments.setMatrixAt(i - 1, part.matrix);
    }
    parent.add(segments);
    colliders.push(segments);
    return segments;
  }

  const [rx, ry, rz] = rainPosition;
  box(.22, .22, .28, rx, ry - .16, rz - .13, housing, rainGroup);
  box(.64, .13, .56, rx, ry - .045, rz, steel, rainGroup);
  const rainBoard = box(.54, .045, .43, rx, ry + .035, rz, pcb.clone(), rainGroup);
  for (let i = 0; i < 8; i++)
    box(.018, .008, .35, rx - .193 + i * .055, ry + .061, rz, brass, rainGroup);
  box(.15, .092, .16, rx + .22, ry + .027, rz - .20, housing, rainGroup);
  route([[rx+.25,ry,rz-.18], [rx+.25,ry,3.55], [rx+.25,7.24,4.36],
    [4.96,7.24,4.36], [4.96,3.47,4.36]], .021, rainGroup);
  route([[4.96,3.47,4.36], [5.09,3.37,4.36], [5.09,3.37,1.87]], .028, scene);

  const [px, py, pz] = probePosition;
  const stainless = mat("#d8e2e5", .27, .78);
  // SEN0627 bell opening faces down at +90 cm from the floor.
  const probe = new T.Mesh(new T.CylinderGeometry(.0174,.02178,.0437,32), stainless);
  probe.position.set(px,py+.02185,pz);
  probe.name = "SEN0627 · UART2";
  scene.add(probe);
  cyl(.019,.003,px,py,pz,black);
  cyl(.013,.02,px,py+.054,pz,brass);
  box(.33,.012,.055,px-.15,py+.052,pz,steel);
  // Keep the upright clear of the full 15° beam at the dry bottom.
  const probePost = box(.025,1.51,.025,3.43,.23,pz,steel);
  const probeCable = route([[px,py+.07,pz],[3.43,py+.09,pz],[3.43,1.03,2.18],
    [5.09,1.03,2.18],[5.09,3.02,2.18],[5.09,3.02,1.43]], .008, scene, black);
  for (const [y,color] of [[-.48,brass],[.02,relayBlue]]) {
    cyl(.04,.052,4.47,y,3.16,color);
    cyl(.008,.22,4.47,y,3.16,steel);
    box(.13,.018,.03,4.53,y+.095,3.16,steel);
  }
  // Trench grate along the slab, with chevrons pointing towards the sump.
  box(7.95,.012,.14,-.62,.046,2.8,housing);
  function batch(w,h,d,material,poses) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(w,h,d),material,poses.length);
    const local = new T.Object3D();
    poses.forEach(([x,y,z,angle=0],i)=>{
      local.position.set(x,y,z);
      local.rotation.y=angle;
      local.updateMatrix();
      mesh.setMatrixAt(i,local.matrix);
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push(mesh);
  }
  batch(.018,.014,.14,steel,Array.from({length:56},(_,i)=>[-4.5+i*.14,.054,2.8]));
  const arrows = [];
  for (let x=-4;x<3;x+=1.25) for (const sign of [-1,1])
    arrows.push([x,.068,2.8+sign*.05,sign*.6]);
  batch(.18,.01,.03,brass,arrows);
  const floorProbe = cyl(.025,.016,3.28,.048,2.64,liner);
  floorProbe.name = "F03-16PS · tiếp điểm sàn";
  route([[3.28,.055,2.64],[3.36,.055,2.64],[3.36,.055,2.18],[3.43,.055,2.18]],.004,scene,black);
  probeCable.name = "Water level signal cable";
  route([[5.09,3.02,1.88], [5.09,2.91,1.88], [5.09,2.91,2.68],
    [5.09,.83,2.68], [4.29,.83,2.68]], .027, scene);

  const cabinet = new T.Group();
  cabinet.name = "IoT control cabinet";
  cabinet.position.set(...cabinetPosition);
  cabinet.rotation.y = -Math.PI / 2;
  scene.add(cabinet);
  const cabinetBack = box(.9, .44, .08, 0, 0, 0, housing, cabinet);
  box(.81, .36, .036, 0, 0, .047, liner, cabinet);
  for (const x of [-.431, .431]) box(.038, .44, .14, x, 0, .05, steel, cabinet);
  for (const y of [-.205,.205]) box(.84, .027, .14, 0, y, .05, steel, cabinet);
  box(.25, .22, .022, -.236,.035,.08, pcb, cabinet);
  box(.12, .105, .021, -.233,.045,.103, steel, cabinet);
  box(.085, .035, .02, -.237,.125,.102, black, cabinet);
  for (const x of [-.333,-.145]) box(.024,.13,.025,x,.008,.105,brass,cabinet);
  box(.158,.143,.075,.007,.047,.095,relayBlue,cabinet);
  box(.6,.05,.055,-.039,-.133,.079,black,cabinet);
  for (let i=0; i<8; i++) box(.033,.035,.013,-.29+i*.07,-.131,.111,brass,cabinet);
  box(.146,.093,.049,.225,-.045,.084,housing,cabinet);
  const toggle = box(.05,.027,.046,.225,-.044,.121,steel,cabinet);

  // The canvas is a texture on the instrument face, inside the cabinet model.
  box(.284, .14, .068, .257, .113, .09, black, cabinet);
  const dial = document.createElement("canvas");
  dial.width = 384;
  dial.height = 160;
  const dialContext = dial.getContext("2d");
  const dialTexture = new T.CanvasTexture(dial);
  dialTexture.colorSpace = T.SRGBColorSpace;
  const display = new T.Mesh(new T.PlaneGeometry(.256, .112),
    new T.MeshBasicMaterial({ map: dialTexture, toneMapped: false }));
  display.name = "Cabinet water level display";
  display.position.set(.257, .113, .126);
  cabinet.add(display);
  let displayedLevel;
  function updateDisplay(level) {
    const value = Number.isFinite(level) ? level.toFixed(1) + "%" : "--";
    if (value === displayedLevel) return;
    displayedLevel = value;
    dialContext.fillStyle = "#070d10";
    dialContext.fillRect(0, 0, dial.width, dial.height);
    dialContext.textAlign = "center";
    dialContext.textBaseline = "middle";
    dialContext.fillStyle = "#a8c1ba";
    dialContext.font = "600 23px sans-serif";
    dialContext.fillText("ĐẦY HỐ THU", 192, 26);
    dialContext.fillStyle = "#9ef5ba";
    dialContext.font = "bold 79px monospace";
    dialContext.fillText(value, 192, 97);
    dialTexture.needsUpdate = true;
  }
  updateDisplay(null);

  function lamp(radius, x, y, z, parent) {
    const material = mat("#293439", .44, .2);
    return cyl(radius, radius * .58, x, y, z, material, parent);
  }
  function faceLamp(radius,x,y,z) {
    const result=lamp(radius,x,y,z,cabinet);
    result.rotation.x = Math.PI / 2;
    return result;
  }
  const connectionLamp = faceLamp(.026,.302,-.134,.104);
  const pumpLamp = faceLamp(.026,.376,-.134,.104);
  pumpLamp.name = "Pump output indicator";
  const relayLamp = faceLamp(.018,.012,.084,.140);
  box(.10,.44,.105,wallX - .05,3.17,.95,housing);
  const signals = ["flood", "warning", "safe"].map((band, i) => {
    const mesh = lamp(.052,wallX - .11,3.294-i*.118,.95,scene);
    mesh.name = "Water alert " + band;
    mesh.rotation.z = Math.PI / 2;
    return { band, mesh };
  });
  const signalColors = { flood: "#fb3c32", warning: "#ffc335", safe: "#49db8e" };
  function setLamp(mesh, color, active) {
    mesh.material.color.set(active ? color : "#465459");
    mesh.material.emissive.set(active ? color : "#000000");
    mesh.material.emissiveIntensity = active ? .82 : 0;
  }
  const anchor = { rain: [-3,7.81,2.8], water: probe.position.toArray(), esp: [4.96,3.29,1.69] };
  let previous;
  return {
    anchor,
    colliders,
    rainBoard,
    probe,
    probePost,
    cabinetBack,
    pumpLamp,
    update(state) {
      const band = floodDisplayBand(state.waterLevel,state.basementFloodDepthCm);
      const connected = state.source === "DEMO" || band !== "unknown" && state.systemStatus === "ONLINE";
      updateDisplay(connected ? state.waterLevel : null);
      const mode = connected ? state.controlMode : null;
      const pump = connected && state.pumpState === true;
      const wet = connected && state.rainEnabled === true;
      const lamps = [band, connected, mode, pump, wet].join("|");
      if (lamps === previous) return;
      previous = lamps;
      rainBoard.material.color.set(wet ? "#0d706a" : "#204c42");
      rainBoard.material.roughness = wet ? .2 : .59;
      toggle.position.x = mode === "AUTO" ? .182 : mode === "MANUAL" ? .268 : .225;
      setLamp(connectionLamp, signalColors.safe, connected);
      setLamp(relayLamp, "#f2b949", pump);
      setLamp(pumpLamp, "#54aee7", pump);
      for (const { band: color, mesh } of signals) setLamp(mesh, signalColors[color], connected && band === color);
    },
  };
}
