import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
/** Loads licensed, local assets. No external asset network access at runtime. */
export function loadArchitecturalAssets(scene, house, renderer, status) {
  const manager = new T.LoadingManager();
  let failed = [];
  manager.onProgress = (_, loaded, total) =>
    (status.textContent = `Đang tải tài nguyên 3D · ${loaded}/${total}`);
  manager.onError = (url) => failed.push(url);
  const loader = new GLTFLoader(manager),
    textures = new T.TextureLoader(manager);
  const resources = [];
  const mats = {};
  const config = {
    brick: ["red_brick", 0.95],
    concrete: ["concrete_wall_006", 0.9],
    stone: ["stone_tiles_02", 0.86],
    soil: ["brown_mud_rocks_01", 1],
    wood: ["wood_planks", 0.7],
    roof: ["grey_roof_tiles", 0.8],
  };
  for (const [name, [id, roughness]] of Object.entries(config)) {
    const maps = {};
    for (const [slot, file] of [
      ["map", "color"],
      ["normalMap", "normal"],
      ["roughnessMap", "roughness"],
    ]) {
      const t = textures.load(`/assets/${id}/${file}.jpg`);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (slot === "map") t.colorSpace = T.SRGBColorSpace;
      maps[slot] = t;
      resources.push(t);
    }
    mats[name] = new T.MeshStandardMaterial({
      ...maps,
      roughness,
      normalScale: new T.Vector2(0.65, 0.65),
    });
    if (name === "roof") mats[name].color.set("#68747a");
    if (name === "brick") mats[name].color.set("#c9aa92");
  }
  const vegetation = new T.Group();
  scene.add(vegetation);
  const modelStats = {};
  function prepare(root, name) {
    let triangles = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      triangles +=
        (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    modelStats[name] = Math.round(triangles);
    return root;
  }
  const ready = Promise.all([
    loader.loadAsync("/assets/residence.glb").then((g) => {
      prepare(g.scene, "residence");
      const meshes = [];
      g.scene.traverse((o) => {
        if (o.isMesh) meshes.push(o);
      });
      for (const o of meshes) {
        const old = o.material;
        if (o.name === "Basement_concrete" || o.name === "Terrain_soil") {
          // Applied after material replacement below via mesh hook.
          o.userData.sumpCut = true;
        }
        const key = old.name.split(".")[0];
        if (mats[key]) o.material = mats[key];
        if (key === "glass") {
          o.material = new T.MeshPhysicalMaterial({
            color: "#c9d9d7",
            roughness: 0.08,
            metalness: 0.12,
            transparent: true,
            opacity: 0.17,
            depthWrite: false,
            side: T.DoubleSide,
          });
          o.castShadow = false;
        }
        if (o.userData.sumpCut) {
          o.material = o.material.clone();
          const cut = (shader) => {
            shader.vertexShader =
              "varying vec3 sumpWorld;\n" + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
              "#include <worldpos_vertex>",
              "#include <worldpos_vertex>\nsumpWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
            );
            shader.fragmentShader =
              "varying vec3 sumpWorld;\n" + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace(
              "void main() {",
              "void main() { if(sumpWorld.x>3.4 && sumpWorld.x<4.6 && sumpWorld.z>2.2 && sumpWorld.z<3.4 && sumpWorld.y>-.56 && sumpWorld.y<.09) discard;",
            );
          };
          o.material.onBeforeCompile = cut;
          o.customDepthMaterial = new T.MeshDepthMaterial({
            depthPacking: T.RGBADepthPacking,
          });
          o.customDepthMaterial.onBeforeCompile = cut;
        }
        if (o.name.startsWith("House_")) house.attach(o);
        else scene.attach(o);
      }
    }),
    loader.loadAsync("/assets/suv.glb").then((g) => {
      const root = prepare(g.scene, "SUV");
      const bounds = new T.Box3().setFromObject(root),
        size = bounds.getSize(new T.Vector3());
      if (size.x > size.z) root.rotation.y = Math.PI / 2;
      root.updateMatrixWorld(true);
      bounds.setFromObject(root);
      const scale = 4.55 / bounds.getSize(new T.Vector3()).z;
      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);
      bounds.setFromObject(root);
      const c = bounds.getCenter(new T.Vector3());
      root.position.set(-1.5 - c.x, 0.03 - bounds.min.y, 0.7 - c.z);
      scene.add(root);
    }),
    loader.loadAsync("/assets/tree_small_02-web.glb").then((g) => {
      const root = prepare(g.scene, "tree");
      root.traverse((o) => {
        if (o.isMesh) {
          o.material.side = T.DoubleSide;
          o.material.alphaTest = 0.5;
          o.material.transparent = false;
        }
      });
      const b = new T.Box3().setFromObject(root),
        size = b.getSize(new T.Vector3()),
        c = b.getCenter(new T.Vector3());
      root.position.set(-c.x, -b.min.y, -c.z);
      const source = new T.Group();
      source.add(root);
      for (const [x, z, height, rot] of [
        [-8.6, -4, 6.3, 0],
        [8, -3.8, 5.6, 1.7],
        [8.6, -7, 7.3, 3.1],
        [-10, -7, 7.8, 2.4],
      ]) {
        const instance = source.clone(true);
        instance.scale.setScalar(height / size.y);
        instance.position.set(x, 3.2, z);
        instance.rotation.y = rot;
        vegetation.add(instance);
      }
    }),
    loader.loadAsync("/assets/shrub_02-web.glb").then((g) => {
      const root = prepare(g.scene, "shrub");
      const b = new T.Box3().setFromObject(root),
        size = b.getSize(new T.Vector3()),
        c = b.getCenter(new T.Vector3());
      root.position.set(-c.x, -b.min.y, -c.z);
      const source = new T.Group();
      source.add(root);
      for (let i = 0; i < 18; i++) {
        const clone = source.clone(true);
        const height = 0.45 + (i % 4) * 0.13;
        clone.scale.setScalar(height / size.y);
        clone.position.set(i < 9 ? -8.7 : 6.8, 3.25, -4 + (i % 9) * 0.55);
        clone.rotation.y = i * 1.9;
        vegetation.add(clone);
      }
      for (const x of [-4, 2.8]) {
        const clone = source.clone(true);
        clone.scale.setScalar(0.95 / size.y);
        clone.position.set(x, 4.74, 2.6);
        house.add(clone);
      }
    }),
    new HDRLoader(manager)
      .loadAsync("/assets/kloppenheim_06_puresky.hdr")
      .then((hdr) => {
        hdr.mapping = T.EquirectangularReflectionMapping;
        const pmrem = new T.PMREMGenerator(renderer);
        const env = pmrem.fromEquirectangular(hdr);
        scene.environment = env.texture;
        scene.environmentIntensity = 0.55;
        scene.background = hdr;
        scene.backgroundIntensity = 0.65;
        scene.backgroundBlurriness = 0.08;
        resources.push(hdr, env);
        pmrem.dispose();
      }),
  ])
    .then(() => {
      status.textContent = failed.length
        ? "Một số texture không tải được"
        : "Tài nguyên 3D đã sẵn sàng";
      status.hidden = !failed.length;
      return modelStats;
    })
    .catch((e) => {
      status.hidden = false;
      status.textContent = "Lỗi tải asset 3D: " + e.message;
      throw e;
    });
  return {
    ready,
    stats: modelStats,
    wet(rain) {
      mats.stone.roughness = rain ? 0.4 : 0.86;
      mats.roof.roughness = rain ? 0.5 : 0.8;
    },
    quality(level) {
      vegetation.children.forEach((o, i) => {
        o.visible = level !== "low" || i < 2 || i % 2 === 0;
      });
    },
    dispose() {
      resources.forEach((r) => r.dispose());
    },
  };
}
