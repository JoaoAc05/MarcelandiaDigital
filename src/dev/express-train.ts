import * as THREE from 'three';
import { batchStatic } from '../optimization.ts';
import { educationSlideIndex, expressConfig, type EducationBillboard } from './express-config.ts';

/** Original, dev-only miniature steam railway, oriented along the map's Z axis. */
export const EXPRESS_WEST_EXTENSION = 8.5;
export const EXPRESS_RAIL_X = -116.5;
export const EXPRESS_GAUGE = 3.5;
export const EXPRESS_IDLE_SECONDS = 60;
const RAIL_TOP = 0.94;
const SPEED = 4.4;
// Conservative world-Z offsets of the four solid sections with rotation.y = PI.
const SECTION_BOUNDS = [
  [-8.65, 8.4],
  [7.35, 17.6],
  [16.5, 31.8],
  [30.7, 46],
] as const;
const EDGE_MARGIN = 1.5;
const EXIT_LEAD = 2;
const TRAIN_SECTIONS = SECTION_BOUNDS.length;

type Bounds = { halfWidth: number; backRoad: number; frontRoad: number; roadLength: number };
export function expressRoute(bounds: Bounds) {
  // The train enters from positive Z, then leaves at the negative-Z rail end.
  const start = bounds.backRoad - 10;
  const end = bounds.frontRoad + 10;
  const min = start - SECTION_BOUNDS[TRAIN_SECTIONS - 1][1] - EDGE_MARGIN;
  const max = end - SECTION_BOUNDS[0][0] + EDGE_MARGIN;
  if (end - start <= SECTION_BOUNDS[TRAIN_SECTIONS - 1][1] - SECTION_BOUNDS[0][0])
    throw Error('Expresso: a faixa ferroviária é curta para a composição.');
  const travel = (max - min) / SPEED;
  return { x: -bounds.halfWidth - 2.5, start, end, min, max, travel };
}
export type ExpressRoute = ReturnType<typeof expressRoute>;

function expressZ(elapsed: number, route: ExpressRoute) {
  return THREE.MathUtils.lerp(
    route.max,
    route.min,
    THREE.MathUtils.clamp(elapsed / route.travel, 0, 1),
  );
}

/** Reveal a section when its leading end reaches the rails and dissolve it as it
 * travels past the far end. The last wagon clears the track before the pause. */
export function expressSectionAlpha(elapsed: number, route: ExpressRoute, section: number) {
  if (elapsed <= 0 || elapsed >= route.travel) return 0;
  const [leading, trailing] = SECTION_BOUNDS[section];
  const z = expressZ(elapsed, route);
  const length = trailing - leading;
  const smooth = (t: number) => {
    const a = THREE.MathUtils.clamp(t, 0, 1);
    return a * a * (3 - 2 * a);
  };
  return (
    smooth((route.end + EDGE_MARGIN - (z + leading)) / (length + EDGE_MARGIN)) *
    smooth((z + trailing - route.start + EDGE_MARGIN) / (length + EDGE_MARGIN + EXIT_LEAD))
  );
}

/** One forward passage, then fully hidden for a minute before returning at the entrance. */
export function expressPose(seconds: number, route: ExpressRoute) {
  const cycle = route.travel + EXPRESS_IDLE_SECONDS;
  const remainder = seconds % cycle;
  const local = remainder < 0 ? remainder + cycle : remainder;
  const active = local < route.travel;
  const elapsed = Math.min(local, route.travel);
  const alpha = active
    ? Math.max(
        ...Array.from({ length: TRAIN_SECTIONS }, (_, i) => expressSectionAlpha(elapsed, route, i)),
      )
    : 0;
  const z = expressZ(elapsed, route);
  return { x: route.x, z, direction: -1, active, alpha, elapsed };
}

/** Manual requests never interrupt a visible passage or move the camera. */
export class ExpressSchedule {
  private startAt = 0;
  constructor(private route: ExpressRoute) {}
  phase(seconds: number) {
    return expressPose(Math.max(0, seconds - this.startAt), this.route);
  }
  request(seconds: number): 'started' | 'already-running' {
    if (this.phase(seconds).active) return 'already-running';
    this.startAt = seconds;
    return 'started';
  }
}

const colors = {
  green: 0x20584c,
  greenDark: 0x173e38,
  burgundy: 0x78343c,
  red: 0xa84a48,
  brass: 0xd4aa62,
  brassDark: 0x967449,
  black: 0x26302d,
  steel: 0x7c8a8c,
  iron: 0x475352,
  cream: 0xe7d7a8,
  glass: 0x7399a6,
  timber: 0x6b4d36,
  earth: 0x8f9282,
  ballast: 0xa4a79b,
};

type Axis = 'x' | 'y' | 'z';
type Wheel = { group: THREE.Group; radius: number };
type Linkage = {
  main: THREE.Group;
  slider: THREE.Group;
  rod: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  x: number;
  radius: number;
};
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

