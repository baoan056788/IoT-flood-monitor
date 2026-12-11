import { Matrix4, Triangle, Vector3 } from "three";

const FLOOR_LIMIT = .25;
const CAMERA_RADIUS = .16;

export const ORBIT_LIMITS = {
  minAzimuthAngle: -Infinity,
  maxAzimuthAngle: Infinity,
  minPolarAngle: .10,
  maxPolarAngle: Math.PI * .68,
  minDistance: 1.05,
  maxDistance: 39,
};

export const CAMERA_PRESETS = {
  overview: { position: [-13.5, 9.4, 22], target: [0, 3.6, 0] },
  rain: { position: [-15, 8, 17], target: [-5, 3.5, 1] },
  "rain-sensor": { position: [-6.9, 10.6, 7.9], target: [-3, 7.81, 2.8] },
  recovery: { position: [-8, 4, 16], target: [0, 1, 0] },
  basement: { position: [-10, 5.5, 17], target: [0, 1.4, 0] },
  esp: { position: [3.47, 2.98, 1.65], target: [4.98, 3.18, 1.66] },
  sensor: { position: [4.68, 3.03, 3.11], target: [4.10, 2.10, 2.50], fov: 84 },
  sump: { position: [4.56, 2.62, 3.72], target: [3.97, -.03, 2.79], fov: 51 },
  pump: { position: [1.8, 1.4, 5.4], target: [4, .3, 2.8] },
  drain: { position: [1, 6, 12], target: [5, 3, 2.8] },
};

export function createCameraCollider(meshes) {
  // Grid cells index the actual world-space triangles within one camera radius.
  const cells = new Map();
  const key = (x, y, z) => x + "," + y + "," + z;
  const instanceMatrix = new Matrix4();
  function add(geometry, matrix) {
    const points = geometry.getAttribute("position");
    const indices = geometry.index;
    const count = indices?.count ?? points.count;
    const vertex = i => new Vector3().fromBufferAttribute(points, indices ? indices.getX(i) : i).applyMatrix4(matrix);
    for (let i = 0; i < count; i += 3) {
      const a = vertex(i), b = vertex(i + 1), c = vertex(i + 2);
      if (!Number.isFinite(a.lengthSq() + b.lengthSq() + c.lengthSq())) continue;
      const triangle = new Triangle(a, b, c);
      const low = axis => Math.floor(Math.min(a[axis], b[axis], c[axis]) - CAMERA_RADIUS);
      const high = axis => Math.floor(Math.max(a[axis], b[axis], c[axis]) + CAMERA_RADIUS);
      const x0 = low("x"), x1 = high("x"), y0 = low("y"), y1 = high("y"), z0 = low("z"), z1 = high("z");
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const id = key(x, y, z);
        const list = cells.get(id);
        if (list) list.push(triangle);
        else cells.set(id, [triangle]);
      }
    }
  }
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    if (mesh.isInstancedMesh) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instanceMatrix);
        add(mesh.geometry, instanceMatrix.premultiply(mesh.matrixWorld));
      }
    } else add(mesh.geometry, mesh.matrixWorld);
  }
  const nearest = new Vector3();
  return position => {
    if (position.y < FLOOR_LIMIT) return false;
    const candidates = cells.get(key(Math.floor(position.x), Math.floor(position.y), Math.floor(position.z)));
    return !candidates?.some(triangle =>
      triangle.closestPointToPoint(position, nearest).distanceToSquared(position) < CAMERA_RADIUS ** 2);
  };
}

export function constrainCamera(position, origin, isClear) {
  position.y = Math.max(FLOOR_LIMIT, position.y);
  if (!isClear || !origin || position.distanceToSquared(origin) < 1e-10) return false;
  const desired = position.clone();
  const point = new Vector3();
  function sweep(start, end) {
    const steps = Math.ceil(start.distanceTo(end) / (CAMERA_RADIUS * .75));
    for (let step = 1; step <= steps; step++) {
      point.lerpVectors(start, end, step / steps);
      if (!isClear(point)) return false;
      position.copy(point);
    }
    return true;
  }
  position.copy(origin);
  if (sweep(origin, desired)) return false;
  // Follow the free component of a blocked drag instead of sticking to a wall.
  for (const axis of ["x", "z", "y"]) {
    const start = position.clone();
    const end = start.clone();
    end[axis] = desired[axis];
    sweep(start, end);
  }
  return true;
}
