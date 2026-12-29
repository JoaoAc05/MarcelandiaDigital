import * as THREE from 'three';
// Rasterização de emergência para ambientes sem WebGL. Usa a mesma cena e câmera.
type Face = {
  xy: number[];
  depth: number[];
  z: number;
  color: number;
  alpha: number;
  transparent: boolean;
  tex?: HTMLCanvasElement;
  uv?: number[];
};
const textureCache = new WeakMap<HTMLCanvasElement, Map<number, ImageData>>();
export const invalidateTexture = (canvas: HTMLCanvasElement) => textureCache.delete(canvas);
function textureLevel(canvas: HTMLCanvasElement, level: number) {
  let levels = textureCache.get(canvas);
  if (!levels) {
    levels = new Map();
    textureCache.set(canvas, levels);
  }
  let data = levels.get(level);
  if (data) return data;
  const src = level === 0 ? canvas : document.createElement('canvas');
  if (level) {
    src.width = Math.max(1, Math.round(canvas.width / 2 ** level));
    src.height = Math.max(1, Math.round(canvas.height / 2 ** level));
    const ctx = src.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, src.width, src.height);
  }
  data = src.getContext('2d')!.getImageData(0, 0, src.width, src.height);
  levels.set(level, data);
  return data;
}
export class SoftwareRenderer {
  domElement = document.createElement('canvas');
  ctx = this.domElement.getContext('2d')!;
  w = 0;
  h = 0;
  scale = 1;
  isSoftware = true;
  private bg = '#cbded3';
  private night = false;
  private image?: ImageData;
  private depth?: Float32Array;
  private worldCache = new WeakMap<
    THREE.Mesh,
    { matrix: THREE.Matrix4; points: Float32Array; normals: Float32Array }
  >();
  setPixelRatio(_n: number) {}
  setInteractive(_v: boolean) {
    return false;
  }
  setSize(w: number, h: number) {
    this.scale = Math.min(1, Math.sqrt(510000 / (w * h)));
    this.w = Math.max(1, Math.round(w * this.scale));
    this.h = Math.max(1, Math.round(h * this.scale));
    this.domElement.width = this.w;
    this.domElement.height = this.h;
    this.image = undefined;
    this.depth = undefined;
  }
  setNight(v: boolean) {
    this.night = v;
    this.bg = v ? '#152f3d' : '#cbded3';
  }
  dispose() {}
  render(scene: THREE.Scene, camera: THREE.Camera) {
    const ctx = this.ctx,
      w = this.w,
      h = this.h;
    if (!w || !h) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, w, h);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const viewProj = new THREE.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
      frustum = new THREE.Frustum().setFromProjectionMatrix(viewProj);
    const faces: Face[] = [],
      transparent: Face[] = [];
    const pt = new THREE.Vector3(),
      p0 = new THREE.Vector3(),
      p1 = new THREE.Vector3(),
      p2 = new THREE.Vector3(),
      normal = new THREE.Vector3(),
      a = new THREE.Vector3(),
      b = new THREE.Vector3();
    const light = new THREE.Vector3(-0.5, 0.85, 0.45).normalize();
    const shades = new Map<THREE.Material, number[]>();
    scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || !frustum.intersectsObject(o)) return;
      const m = o.material as THREE.MeshStandardMaterial;
      if (Array.isArray(m) || !m.color) return;
      const g = o.geometry as THREE.BufferGeometry,
        pos = g.getAttribute('position'),
        idx = g.index,
        uv = g.getAttribute('uv');
      if (!pos) return;
      const total = idx ? idx.count : pos.count,
        tex = m.map?.image instanceof HTMLCanvasElement ? m.map.image : undefined;
      // Cache transformed vertices and lighting normals for unchanged meshes.
      let cached = this.worldCache.get(o);
      if (!cached || !cached.matrix.equals(o.matrixWorld)) {
        const points = new Float32Array(pos.count * 3),
          normals = new Float32Array(total / 3);
        for (let i = 0; i < pos.count; i++) {
          pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          points.set([pt.x, pt.y, pt.z], i * 3);
        }
        for (let t = 0; t < total; t += 3) {
          const i = idx ? idx.getX(t) : t,
            j = idx ? idx.getX(t + 1) : t + 1,
            k = idx ? idx.getX(t + 2) : t + 2;
          p0.fromArray(points, i * 3);
          p1.fromArray(points, j * 3);
          p2.fromArray(points, k * 3);
          normal.crossVectors(a.subVectors(p1, p0), b.subVectors(p2, p0)).normalize();
          normals[t / 3] = Math.max(0, normal.dot(light));
        }
        cached = { matrix: o.matrixWorld.clone(), points, normals };
        this.worldCache.set(o, cached);
      }
      const coords = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        pt.fromArray(cached.points, i * 3).applyMatrix4(viewProj);
        coords[i * 3] = ((pt.x + 1) * w) / 2;
        coords[i * 3 + 1] = ((1 - pt.y) * h) / 2;
        coords[i * 3 + 2] = pt.z;
      }
      let colors = shades.get(m);
      if (!colors) {
        colors = [];
        for (let n = 0; n <= 128; n++) {
          const sunlight = n / 128,
            mult = this.night ? 0.37 + 0.32 * sunlight : 0.77 + 0.34 * sunlight,
            col = m.color.clone().multiplyScalar(mult);
          if (this.night && m.emissiveIntensity > 0.2 && m.emissive) col.lerp(m.emissive, 0.65);
          colors.push(col.getHex());
        }
        shades.set(m, colors);
      }
      for (let t = 0; t < total; t += 3) {
        const i = idx ? idx.getX(t) : t,
          j = idx ? idx.getX(t + 1) : t + 1,
          k = idx ? idx.getX(t + 2) : t + 2;
        const x1 = coords[3 * i],
          y1 = coords[3 * i + 1],
          x2 = coords[3 * j],
          y2 = coords[3 * j + 1],
          x3 = coords[3 * k],
          y3 = coords[3 * k + 1];
        if ((x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1) >= -0.05 && m.side !== THREE.DoubleSide)
          continue;
        if (
          Math.max(x1, x2, x3) < 0 ||
          Math.min(x1, x2, x3) > w ||
          Math.max(y1, y2, y3) < 0 ||
          Math.min(y1, y2, y3) > h
        )
          continue;
        const color = colors[Math.round(cached.normals[t / 3] * 128)],
          z = (coords[i * 3 + 2] + coords[j * 3 + 2] + coords[k * 3 + 2]) / 3;
        const face = {
          xy: [x1, y1, x2, y2, x3, y3],
          depth: [coords[i * 3 + 2], coords[j * 3 + 2], coords[k * 3 + 2]],
          z,
          color,
          alpha: m.opacity ?? 1,
          transparent: m.transparent,
          tex,
          uv:
            tex && uv
              ? [uv.getX(i), 1 - uv.getY(i), uv.getX(j), 1 - uv.getY(j), uv.getX(k), 1 - uv.getY(k)]
              : undefined,
        };
        (face.transparent ? transparent : faces).push(face);
      }
    });
    const iw = Math.round(w),
      ih = Math.round(h),
      image = this.image ?? (this.image = ctx.createImageData(iw, ih)),
      pixels = new Uint32Array(image.data.buffer),
      depth = this.depth ?? (this.depth = new Float32Array(iw * ih));
    depth.fill(Infinity);
    const rgb = parseInt(this.bg.slice(1), 16),
      rgba = (r: number, g: number, b: number) => (255 << 24) | (b << 16) | (g << 8) | r;
    pixels.fill(rgba((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255));
    for (const f of faces.concat(transparent.sort((a, b) => b.z - a.z))) {
      const [x1, y1, x2, y2, x3, y3] = f.xy,
        [z1, z2, z3] = f.depth;
      const denom = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
      if (Math.abs(denom) < 0.001) continue;
      const minX = Math.max(0, Math.floor(Math.min(x1, x2, x3))),
        maxX = Math.min(iw - 1, Math.ceil(Math.max(x1, x2, x3))),
        minY = Math.max(0, Math.floor(Math.min(y1, y2, y3))),
        maxY = Math.min(ih - 1, Math.ceil(Math.max(y1, y2, y3)));
      const cr = f.color,
        base = rgba((cr >> 16) & 255, (cr >> 8) & 255, cr & 255);
      let texData: ImageData | undefined,
        tw = 0,
        th = 0;
      if (f.tex && f.uv) {
        const projected = Math.max(
          1,
          Math.max(x1, x2, x3) - Math.min(x1, x2, x3),
          Math.max(y1, y2, y3) - Math.min(y1, y2, y3),
        );
        const level = Math.max(
          0,
          Math.min(6, Math.floor(Math.log2(Math.max(f.tex.width, f.tex.height) / projected))),
        );
        texData = textureLevel(f.tex, level);
        tw = texData.width;
        th = texData.height;
      }
      const ax = (y2 - y3) / denom,
        ay = (x3 - x2) / denom,
        bx = (y3 - y1) / denom,
        by = (x1 - x3) / denom;
      const uvs = f.uv,
        fade = this.night && !f.transparent ? 0.84 : 1;
      const td = texData?.data;
      for (let y = minY; y <= maxY; y++) {
        let a = ax * (minX + 0.5 - x3) + ay * (y + 0.5 - y3),
          b = bx * (minX + 0.5 - x3) + by * (y + 0.5 - y3),
          i = minX + y * iw;
        for (let x = minX; x <= maxX; x++, i++, a += ax, b += bx) {
          const c = 1 - a - b;
          if (a < -0.0002 || b < -0.0002 || c < -0.0002) continue;
          const z = a * z1 + b * z2 + c * z3;
          if (z >= depth[i]) continue;
          if (!f.transparent) depth[i] = z;
          let color = base,
            alpha = f.alpha;
          if (td && uvs) {
            const u = Math.max(
                0,
                Math.min(tw - 1, Math.floor((a * uvs[0] + b * uvs[2] + c * uvs[4]) * tw)),
              ),
              v = Math.max(
                0,
                Math.min(th - 1, Math.floor((a * uvs[1] + b * uvs[3] + c * uvs[5]) * th)),
              ),
              j = (u + v * tw) * 4;
            alpha *= td[j + 3] / 255;
            color = rgba(
              Math.floor(td[j] * fade),
              Math.floor(td[j + 1] * fade),
              Math.floor(td[j + 2] * fade),
            );
          }
          if (alpha >= 0.995) pixels[i] = color;
          else if (alpha > 0.005) {
            const old = pixels[i],
              mix = 1 - alpha;
            pixels[i] = rgba(
              Math.round((color & 255) * alpha + (old & 255) * mix),
              Math.round(((color >>> 8) & 255) * alpha + ((old >>> 8) & 255) * mix),
              Math.round(((color >>> 16) & 255) * alpha + ((old >>> 16) & 255) * mix),
            );
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  }
}