function makeBuilder() {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const geoCache = new Map<string, THREE.BufferGeometry>();
  function geo(key: string, make: () => THREE.BufferGeometry) {
    let value = geoCache.get(key);
    if (!value) {
      value = make();
      geometries.add(value);
      geoCache.set(key, value);
    }
    return value;
  }
  function mat(color: number, metalness = 0.1, roughness = 0.63) {
    const key = [color, metalness, roughness].join(':');
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
      cache.set(key, m);
      materials.add(m);
    }
    return m;
  }
  function group(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function mesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    shadows = true,
  ) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = shadows;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(
    p: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.MeshStandardMaterial,
    shadows = true,
  ) {
    const m = mesh(
      p,
      geo('box', () => new THREE.BoxGeometry(1, 1, 1)),
      material,
      x,
      y,
      z,
      shadows,
    );
    m.scale.set(w, h, d);
    return m;
  }
  function cylinder(
    p: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
    material: THREE.MeshStandardMaterial,
    axis: Axis = 'y',
    r2 = r,
    segments = 24,
    shadows = true,
  ) {
    const m = mesh(
      p,
      geo(
        ['cyl', r, length, r2, segments].join(':'),
        () => new THREE.CylinderGeometry(r, r2, length, segments),
      ),
      material,
      x,
      y,
      z,
      shadows,
    );
    if (axis === 'x') m.rotation.z = -Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    return m;
  }
  function sphere(
    p: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    material: THREE.MeshStandardMaterial,
    shadows = true,
  ) {
    return mesh(
      p,
      geo('ico:' + r, () => new THREE.IcosahedronGeometry(r, 1)),
      material,
      x,
      y,
      z,
      shadows,
    );
  }
  function torus(
    p: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    tube: number,
    material: THREE.MeshStandardMaterial,
    axis: Axis = 'z',
  ) {
    const m = mesh(
      p,
      geo(['torus', r, tube].join(':'), () => new THREE.TorusGeometry(r, tube, 7, 30)),
      material,
      x,
      y,
      z,
    );
    if (axis === 'x') m.rotation.y = Math.PI / 2;
    if (axis === 'y') m.rotation.x = Math.PI / 2;
    return m;
  }
  function rod(
    p: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r: number,
    material: THREE.MeshStandardMaterial,
  ) {
    const m = cylinder(p, 0, 0, 0, r, 1, material, 'y', r, 9);
    placeRod(m, a, b);
    return m;
  }
  function placeRod(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const diff = new THREE.Vector3().subVectors(b, a);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.scale.y = diff.length();
    m.quaternion.setFromUnitVectors(UP, diff.normalize());
  }
  function extruded(
    p: THREE.Object3D,
    shape: THREE.Shape,
    depth: number,
    material: THREE.MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 12,
    });
    geometries.add(geometry);
    return mesh(p, geometry, material, x, y, z);
  }
  function plate(
    p: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    text: string,
    sub: string,
    yaw: number,
  ) {
    if (typeof document === 'undefined') return;
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 256;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#203d38';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = '#d6ae69';
    ctx.lineWidth = 10;
    ctx.strokeRect(13, 13, cv.width - 26, cv.height - 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6e7bf';
    ctx.font = 'bold 100px Georgia, serif';
    ctx.fillText(text, 384, sub ? 91 : 128, 704);
    if (sub) {
      ctx.font = 'bold 55px Arial, sans-serif';
      ctx.fillText(sub, 384, 181, 704);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.add(tex);
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.05 });
    materials.add(m);
    const geometry = new THREE.PlaneGeometry(width, height);
    geometries.add(geometry);
    mesh(p, geometry, m, x, y, z, false).rotation.y = yaw;
  }
  return {
    geometries,
    materials,
    textures,
    mat,
    group,
    mesh,
    box,
    cylinder,
    sphere,
    torus,
    rod,
    placeRod,
    extruded,
    plate,
  };
}
type Builder = ReturnType<typeof makeBuilder>;
type Paint = ReturnType<typeof palette>;
function palette(b: Builder) {
  return {
    green: b.mat(colors.green, 0.22, 0.56),
    dark: b.mat(colors.greenDark, 0.22, 0.58),
    burgundy: b.mat(colors.burgundy, 0.24, 0.54),
    red: b.mat(colors.red, 0.3),
    brass: b.mat(colors.brass, 0.56, 0.39),
    bronze: b.mat(colors.brassDark, 0.42, 0.56),
    black: b.mat(colors.black, 0.24, 0.77),
    iron: b.mat(colors.iron, 0.42, 0.58),
    steel: b.mat(colors.steel, 0.48, 0.48),
    cream: b.mat(colors.cream, 0.1, 0.65),
    glass: b.mat(colors.glass, 0.14, 0.35),
    wood: b.mat(colors.timber, 0, 0.93),
    rock: b.mat(colors.ballast, 0, 1),
    earth: b.mat(colors.earth, 0, 0.96),
  };
}

