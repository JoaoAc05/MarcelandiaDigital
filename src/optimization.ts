import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type SceneStats = { meshes: number; triangles: number };
export function sceneStats(root: THREE.Object3D): SceneStats {
  let meshes = 0,
    triangles = 0;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      meshes++;
      const g = o.geometry;
      triangles += (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3;
    }
  });
  return { meshes, triangles };
}
/** Exact-material batching. Preserves every triangle, normal, UV, material, shadow flag and pick owner.
 *  No simplification, no decimation. Spatial buckets maintain useful frustum culling. */
export function batchStatic(
  parent: THREE.Object3D,
  excluded = new Set<THREE.Object3D>(),
  cell = 80,
) {
  parent.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert(),
    buckets = new Map<string, THREE.Mesh[]>();
  const pos = new THREE.Vector3();
  function visit(o: THREE.Object3D) {
    if (excluded.has(o) || o.userData.dynamic) return;
    if (o instanceof THREE.Mesh) {
      const m = o.material;
      if (
        !o.visible ||
        Array.isArray(m) ||
        m.transparent ||
        o.geometry.morphAttributes.position ||
        m instanceof THREE.ShaderMaterial
      )
        return;
      const g = o.geometry;
      pos.setFromMatrixPosition(o.matrixWorld);
      const attrs = Object.keys(g.attributes)
        .sort()
        .map((k) => k + ':' + g.attributes[k].itemSize + ':' + g.attributes[k].normalized)
        .join(',');
      const spatial = cell > 0 ? Math.floor(pos.x / cell) + ':' + Math.floor(pos.z / cell) : 'all';
      const key = [
        m.id,
        g.index ? 'indexed' : 'flat',
        attrs,
        o.castShadow,
        o.receiveShadow,
        o.renderOrder,
        o.userData.company || '',
        spatial,
      ].join('|');
      const list = buckets.get(key);
      if (list) list.push(o);
      else buckets.set(key, [o]);
      return;
    }
    for (const child of o.children) visit(child);
  }
  for (const child of parent.children) visit(child);
  let merged = 0,
    removed = 0;
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0],
      geometries = meshes.map((m) =>
        m.geometry
          .clone()
          .applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld)),
      );
    const geometry = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!geometry) continue;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const result = new THREE.Mesh(geometry, first.material);
    result.castShadow = first.castShadow;
    result.receiveShadow = first.receiveShadow;
    result.renderOrder = first.renderOrder;
    result.userData = { ...first.userData };
    for (const m of meshes) m.removeFromParent();
    parent.add(result);
    merged++;
    removed += meshes.length;
  }
  // Retain parent groups for picking, remove empty static child groups only.
  function clean(o: THREE.Object3D) {
    for (const child of [...o.children])
      if (!excluded.has(child) && !child.userData.dynamic && child instanceof THREE.Group) {
        clean(child);
        if (!child.children.length) child.removeFromParent();
      }
  }
  clean(parent);
  return { merged, removed };
}
export function pixelRatio(dpr: number, w: number, h: number, mobile: boolean) {
  return Math.max(
    0.75,
    Math.min(dpr, 1.65, Math.sqrt((mobile ? 1_120_000 : 2_650_000) / Math.max(1, w * h))),
  );
}
export class DynamicResolution {
  scale = 1;
  private slow = 0;
  private fast = 0;
  private lastChange = -Infinity;
  update(now: number, ms: number, moving: boolean) {
    if (!moving) {
      this.slow = 0;
      this.fast = 0;
      if (this.scale < 1) {
        this.scale = 1;
        this.lastChange = now;
        return true;
      }
      return false;
    }
    if (ms > 30) {
      this.slow++;
      this.fast = 0;
    } else if (ms < 17) {
      this.fast++;
      this.slow = 0;
    } else {
      this.slow = Math.max(0, this.slow - 1);
      this.fast = 0;
    }
    if (now - this.lastChange < 1000) return false;
    if (this.slow >= 8 && this.scale > 0.73) {
      this.scale = Math.max(0.73, this.scale - 0.12);
      this.lastChange = now;
      this.slow = 0;
      return true;
    }
    if (this.fast >= 30 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.12);
      this.lastChange = now;
      this.fast = 0;
      return true;
    }
    return false;
  }
}