function makeTrack(root: THREE.Object3D, b: Builder, p: Paint, route: ExpressRoute) {
  const track = b.group(root, route.x, 0, 0);
  track.name = 'EXPRESSO_FERROVIA_DEV';
  track.userData.dynamic = true; // Already batched locally; keep the owned resources together.
  const length = route.end - route.start;
  const mid = (route.end + route.start) / 2;
  const ballast = new THREE.Shape();
  ballast.moveTo(-3.95, 0.24);
  ballast.lineTo(3.95, 0.24);
  ballast.lineTo(2.92, 0.52);
  ballast.lineTo(-2.92, 0.52);
  ballast.closePath();
  b.extruded(track, ballast, length, p.rock, 0, 0, route.start);
  for (let z = route.start + 0.65, i = 0; z < route.end - 0.4; z += 1.65, i++) {
    b.box(track, 0, 0.56, z, 5.8, 0.2, 0.49, i % 3 ? p.wood : p.bronze, false);
    for (const s of [-1, 1]) {
      b.box(track, (s * EXPRESS_GAUGE) / 2, 0.685, z, 0.49, 0.09, 0.3, p.iron, false);
    }
  }
  for (const side of [-1, 1]) {
    const x = (side * EXPRESS_GAUGE) / 2;
    b.box(track, x, 0.71, mid, 0.43, 0.1, length, p.iron, false);
    b.box(track, x, 0.815, mid, 0.15, 0.17, length, p.steel, false);
    b.box(track, x, 0.9, mid, 0.34, 0.08, length, p.steel, false);
    for (let z = route.start + 9; z < route.end - 3; z += 18) {
      b.box(track, x + side * 0.115, 0.815, z, 0.09, 0.17, 0.85, p.iron, false);
      for (const dz of [-0.27, 0.27])
        b.cylinder(
          track,
          x + side * 0.18,
          0.815,
          z + dz,
          0.065,
          0.07,
          p.brass,
          'x',
          0.065,
          7,
          false,
        );
    }
  }
  // Open endpoints deliberately: no buffers that imply a permanent obstruction.
  batchStatic(track, new Set(), 48);
  return track;
}

function checkEducationBoardPosition(
  bounds: Bounds,
  route: ExpressRoute,
  settings: EducationBillboard,
) {
  if (!settings.enabled) return;
  const angle = THREE.MathUtils.degToRad(settings.rotationDeg);
  // Conservative footprint of the 20-unit board and its 1.25-unit supports.
  const halfX = 10 * Math.abs(Math.cos(angle)) + 0.625 * Math.abs(Math.sin(angle));
  const halfZ = 10 * Math.abs(Math.sin(angle)) + 0.625 * Math.abs(Math.cos(angle));
  const x = -bounds.halfWidth + settings.offsetX;
  const z = bounds.backRoad + settings.offsetZ;
  if (
    x - halfX <= route.x + 3.95 + 0.5 ||
    x + halfX >= -bounds.roadLength / 2 ||
    z - halfZ <= route.start ||
    z + halfZ >= route.end
  ) {
    throw new Error(
      'config/express-dev.json: outdoor educacional deve ficar entre os trilhos e o asfalto; confira offsetX, offsetZ e rotationDeg.',
    );
  }
}

function educationBoard(
  root: THREE.Object3D,
  b: Builder,
  p: Paint,
  bounds: Bounds,
  settings: EducationBillboard,
) {
  // Position relative to the western edge of the original island and the back road.
  const g = b.group(
    root,
    -bounds.halfWidth + settings.offsetX,
    0.24,
    bounds.backRoad + settings.offsetZ,
  );
  g.name = 'EXPRESSO_EDUCACAO_DEV';
  g.userData.dynamic = true;
  g.userData.billboardId = settings.id;
  g.rotation.y = THREE.MathUtils.degToRad(settings.rotationDeg);
  for (const x of [-7, 7]) {
    b.box(g, x, 0.22, 0, 1.35, 0.44, 1.25, p.rock);
    b.box(g, x, 3.3, 0, 0.46, 6.4, 0.48, p.iron);
  }
  b.box(g, 0, 7.7, 0, 20, 6.8, 0.64, p.dark);
  b.box(g, 0, 7.7, 0, 19.6, 6.4, 0.73, p.brass);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.7,
    emissive: 0xffffff,
    emissiveIntensity: 0.06,
  });
  b.materials.add(material);
  const textureList = settings.slides.map((slide) => {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 1152;
    cv.height = 384;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = slide.color;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#e8c786';
    ctx.fillRect(0, 0, cv.width, 12);
    ctx.fillRect(0, cv.height - 12, cv.width, 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff6df';
    ctx.font = 'bold 75px Arial, sans-serif';
    ctx.fillText(slide.text, cv.width / 2, slide.subtitle ? 148 : cv.height / 2, cv.width - 92);
    ctx.font = 'bold 43px Arial, sans-serif';
    if (slide.subtitle) ctx.fillText(slide.subtitle, cv.width / 2, 248, cv.width - 92);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    b.textures.add(t);
    return t;
  });
  const geo = new THREE.PlaneGeometry(19.25, 6.1);
  b.geometries.add(geo);
  for (const direction of [-1, 1]) {
    const face = b.mesh(g, geo, material, 0, 7.7, direction * 0.38, false);
    if (direction === -1) face.rotation.y = Math.PI;
  }
  let selected = -1;
  const update = (seconds: number) => {
    const index = educationSlideIndex(seconds, settings);
    if (index < 0 || selected === index) return false;
    selected = index;
    const tex = textureList[index];
    if (tex) {
      material.color.setHex(0xffffff);
      material.map = tex;
      material.emissiveMap = tex;
      material.needsUpdate = true;
    } else {
      material.map = null;
      material.emissiveMap = null;
      material.color.setStyle(settings.slides[index].color);
      material.needsUpdate = true;
    }
    return true;
  };
  update(0);
  batchStatic(g, new Set(), 0);
  return {
    group: g,
    update,
    setNight(night: boolean) {
      material.emissiveIntensity = night ? 0.8 : 0.06;
    },
  };
}

function wheelSet(
  b: Builder,
  p: Paint,
  parent: THREE.Object3D,
  wheels: Wheel[],
  z: number,
  radius: number,
  driven: boolean,
) {
  const g = b.group(parent, 0, radius, z);
  g.userData.dynamic = true;
  b.cylinder(g, 0, 0, 0, 0.14, EXPRESS_GAUGE + 0.6, p.iron, 'x', 0.14, 12);
  for (const side of [-1, 1]) {
    const x = (side * EXPRESS_GAUGE) / 2;
    const face = x + side * 0.17;
    b.torus(g, x, 0, 0, radius - 0.125, 0.125, p.steel, 'x');
    b.torus(g, x - side * 0.14, 0, 0, radius - 0.02, 0.075, p.iron, 'x');
    b.torus(g, face, 0, 0, radius * 0.79, radius * 0.055, driven ? p.burgundy : p.iron, 'x');
    b.cylinder(g, x, 0, 0, radius * 0.26, 0.46, p.burgundy, 'x');
    b.cylinder(g, face + side * 0.1, 0, 0, radius * 0.16, 0.1, p.brass, 'x');
    for (let i = 0; i < (driven ? 10 : 7); i++) {
      const a = (i * TAU) / (driven ? 10 : 7);
      const m = b.box(
        g,
        face,
        Math.cos(a) * radius * 0.47,
        Math.sin(a) * radius * 0.47,
        0.15,
        radius * 0.68,
        radius * 0.11,
        driven ? p.burgundy : p.iron,
      );
      m.rotation.x = a;
    }
    if (driven) {
      b.cylinder(g, x + side * 0.3, radius * 0.34, 0, 0.14, 0.18, p.brass, 'x');
      b.box(g, face, -radius * 0.46, 0, 0.17, radius * 0.33, radius * 0.56, p.burgundy);
    }
  }
  batchStatic(g, new Set(), 0);
  wheels.push({ group: g, radius });
}

function archRoof(
  b: Builder,
  material: THREE.MeshStandardMaterial,
  parent: THREE.Object3D,
  width: number,
  length: number,
  y: number,
  z: number,
) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.quadraticCurveTo(-width * 0.34, 0.56, 0, 0.64);
  s.quadraticCurveTo(width * 0.34, 0.56, width / 2, 0);
  s.lineTo(width / 2, -0.14);
  s.lineTo(-width / 2, -0.14);
  s.closePath();
  return b.extruded(parent, s, length, material, 0, y, z - length / 2);
}

function buffers(b: Builder, p: Paint, g: THREE.Group, z: number, side: number) {
  b.box(g, 0, 1.67, z, 4.32, 0.48, 0.28, p.burgundy);
  for (const x of [-1.52, 1.52]) {
    b.cylinder(g, x, 1.67, z + side * 0.22, 0.18, 0.55, p.iron, 'z');
    b.cylinder(g, x, 1.67, z + side * 0.49, 0.36, 0.13, p.steel, 'z');
  }
  b.box(g, 0, 1.5, z + side * 0.38, 0.37, 0.25, 0.77, p.iron);
  b.torus(g, 0, 1.52, z + side * 0.79, 0.2, 0.075, p.iron, 'x');
}

function glazing(
  b: Builder,
  p: Paint,
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  side: number,
) {
  b.box(g, x, y, z, 0.12, h + 0.16, w + 0.17, p.brass, false);
  b.box(g, x + side * 0.073, y, z, 0.06, h, w, p.glass, false);
  b.box(g, x + side * 0.11, y, z, 0.045, h, 0.075, p.cream, false);
  b.box(g, x + side * 0.11, y + h * 0.05, z, 0.045, 0.07, w, p.cream, false);
}

function locomotive(
  b: Builder,
  p: Paint,
  train: THREE.Group,
  wheels: Wheel[],
  linkages: Linkage[],
  lamp: THREE.MeshStandardMaterial,
) {
  const g = b.group(train);
  g.name = 'Locomotiva a vapor';
  const drive = 1.24;
  b.box(g, 0, 2.33, 0.05, 4.23, 0.53, 14.65, p.black);
  b.box(g, 0, 2.63, -0.35, 4.85, 0.23, 13.7, p.burgundy);
  for (const side of [-1, 1]) {
    b.box(g, side * 2.21, 2.77, 0.1, 0.65, 0.16, 12.1, p.black);
    b.box(g, side * 2.53, 2.8, 0.1, 0.07, 0.12, 12.0, p.brass);
    // Connecting handrail and stanchions on each side of the cylindrical boiler.
    b.rod(
      g,
      new THREE.Vector3(side * 1.51, 4.75, -3.3),
      new THREE.Vector3(side * 1.51, 4.75, 6),
      0.055,
      p.brass,
    );
    for (const z of [-2.8, -0.1, 2.9, 5.6])
      b.rod(
        g,
        new THREE.Vector3(side * 1.32, 4.65, z),
        new THREE.Vector3(side * 1.51, 4.75, z),
        0.07,
        p.bronze,
      );
    // Cylinders, valve sleeves and a moving crosshead ahead of the drivers.
    b.cylinder(g, side * 1.95, 1.57, 4.7, 0.62, 1.85, p.iron, 'z');
    b.cylinder(g, side * 1.95, 1.57, 5.65, 0.66, 0.16, p.steel, 'z');
    b.cylinder(g, side * 1.95, 2.18, 4.76, 0.24, 1.55, p.bronze, 'z');
    b.box(g, side * 2.12, 1.28, 3.7, 0.16, 0.15, 1.65, p.steel);
    const main = b.group(g, side * 2.03, drive, 0);
    main.userData.dynamic = true;
    b.box(main, 0, 0, -0.45, 0.14, 0.19, 7.0, p.steel);
    for (const z of [-3.7, -0.45, 2.8]) b.cylinder(main, 0, 0, z, 0.22, 0.18, p.brass, 'x');
    const slider = b.group(g, side * 2.19, 1.57, 4.15);
    slider.userData.dynamic = true;
    b.box(slider, 0, 0, 0, 0.29, 0.31, 0.43, p.steel);
    const rod = b.cylinder(g, 0, 0, 0, 0.105, 1, p.steel, 'y', 0.105, 10);
    rod.userData.dynamic = true;
    linkages.push({ main, slider, rod, x: side * 2.15, radius: drive });
  }
  // Boiler, firebox, smoke box, rings and front circular door.
  b.cylinder(g, 0, 4.16, 0.4, 1.52, 9.25, p.green, 'z', 1.52, 36);
  b.cylinder(g, 0, 4.16, 5.48, 1.47, 1.72, p.black, 'z', 1.47, 36);
  b.cylinder(g, 0, 4.16, 6.37, 1.38, 0.19, p.iron, 'z', 1.38, 36);
  b.torus(g, 0, 4.16, 6.49, 1.23, 0.075, p.brass);
  b.cylinder(g, 0, 4.16, 6.52, 0.2, 0.25, p.brass, 'z', 0.2, 16);
  b.box(g, 0, 4.16, 6.68, 0.76, 0.12, 0.13, p.brass);
  for (const z of [-3.65, -1.37, 1.1, 3.4, 4.95])
    b.cylinder(g, 0, 4.16, z, 1.56, 0.13, p.brass, 'z', 1.56, 36);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    b.sphere(g, Math.cos(a) * 1.32, 4.16 + Math.sin(a) * 1.32, 6.51, 0.065, p.steel, false);
  }
  // Steam dome, sand dome, whistle, safety valves and a flared chimney.
  b.cylinder(g, 0, 5.79, -0.85, 0.61, 0.42, p.brass);
  b.sphere(g, 0, 6.0, -0.85, 0.58, p.brass).scale.y = 0.58;
  b.cylinder(g, 0, 5.8, 1.94, 0.52, 0.48, p.green);
  b.sphere(g, 0, 6.06, 1.94, 0.5, p.green).scale.y = 0.5;
  b.cylinder(g, -0.48, 6.0, -2.36, 0.11, 0.63, p.brass, 'y', 0.17, 12);
  b.cylinder(g, 0.46, 5.89, -2.41, 0.13, 0.4, p.brass, 'y', 0.15, 12);
  b.cylinder(g, 0, 5.84, 4.9, 0.64, 0.3, p.black);
  b.cylinder(g, 0, 6.32, 4.9, 0.43, 0.77, p.black, 'y', 0.55);
  b.cylinder(g, 0, 6.79, 4.9, 0.66, 0.21, p.brass, 'y', 0.49);
  b.cylinder(g, 0, 6.91, 4.9, 0.65, 0.08, p.black);
  b.cylinder(g, 0, 6.96, 4.9, 0.45, 0.035, p.black);
  // Cab with raised arched roof, metal framing, rear window and entry steps.
  b.box(g, 0, 4.73, -5.38, 4.65, 4.08, 3.77, p.burgundy);
  b.box(g, 0, 2.9, -5.38, 4.8, 0.22, 3.9, p.brass);
  for (const side of [-1, 1]) {
    glazing(b, p, g, side * 2.35, 5.35, -5.58, 1.63, 1.38, side);
    b.box(g, side * 2.36, 3.56, -5.4, 0.08, 0.99, 2.86, p.dark);
    b.plate(g, side * 2.42, 3.56, -5.43, 2.57, 0.85, '01', 'EXPRESSO', (side * Math.PI) / 2);
    for (let i = 0; i < 3; i++)
      b.box(g, side * 2.36, 0.79 + i * 0.59, -6.79, 0.75, 0.11, 0.55, p.iron);
    b.rod(
      g,
      new THREE.Vector3(side * 2.42, 2.2, -6.79),
      new THREE.Vector3(side * 2.42, 4.55, -6.79),
      0.075,
      p.brass,
    );
    // Small rivet rows run along the lower cab and frame.
    for (const z of [-6.9, -6.3, -5.7, -5.1, -4.5, -3.9])
      b.sphere(g, side * 2.37, 3.03, z, 0.055, p.brass, false);
  }
  for (const x of [-1.32, 1.32]) {
    b.box(g, x, 5.33, -7.3, 1.22, 1.37, 0.1, p.brass, false);
    b.box(g, x, 5.33, -7.36, 1.08, 1.2, 0.055, p.glass, false);
    b.box(g, x, 5.33, -7.4, 0.055, 1.2, 0.035, p.cream, false);
  }
  archRoof(b, p.black, g, 5.22, 4.45, 6.77, -5.38);
  b.box(g, 0, 7.44, -5.2, 1.55, 0.12, 1.95, p.burgundy);
  // Headlamp with brass bezel and amber glass.
  b.cylinder(g, 0, 5.82, 6.24, 0.53, 0.8, p.black, 'z');
  b.torus(g, 0, 5.82, 6.69, 0.46, 0.075, p.brass);
  b.cylinder(g, 0, 5.82, 6.73, 0.43, 0.09, lamp, 'z', 0.43, 30, false);
  buffers(b, p, g, 7.03, 1);
  buffers(b, p, g, -7.33, -1);
  // Angled pilot / cowcatcher with individual bars, not a flat block.
  for (let i = -5; i <= 5; i++)
    b.rod(
      g,
      new THREE.Vector3(i * 0.39, 1.68, 7.28),
      new THREE.Vector3(i * 0.42, 0.4, 8.54),
      0.075,
      p.burgundy,
    );
  b.box(g, 0, 0.43, 8.47, 4.65, 0.17, 0.24, p.burgundy);
  for (const z of [-3.7, -0.45, 2.8]) wheelSet(b, p, g, wheels, z, drive, true);
  for (const z of [5.48, 6.75]) wheelSet(b, p, g, wheels, z, 0.66, false);
  wheelSet(b, p, g, wheels, -6.25, 0.77, false);
  batchStatic(g, new Set(), 0);
}
function tender(b: Builder, p: Paint, train: THREE.Group, wheels: Wheel[]) {
  const g = b.group(train, 0, 0, -12.48);
  g.name = 'Tender de carvão e água';
  b.box(g, 0, 1.92, 0, 4.55, 0.55, 8.1, p.black);
  b.box(g, 0, 3.18, 0, 4.45, 2.32, 7.76, p.green);
  b.box(g, 0, 2.19, 0, 4.72, 0.24, 8.03, p.burgundy);
  b.box(g, 0, 4.38, 0, 4.6, 0.16, 7.99, p.brass);
  b.box(g, 0, 4.48, 0, 4.12, 0.12, 7.6, p.black);
  // Coal bin with irregular individual lumps, and a separate reservoir hatch.
  for (let i = 0; i < 27; i++) {
    const x = Math.sin(i * 2.399) * 1.56;
    const z = 0.25 + (i % 7) * 0.45;
    b.sphere(
      g,
      x,
      4.59 + 0.15 * Math.cos(i * 1.37),
      z,
      0.3 + (i % 4) * 0.065,
      i % 3 ? p.black : p.iron,
    );
  }
  b.cylinder(g, 0, 4.66, -2.55, 0.61, 0.22, p.iron);
  b.cylinder(g, 0, 4.8, -2.55, 0.32, 0.07, p.brass);
  for (const side of [-1, 1]) {
    b.box(g, side * 2.25, 3.27, 0, 0.09, 1.75, 6.89, p.dark);
    b.plate(
      g,
      side * 2.31,
      3.35,
      0,
      6.34,
      1.65,
      'EXPRESSO',
      'DO CONHECIMENTO',
      (side * Math.PI) / 2,
    );
    for (const z of [-3.63, 3.63])
      for (let i = 0; i < 5; i++) b.sphere(g, side * 2.27, 2.6 + i * 0.36, z, 0.06, p.brass, false);
    for (let i = 0; i < 5; i++)
      b.box(g, side * 1.85, 2.08 + i * 0.46, -3.98, 0.67, 0.09, 0.19, p.steel);
    for (const dx of [-0.33, 0.33])
      b.rod(
        g,
        new THREE.Vector3(side * 1.85 + dx, 1.9, -4.12),
        new THREE.Vector3(side * 1.85 + dx, 4.55, -4.12),
        0.065,
        p.brass,
      );
  }
  for (const z of [-2.72, 0, 2.72]) wheelSet(b, p, g, wheels, z, 0.86, false);
  buffers(b, p, g, 4.02, 1);
  buffers(b, p, g, -4.02, -1);
  batchStatic(g, new Set(), 0);
}

function coach(
  b: Builder,
  p: Paint,
  train: THREE.Group,
  wheels: Wheel[],
  center: number,
  number: string,
  tail: boolean,
  rearLamp: THREE.MeshStandardMaterial,
) {
  const g = b.group(train, 0, 0, center);
  g.name = 'Vagão de passageiros ' + number;
  const L = 13.1;
  b.box(g, 0, 1.94, 0, 4.56, 0.45, L, p.black);
  b.box(g, 0, 3.66, 0, 4.42, 3.25, L - 0.12, p.green);
  b.box(g, 0, 4.66, 0, 4.5, 1.45, L - 0.15, p.cream);
  b.box(g, 0, 2.22, 0, 4.62, 0.2, L, p.burgundy);
  archRoof(b, p.burgundy, g, 4.95, L + 0.22, 5.42, 0);
  for (const z of [-4, 0, 4]) {
    b.box(g, 0, 6.1, z, 1.1, 0.11, 0.74, p.iron);
    b.box(g, 0, 6.18, z, 0.85, 0.12, 0.53, p.black);
  }
  for (const side of [-1, 1]) {
    const x = side * 2.29;
    b.box(g, x, 3.88, 0, 0.075, 0.11, L - 0.25, p.brass, false);
    b.box(g, x, 2.43, 0, 0.075, 0.09, L - 0.25, p.brass, false);
    for (let i = 0; i < 6; i++) {
      const z = -4.07 + i * 1.63;
      glazing(b, p, g, x, 4.61, z, 1.29, 1.13, side);
      b.box(g, x + side * 0.03, 3.22, z, 0.07, 0.98, 1.36, p.dark, false);
      b.box(g, x + side * 0.076, 3.22, z, 0.04, 0.79, 1.12, p.green, false);
    }
    b.plate(g, x + side * 0.13, 3.23, 0, 4.7, 0.68, 'EXPRESSO', '', (side * Math.PI) / 2);
    for (const z of [-5.68, 5.68]) {
      b.box(g, x, 3.72, z, 0.11, 2.86, 0.99, p.burgundy);
      glazing(b, p, g, x + side * 0.07, 4.56, z, 0.59, 0.91, side);
      b.cylinder(g, x + side * 0.17, 3.24, z + 0.28, 0.08, 0.15, p.brass, 'x', 0.08, 8);
      b.box(g, side * 2.38, 1.75, z, 0.7, 0.12, 1.07, p.iron);
      b.box(g, side * 2.52, 1.38, z, 0.72, 0.1, 1.07, p.iron);
      b.rod(
        g,
        new THREE.Vector3(side * 2.49, 1.7, z - 0.49),
        new THREE.Vector3(side * 2.49, 3.85, z - 0.49),
        0.06,
        p.brass,
      );
    }
  }
  for (const side of [-1, 1]) {
    const z = side * (L / 2 + 0.015);
    b.box(g, 0, 3.55, z, 1.27, 2.2, 0.13, p.burgundy);
    b.box(g, 0, 4.2, z + side * 0.085, 0.82, 0.75, 0.06, p.glass);
    b.box(g, 0, 3.08, z + side * 0.1, 1.4, 0.15, 0.11, p.brass);
    buffers(b, p, g, z, side);
  }
  for (const z of [-4.95, 4.95]) {
    b.box(g, 0, 1.22, z, 3.42, 0.47, 2.75, p.iron);
    for (const side of [-1, 1]) {
      b.box(g, side * 1.91, 1.36, z, 0.18, 0.23, 1.63, p.steel);
      b.cylinder(g, side * 1.91, 1.36, z, 0.25, 0.29, p.bronze, 'x');
    }
    for (const dz of [-0.88, 0.88]) wheelSet(b, p, g, wheels, z + dz, 0.75, false);
  }
  b.box(g, 0, 1.44, 0.7, 2.9, 0.76, 2.8, p.black);
  if (tail)
    for (const x of [-1.62, 1.62]) {
      b.cylinder(g, x, 3.06, -6.66, 0.23, 0.24, p.black, 'z');
      b.cylinder(g, x, 3.06, -6.82, 0.16, 0.07, rearLamp, 'z', 0.16, 16, false);
    }
  batchStatic(g, new Set(), 0);
}

export type ExpressRailway = {
  update: (seconds: number, paused: boolean) => boolean;
  request: (seconds: number) => 'started' | 'already-running';
  running: () => boolean;
  setNight: (night: boolean) => void;
  position: () => { x: number; z: number };
  blocksDecoration: (x: number, z: number, radius: number) => boolean;
  dispose: () => void;
};

export function createExpressRailway(
  root: THREE.Object3D,
  bounds: Bounds,
  billboard = expressConfig.educationBillboard,
): ExpressRailway {
  const route = expressRoute(bounds);
  checkEducationBoardPosition(bounds, route, billboard);
  const infrastructure = makeBuilder();
  const infrastructurePaint = palette(infrastructure);
  const track = makeTrack(root, infrastructure, infrastructurePaint, route);
  const board = billboard.enabled
    ? educationBoard(root, infrastructure, infrastructurePaint, bounds, billboard)
    : undefined;
  const b = makeBuilder(),
    p = palette(b);
  const train = b.group(root, route.x, RAIL_TOP, route.max);
  train.rotation.y = Math.PI;
  train.name = 'EXPRESSO_CONHECIMENTO_DEV';
  train.userData.dynamic = true;
  const wheels: Wheel[] = [],
    linkages: Linkage[] = [];
  const lamp = b.mat(0xf7d49a, 0, 0.3),
    rearLamp = b.mat(0xc93b2d, 0, 0.48);
  lamp.emissive.setHex(0xffc46d);
  rearLamp.emissive.setHex(0xfb4129);
  locomotive(b, p, train, wheels, linkages, lamp);
  tender(b, p, train, wheels);
  coach(b, p, train, wheels, -24.15, '01', false, rearLamp);
  coach(b, p, train, wheels, -38.35, '02', true, rearLamp);

  // Each car has an independent material set; reveal the train progressively.
  // Alpha hashing retains the depth buffer, avoiding transparent layers shining through one another.
  const parts = train.children.map((part) => {
    const materials = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    const shadowMeshes: THREE.Mesh[] = [];
    part.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial))
        return;
      const original = obj.material;
      let material = materials.get(original);
      if (!material) {
        material = original.clone();
        b.materials.add(material);
        materials.set(original, material);
      }
      obj.material = material;
      if (obj.castShadow) shadowMeshes.push(obj);
    });
    return { part, materials, shadowMeshes, lastAlpha: -1 };
  });
  const boardBounds = board ? new THREE.Box3().setFromObject(board.group) : null;
  const smoke = b.group(train);
  smoke.name = 'EXPRESSO_SMOKE_DEV';
  smoke.userData.dynamic = true;
  const puffs = Array.from({ length: 11 }, (_, index) => {
    const material = new THREE.MeshStandardMaterial({
      color: 0xd6dfd9,
      roughness: 1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    b.materials.add(material);
    const puff = b.sphere(smoke, 0, 0, 0, 1, material, false);
    puff.receiveShadow = false;
    return { puff, material, index };
  });
  const schedule = new ExpressSchedule(route);
  let pos = schedule.phase(0),
    last = -Infinity,
    phaseChanged = false;
  const applyFade = () => {
    let anyVisible = false;
    parts.forEach((section, index) => {
      const alpha = pos.active ? expressSectionAlpha(pos.elapsed, route, index) : 0;
      anyVisible ||= alpha > 0.002;
      if (section.lastAlpha === alpha) return;
      section.lastAlpha = alpha;
      const fullyOpaque = alpha >= 0.999;
      section.part.visible = alpha > 0.002;
      for (const material of section.materials.values()) {
        const dissolve = !fullyOpaque && alpha > 0.002;
        if (material.alphaHash !== dissolve) {
          material.alphaHash = dissolve;
          material.needsUpdate = true;
        }
        material.transparent = false;
        material.depthWrite = true;
        material.opacity = fullyOpaque ? 1 : alpha;
      }
      section.shadowMeshes.forEach((mesh) => (mesh.castShadow = fullyOpaque));
    });
    train.visible = anyVisible;
  };
  function setPose() {
    train.position.set(pos.x, RAIL_TOP, pos.z);
    const distance = route.max - pos.z;
    for (const wheel of wheels) wheel.group.rotation.x = distance / wheel.radius;
    for (const l of linkages) {
      const a = distance / l.radius;
      const dy = Math.cos(a) * l.radius * 0.34,
        dz = Math.sin(a) * l.radius * 0.34;
      l.main.position.y = l.radius + dy;
      l.main.position.z = dz;
      l.slider.position.z = 4.1 + dz * 0.84;
      b.placeRod(
        l.rod,
        new THREE.Vector3(l.x, l.radius + dy, 2.8 + dz),
        new THREE.Vector3(l.x, 1.57, l.slider.position.z),
      );
    }
    for (const { puff, material, index } of puffs) {
      const age = (((pos.elapsed * 0.47 + index / puffs.length) % 1) + 1) % 1;
      puff.position.set(
        Math.sin(index * 1.87 + age * 3) * age * 0.94,
        7.15 + age * 5.0,
        4.9 + pos.direction * age * 6.2,
      );
      puff.scale.setScalar(0.27 + age * 0.89);
      material.opacity =
        Math.sin(age * Math.PI) *
        0.28 *
        (pos.active ? expressSectionAlpha(pos.elapsed, route, 0) : 0);
    }
    applyFade();
  }
  setPose();
  return {
    update(seconds, paused) {
      const boardChanged = board?.update(seconds) ?? false;
      if (paused || (seconds === last && !phaseChanged)) return boardChanged;
      const next = schedule.phase(seconds);
      const changed = phaseChanged || next.active || pos.active !== next.active || train.visible;
      last = seconds;
      pos = next;
      phaseChanged = false;
      if (changed) setPose();
      return changed || boardChanged;
    },
    request(seconds) {
      const result = schedule.request(seconds);
      if (result === 'started') {
        pos = schedule.phase(seconds);
        phaseChanged = true;
        setPose();
      }
      return result;
    },
    running: () => pos.active,
    position: () => ({ x: pos.x, z: pos.z }),
    blocksDecoration(x, z, radius) {
      return (
        !!boardBounds &&
        x + radius > boardBounds.min.x &&
        x - radius < boardBounds.max.x &&
        z + radius > boardBounds.min.z &&
        z - radius < boardBounds.max.z
      );
    },
    setNight(night) {
      lamp.emissiveIntensity = night ? 3.0 : 0.1;
      rearLamp.emissiveIntensity = night ? 1.65 : 0.06;
      p.glass.emissive.setHex(0xffbc62);
      p.glass.emissiveIntensity = night ? 0.95 : 0;
      puffs.forEach(({ material }) => material.color.set(night ? 0x9daaa8 : 0xd6dfd9));
      // Night lighting must also reach each section's independent fade materials.
      parts.forEach(({ materials }) => {
        for (const [original, material] of materials) {
          material.emissive.copy(original.emissive);
          material.emissiveIntensity = original.emissiveIntensity;
        }
      });
      board?.setNight(night);
    },
    dispose() {
      for (const [g, builder] of [
        [train, b],
        [track, infrastructure],
        [board?.group, infrastructure],
      ] as const) {
        if (!g) continue;
        g.traverse((obj) => {
          if (obj instanceof THREE.Mesh) builder.geometries.add(obj.geometry);
        });
        g.removeFromParent();
      }
      for (const builder of [b, infrastructure]) {
        builder.geometries.forEach((g) => g.dispose());
        builder.materials.forEach((m) => m.dispose());
        builder.textures.forEach((t) => t.dispose());
      }
    },
  };
}
// Type-only import in city.ts; the value is obtained from the dev-only dynamic module.
createExpressRailway.westExtension = EXPRESS_WEST_EXTENSION;
export type ExpressFactory = typeof createExpressRailway;
