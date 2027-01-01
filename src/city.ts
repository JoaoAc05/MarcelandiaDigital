import * as THREE from 'three';
import { StableCamera } from './camera';
import type { ExpressFactory } from './dev/express-train';
import type { NetworkSignFactory } from './dev/city-network-sign';
import { adImagePath, drawCompanyAd } from './advertising-art';
import {
  companies,
  commercialCompanies,
  taxis,
  environments,
  vacantPlots,
  closedPlots,
  cityBounds,
  config,
  type Company,
  type Plot,
  type Taxi,
  type Environment,
} from './data';
import {
  adIndex,
  FlightSchedule,
  rowZ,
  billboardPosition,
  billboardFootprint,
  taxiPose,
  avenueApproachSign,
  lotPosition,
  type Billboard,
  type Slide,
} from './city-config';
import {
  batchStatic,
  sceneStats,
  pixelRatio,
  DynamicResolution,
  type SceneStats,
} from './optimization';
import { SoftwareRenderer, invalidateTexture } from './software';
import {
  AnimationClock,
  showMapLabel,
  showMapPin,
  type MapLabelPosition,
} from './experience-policy';
import { emergencyVehicles, type EmergencyVehicle } from './emergency';
const palette = {
  grass: 0x93b88d,
  grassDark: 0x597d64,
  sidewalk: 0xd8d7c0,
  road: 0x555e62,
  curb: 0xf0ead6,
  cream: 0xf5e9d5,
};
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: THREE.ColorRepresentation, rough = 0.82, metal = 0) {
  const k = new THREE.Color(color).getHexString() + ':' + rough + ':' + metal;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    matCache.set(k, m);
  }
  return m;
}
function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  shadow = true,
) {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const boxGeo = new THREE.BoxGeometry(1, 1, 1),
  cylinderGeos = new Map<string, THREE.CylinderGeometry>();
function box(
  p: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: THREE.ColorRepresentation | THREE.Material,
  shadow = true,
) {
  let o = mesh(p, boxGeo, c instanceof THREE.Material ? c : mat(c), x, y, z, shadow);
  o.scale.set(w, h, d);
  return o;
}
function cyl(
  p: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: THREE.ColorRepresentation | THREE.Material,
  r2 = r,
  segments = 20,
) {
  let key = r + ':' + r2 + ':' + h + ':' + segments;
  let g = cylinderGeos.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(r, r2, h, segments);
    cylinderGeos.set(key, g);
  }
  return mesh(p, g, c instanceof THREE.Material ? c : mat(c), x, y, z);
}
const sphereGeos = new Map<number, THREE.IcosahedronGeometry>();
function sphere(
  p: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  c: THREE.ColorRepresentation | THREE.Material,
  sy = 1,
) {
  let geo = sphereGeos.get(r);
  if (!geo) {
    geo = new THREE.IcosahedronGeometry(r, 0);
    sphereGeos.set(r, geo);
  }
  const o = mesh(p, geo, c instanceof THREE.Material ? c : mat(c), x, y, z);
  o.scale.y = sy;
  return o;
}
function line(
  p: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: THREE.ColorRepresentation,
) {
  return box(p, x, y, z, w, h, d, c, false);
}
function group(p: THREE.Object3D, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
  return g;
}
const litMaterials: THREE.MeshStandardMaterial[] = [];
function lit(color: THREE.ColorRepresentation, emissive: THREE.ColorRepresentation = color) {
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.05,
    roughness: 0.4,
  });
  litMaterials.push(m);
  return m;
}
const glass = lit(0x396b81, 0xffdd99);
const warmGlass = lit(0x7a9598, 0xffcc82);
const whiteLight = lit(0xfff6c5);
const redLight = lit(0xf35049);
const signBoards: THREE.MeshStandardMaterial[] = [];
function sign(
  p: THREE.Object3D,
  text: string,
  sub: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  fg: string,
  rotation = 0,
  balancedLines = false,
) {
  const cn = document.createElement('canvas');
  cn.width = 1024;
  cn.height = Math.max(90, Math.round((1024 * h) / w));
  const ctx = cn.getContext('2d')!,
    H = cn.height;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, H);
  ctx.fillStyle = fg;
  // Fit the actual ink bounds (including accents), not just the advance width.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const drawLine = (label: string, weight: number, top: number, bottom: number) => {
    let size = (bottom - top) * H * 1.25;
    ctx.font = weight + ' ' + size + 'px Arial';
    const bounds = ctx.measureText(label);
    const inkWidth = Math.max(
      bounds.width,
      bounds.actualBoundingBoxLeft + bounds.actualBoundingBoxRight,
    );
    const inkHeight = bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent;
    size *= Math.min(
      1,
      (cn.width * 0.92) / Math.max(1, inkWidth),
      ((bottom - top) * H) / Math.max(1, inkHeight),
    );
    ctx.font = weight + ' ' + size + 'px Arial';
    const fitted = ctx.measureText(label);
    const baseline =
      ((top + bottom) * H + fitted.actualBoundingBoxAscent - fitted.actualBoundingBoxDescent) / 2;
    ctx.fillText(label, cn.width / 2, baseline);
  };
  drawLine(text, 800, sub ? 0.07 : 0.1, sub ? (balancedLines ? 0.49 : 0.59) : 0.9);
  if (sub) {
    ctx.globalAlpha = 0.95;
    drawLine(sub.toUpperCase(), balancedLines ? 800 : 600, balancedLines ? 0.54 : 0.64, 0.94);
  }
  const t = new THREE.CanvasTexture(cn);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({
    map: t,
    roughness: 0.85,
    emissive: 0xffffff,
    emissiveMap: t,
    emissiveIntensity: 0.03,
  });
  signBoards.push(m);
  const o = mesh(p, new THREE.PlaneGeometry(w, h), m, x, y, z, false);
  o.rotation.y = rotation;
  return o;
}
function tree(p: THREE.Object3D, x: number, z: number, s = 1) {
  const g = group(p, x, 0.15, z);
  cyl(g, 0, 0.9 * s, 0, 0.15 * s, 1.8 * s, 0x856a48, 0.25 * s, 8);
  sphere(g, 0, 2.45 * s, 0, 1.48 * s, 0x41785b, 1.15);
  sphere(g, -0.66 * s, 2.3 * s, 0.1 * s, 1.05 * s, 0x67945f);
  sphere(g, 0.63 * s, 2.8 * s, -0.15 * s, 1.0 * s, 0x78a46a);
  sphere(g, 0.15 * s, 3.23 * s, 0.25 * s, 0.9 * s, 0x87ac6b);
}
function shrub(p: THREE.Object3D, x: number, z: number, s = 0.65) {
  sphere(p, x, 0.42 * s, z, s, 0x587f56, 0.7);
}
const streetGlows: THREE.Mesh[] = [];
let glowTexture: THREE.CanvasTexture | undefined;
function lampGlow() {
  if (glowTexture) return glowTexture;
  const cn = document.createElement('canvas');
  cn.width = cn.height = 128;
  const ctx = cn.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,231,166,0.72)');
  gradient.addColorStop(0.24, 'rgba(255,222,142,0.47)');
  gradient.addColorStop(0.55, 'rgba(255,213,127,0.18)');
  gradient.addColorStop(1, 'rgba(255,208,122,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(cn);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}
const lampHead = lit(0xf8e6a3, 0xffe3a1);
function lamp(p: THREE.Object3D, x: number, z: number, dir = 0) {
  const g = group(p, x, 0.32, z, dir);
  cyl(g, 0, 1.85, 0, 0.09, 3.7, 0x405759, 0.14, 10);
  box(g, 0.48, 3.65, 0, 1.02, 0.09, 0.13, 0x405759);
  box(g, 0.98, 3.57, 0, 0.58, 0.12, 0.35, 0x405759);
  box(g, 0.98, 3.49, 0, 0.44, 0.11, 0.28, lampHead, false);
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: lampGlow(),
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  patch.position.set(1.35, 0.18, 0);
  patch.rotation.x = -Math.PI / 2;
  patch.visible = false;
  patch.renderOrder = 10;
  g.add(patch);
  streetGlows.push(patch);
}
function bench(p: THREE.Object3D, x: number, z: number, ry = 0) {
  const g = group(p, x, 0.18, z, ry);
  for (const dx of [-0.85, 0.85]) box(g, dx, 0.3, 0, 0.12, 0.6, 0.55, 0x445b55);
  box(g, 0, 0.65, 0, 2.2, 0.12, 0.64, 0xa77d4c);
  box(g, 0, 1.05, -0.26, 2.2, 0.12, 0.12, 0xa77d4c);
  box(g, 0, 0.9, -0.26, 2.2, 0.12, 0.12, 0xa77d4c);
}
function planter(p: THREE.Object3D, x: number, z: number, w = 2) {
  box(p, x, 0.23, z, w, 0.45, 1.3, 0xbec2ab);
  box(p, x, 0.47, z, w - 0.18, 0.05, 1.1, 0x5e6244);
  for (let i = 0; i < Math.max(1, Math.floor(w)); i++) shrub(p, x - w / 2 + 0.5 + i, z, 0.51);
}
function windows(
  p: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  warm = false,
) {
  box(p, x, y, z, w + 0.17, h + 0.17, 0.15, 0x344957);
  box(p, x, y, z + 0.09, w, h, 0.08, warm ? warmGlass : glass, false);
  box(p, x, y, z + 0.16, 0.07, h, 0.07, 0xc6d1d0, false);
  box(p, x, y + h * 0.24, z + 0.16, w, 0.06, 0.06, 0xc6d1d0, false);
}
function door(p: THREE.Object3D, x: number, z: number, w = 2.7, h = 3.0) {
  box(p, x, h / 2 + 0.1, z, w + 0.25, h + 0.2, 0.22, 0x253b42);
  box(p, x, h / 2 + 0.1, z + 0.16, w, h, 0.08, glass, false);
  box(p, x, h / 2 + 0.1, z + 0.24, 0.09, h, 0.1, 0xd0d9d1);
  for (let d of [-0.19, 0.19]) box(p, x + d, h * 0.45, z + 0.3, 0.08, 0.45, 0.08, 0xd5dad1);
  box(p, x, 0.14, z + 0.65, w + 1, 0.23, 1.8, 0xe5dfc9);
}
/** Mount the panel just beyond the actual rear facade, rather than its nominal depth. */
function backSign(
  g: THREE.Group,
  name: string,
  bg: string,
  fg: string,
  y: number,
  wallZ: number,
  w: number,
  subtitle = '',
  x = 0,
  h = 1.8,
  depth = 0.28,
  balancedLines = false,
) {
  box(g, x, y, wallZ - depth / 2, w + 0.24, h + 0.22, depth, bg);
  sign(g, name, subtitle, x, y, wallZ - depth - 0.025, w, h, bg, fg, Math.PI, balancedLines);
}
function shirt(g: THREE.Object3D, x: number, y: number, z: number) {
  const s = new THREE.Shape();
  s.moveTo(-0.65, 1.6);
  s.lineTo(-1.6, 1.23);
  s.lineTo(-2.1, 0.45);
  s.lineTo(-1.18, -0.06);
  s.lineTo(-0.92, 0.44);
  s.lineTo(-0.92, -1.36);
  s.lineTo(0.92, -1.36);
  s.lineTo(0.92, 0.44);
  s.lineTo(1.18, -0.06);
  s.lineTo(2.1, 0.45);
  s.lineTo(1.6, 1.23);
  s.lineTo(0.65, 1.6);
  s.quadraticCurveTo(0, 0.95, -0.65, 1.6);
  const o = mesh(
    g,
    new THREE.ExtrudeGeometry(s, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.1,
      bevelSegments: 2,
      steps: 1,
    }),
    mat(0xf2ebd6),
    x,
    y,
    z,
  );
  o.rotation.y = -0.13;
  box(g, x, y - 0.1, z + 0.43, 0.65, 0.39, 0.05, 0xc55387);
  box(g, x, y - 0.55, z + 0.43, 0.95, 0.09, 0.05, 0x4a376a);
}
function cupcake(g: THREE.Object3D, x: number, y: number, z: number) {
  cyl(g, x, y + 0.55, z, 1.15, 1.1, 0xc46380, 0.74, 24);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    box(
      g,
      x + Math.sin(a) * 0.91,
      y + 0.57,
      z + Math.cos(a) * 0.91,
      0.1,
      0.88,
      0.1,
      0xedb5b6,
    ).rotation.y = a;
  }
  for (let i = 0; i < 5; i++) {
    const r = 1.3 - i * 0.19;
    const o = mesh(
      g,
      new THREE.TorusGeometry(r, 0.3, 12, 36),
      mat(i % 2 ? 0xf3c6ca : 0xffe7d7),
      x,
      y + 1.15 + i * 0.33,
      z,
    );
    o.rotation.x = Math.PI / 2;
  }
  sphere(g, x, y + 2.85, z, 0.43, 0xcc4860);
}
function paintCan(g: THREE.Object3D, x: number, y: number, z: number, col: number, s = 1) {
  cyl(g, x, y + 0.8 * s, z, 0.77 * s, 1.6 * s, 0xddd9c5, 0.7 * s);
  cyl(g, x, y + 0.51 * s, z, 0.783 * s, 0.68 * s, col, 0.75 * s);
  cyl(g, x, y + 1.62 * s, z, 0.85 * s, 0.15 * s, 0x626e70);
  cyl(g, x, y + 1.71 * s, z, 0.68 * s, 0.03 * s, col);
  const handle = mesh(
    g,
    new THREE.TorusGeometry(0.83 * s, 0.045 * s, 8, 20, Math.PI),
    mat(0x52626a),
    x,
    y + 1.1 * s,
    z,
  );
  handle.rotation.z = 0;
}
function roofAC(g: THREE.Object3D, x: number, y: number, z: number) {
  box(g, x, y + 0.33, z, 1.6, 0.65, 1.6, 0xb8c5bd);
  box(g, x, y + 0.67, z, 1.1, 0.04, 1.1, 0x6f8586);
  for (let i = 0; i < 5; i++) line(g, x - 0.38 + i * 0.19, y + 0.7, z, 0.05, 0.04, 1.0, 0xabb7b4);
}
function buildCompany(parent: THREE.Group, c: Company) {
  const [x, z] = c.position;
  const g = group(parent, x, 0.24, z, c.rotation);
  box(g, 0, 0.03, 0, 33, 0.48, 23, 0xd4d6bc);
  box(g, 0, 0.29, 0, 31, 0.14, 21, 0xc2ccae);
  // plot paths, curb and rear hedges
  box(g, 0, 0.39, 7.8, 27, 0.12, 6.1, 0xdcdcca);
  box(g, 0, 0.38, -8.7, 27, 0.09, 3.1, 0xb2c4a2);
  for (let xx of [-13.5, 13.5]) {
    box(g, xx, 0.39, 0, 4, 0.13, 17.1, 0xc9d5b6);
    tree(g, xx, -6.8, 0.93);
    planter(g, xx, 6.5, 2.2);
  }
  const brand = new THREE.Color(c.color);
  if (c.model === 'office') {
    box(g, 0, 5.3, -1, 22, 10.6, 12.8, 0xd9e4df);
    // Offset the tower's rear face: it must not be coplanar with the grey wall.
    box(g, -7.8, 6.3, -0.76, 6.6, 12.6, 13.52, 0x294e66);
    box(g, 2, 5.25, -0.2, 13.5, 10.5, 13.8, brand);
    for (let floor = 0; floor < 3; floor++) {
      const yy = 2.2 + floor * 2.87;
      for (let i = 0; i < 5; i++) windows(g, -3.35 + i * 2.7, yy, 6.81, 2.37, 2.1);
      for (let i = 0; i < 2; i++) windows(g, -9.4 + i * 3.1, yy, 6.08, 2.65, 2.1);
    }
    for (let floor = 0; floor < 3; floor++)
      for (let i = 0; i < 4; i++) {
        const side = group(g, 9.1, 0, -4.9 + i * 3.1, Math.PI / 2);
        windows(side, 0, 2.2 + floor * 2.85, 0, 2.62, 2.12);
      }
    box(g, 0, 10.65, -0.3, 22.6, 0.55, 14.4, 0xeff0de);
    box(g, -7.8, 12.75, -0.7, 7.1, 0.55, 13.9, 0x284f66);
    box(g, 1.7, 11.9, 0, 1.1, 2.2, 1.3, 0x5c8898);
    roofAC(g, 4.7, 11.0, -2.5);
    roofAC(g, 7, 11, -2.5);
    box(g, 0, 9.7, 7.15, 14.8, 2.3, 1.0, 0x203b54);
    sign(g, c.name.toUpperCase(), c.subtitle, 0, 9.7, 7.675, 14.6, 2.1, '#203b54', '#ffffff');
    backSign(g, c.name.toUpperCase(), '#203b54', '#fff', 8.8, -7.4, 12.1, '', 2);
    door(g, 1, 7.01, 3.4, 3.1);
    box(g, 1, 3.78, 8.1, 7.6, 0.3, 3.1, 0xdde5dc);
    for (let dx of [-2.5, 4.5]) cyl(g, dx, 1.95, 8.9, 0.12, 3.9, 0x879d99);
    for (let xx of [-5.1, -0.0, 5.1, 10.1]) box(g, xx, 5.8, 7.17, 0.17, 6.9, 0.4, 0xb8cccf);
    for (const yy of [3.7, 6.55, 9.4]) box(g, 1.2, yy, 7.08, 14.5, 0.14, 0.34, 0xb2c8c6);
    box(g, -7.8, 13.16, -0.7, 7.4, 0.18, 14.1, 0x83a5a9);
    for (let xx of [-8.6, 8.6]) planter(g, xx, 8.3, 3.3);
  } else if (c.model === 'paints') {
    box(g, 0, 3.45, -0.9, 23, 6.9, 13.1, 0xd4cbb4);
    box(g, 0, 7.09, -0.9, 24, 0.4, 13.9, 0x564c3c);
    box(g, -9.7, 4.2, -0.5, 4.5, 8.4, 13.7, brand);
    const colors = [0xd6a64e, 0xb97154, 0x8ca899, 0x557e7c, 0xe0d9c0, 0x958272];
    for (let i = 0; i < 6; i++) {
      box(g, -6.7 + i * 3.36, 4.5, 5.83, 3.29, 3.6, 0.25, colors[i]);
    }
    box(g, 0, 6.37, 6.92, 23.6, 2.48, 0.56, 0x40392e);
    sign(g, c.name.toUpperCase(), '', 0, 6.37, 7.28, 22.8, 2.24, '#40392e', '#f4d373');
    for (const xx of [-11.15, 11.15]) {
      box(g, xx, 4.1, 6.4, 0.42, 4, 0.65, 0x685548);
      box(g, xx, 4.13, 6.78, 0.18, 3.8, 0.08, whiteLight, false);
    }
    for (const xx of [-10, 10]) {
      const s = group(g, xx, 0, -1, xx < 0 ? -Math.PI / 2 : Math.PI / 2);
      for (let i = 0; i < 3; i++) windows(s, -4 + i * 4, 2.65, 1.62, 3.1, 2.7, true);
    }
    box(g, 0, 7.37, -0.9, 24.3, 0.19, 14.1, 0xb9a583);

    for (let i = 0; i < 4; i++) windows(g, -7.8 + i * 5.1, 2.0, 6.04, 4.6, 3.0, true);
    door(g, 2.4, 6.11, 3, 3.2);
    box(g, 0, 3.7, 7.15, 23.2, 0.24, 2.5, 0x8c7552);
    // The roof slab ends at y=7.465; keep the cans clear of the raised side wing.
    for (let i = 0; i < 4; i++) {
      const can = group(g, -5.65 + i * 2.25, 7.465, -1.3);
      paintCan(can, 0, 0, 0, colors[i], 1.0);
    }
    roofAC(g, 8.5, 7.465, -3);
    backSign(g, c.name.toUpperCase(), '#40392e', '#f4d373', 5.6, -7.45, 20);
    for (let i = 0; i < 4; i++) {
      box(g, -7.8 + i * 5.1, 0.9, 8.5, 1.3, 1.5, 1, colors[i]);
      box(g, -7.8 + i * 5.1, 1.7, 8.5, 1.45, 0.12, 1.15, 0xf1edd9);
    }
  } else if (c.model === 'apparel') {
    box(g, 0, 3.7, -0.85, 23, 7.4, 13.2, 0x36444f);
    box(g, 0, 7.5, -0.85, 23.8, 0.38, 13.9, 0x232e38);
    box(g, -8.2, 4.25, -0.5, 6.5, 8.5, 13.7, brand.clone().multiplyScalar(0.7));
    const shades = [0xb84f86, 0xe4a35b, 0x57b6ab, 0x8469a3];
    for (let i = 0; i < 4; i++) box(g, -10.8 + i * 1.4, 4.45, 6.52, 1.07, 7.5, 0.22, shades[i]);
    box(g, 3.2, 6.22, 6.01, 15.1, 2.35, 0.3, 0x1d2930);
    sign(g, c.name.toUpperCase(), c.subtitle, 3.2, 6.22, 6.18, 14.9, 2.1, '#1d2930', '#f5e9df');
    for (let i = 0; i < 3; i++) windows(g, -0.7 + i * 4.2, 2.15, 5.9, 3.75, 3.6, true);
    door(g, 8.55, 5.97, 3.1, 3.2);
    box(g, 3, 4.15, 7.3, 17.4, 0.22, 3.3, 0x1d2930);
    for (let i = 0; i < 3; i++) box(g, -4.4 + i * 6.0, 4.02, 8.24, 4.5, 0.07, 0.12, shades[i]);
    for (let i = 0; i < 5; i++) box(g, 11.6, 4.6, -5.7 + i * 2.5, 0.22, 4.35, 0.27, shades[i % 4]);
    for (let i = 0; i < 3; i++) {
      const side = group(g, 11.63, 0, -4.25 + i * 4.2, Math.PI / 2);
      windows(side, 0, 2.3, 0, 3.6, 2.7, true);
    }
    box(g, -7.8, 8.76, -0.5, 6.9, 0.28, 14, 0x85699a);
    shirt(g, -7.8, 10.0, 1.1);
    roofAC(g, 8, 7.75, -2.7);
    backSign(g, c.name.toUpperCase(), '#212e39', '#f5e9df', 6.2, -7.45, 18);
    for (let i = 0; i < 3; i++) {
      box(g, -9 + i * 2, 0.65, 8.2, 1.6, 1, 1.15, shades[i]);
      box(g, -9 + i * 2, 1.25, 8.2, 1.6, 0.19, 1.15, 0xebe7d5);
    }
  } else if (c.model === 'confectionery') {
    box(g, 0, 3.3, -0.9, 22.5, 6.6, 13.2, 0xf0d8c7);
    box(g, 0, 6.72, -0.9, 23.1, 0.47, 13.8, brand.clone().multiplyScalar(0.85));
    box(g, 0, 4.5, 5.8, 22.5, 2.5, 0.32, 0xd79aac);
    for (let i = 0; i < 5; i++) box(g, -10.9 + i * 5.45, 2.5, 6.0, 0.35, 4.3, 0.48, 0xffead5);
    sign(g, c.name.toUpperCase(), c.subtitle, 0, 5.55, 6.02, 19, 2.25, '#d69aaa', '#583d45');
    for (let i = 0; i < 4; i++) windows(g, -8.25 + i * 5.5, 2.3, 5.9, 4.6, 3.65, true);
    door(g, 0, 6.11, 3.0, 3.0);
    for (let i = 0; i < 16; i++) {
      const canopy = box(
        g,
        -10.8 + i * 1.44,
        3.62,
        7.1,
        1.42,
        0.17,
        2.9,
        i % 2 ? 0xf8e5d4 : 0xc98496,
      );
      canopy.rotation.x = 0.18;
      box(g, -10.8 + i * 1.44, 3.38, 8.58, 1.42, 0.45, 0.12, i % 2 ? 0xf8e5d4 : 0xc98496);
    }
    for (const xx of [-10.8, 10.8]) {
      box(g, xx, 5.65, -0.8, 0.4, 1.1, 12.8, 0xd9a4ac);
      const side = group(g, xx, 0, 0, xx > 0 ? Math.PI / 2 : -Math.PI / 2);
      for (let i = 0; i < 3; i++) windows(side, -4 + i * 4, 2.45, 0.52, 3.15, 3.15, true);
    }
    box(g, 0, 7.06, -0.9, 23.3, 0.19, 14.1, 0xf3d9ca);
    for (let i = 0; i < 9; i++) box(g, -10.2 + i * 2.55, 4.62, 6.05, 0.15, 0.5, 0.15, 0xffe5d4);
    cupcake(g, 0, 7.13, 0.15);
    roofAC(g, 7, 7.02, -3.2);
    backSign(g, c.name.toUpperCase(), '#d69aaa', '#583d45', 5.5, -7.5, 18);
    for (let xx of [-8.8, 8.8]) {
      cyl(g, xx, 0.41, 9, 0.68, 0.7, 0xb88e82, 0.54);
      sphere(g, xx, 1.2, 9, 0.72, 0x71936c);
    }
  } else if (c.model === 'cityhall') {
    // Civic architecture: symmetrical wings, portico, steps, civic plaza and flag.
    const wall = 0xece5d1,
      roof = 0x647d72,
      trim = 0x35665e;
    box(g, 0, 4.15, -1.1, 25.1, 8.3, 13.0, wall);
    box(g, 0, 8.5, -1.1, 25.8, 0.48, 13.7, roof);
    box(g, 0, 5.8, -0.8, 10.4, 11.6, 13.7, 0xf2ecdc);
    box(g, 0, 11.75, -0.8, 11.1, 0.5, 14.3, trim);
    for (const dx of [-10, -6.8, 6.8, 10])
      for (const yy of [2.6, 5.9]) windows(g, dx, yy, 5.49, 2.15, 2.15, true);
    for (const dx of [-12.6, 12.6])
      for (const zz of [-4.5, -0.8, 2.9]) {
        const side = group(g, dx, 0, zz, dx < 0 ? -Math.PI / 2 : Math.PI / 2);
        windows(side, 0, 4.4, 0.1, 2.55, 3.1, true);
      }
    // Tall columns give the main entrance a recognizable public-building silhouette.
    for (const dx of [-4.4, -2.85, 2.85, 4.4]) {
      cyl(g, dx, 3.05, 7.2, 0.22, 5.8, 0xe8e1cb, 0.34, 12);
      box(g, dx, 0.32, 7.2, 0.72, 0.37, 0.72, roof);
      box(g, dx, 5.99, 7.2, 0.75, 0.24, 0.75, wall);
    }
    box(g, 0, 6.3, 7.2, 10.8, 0.58, 3.25, trim);
    box(g, 0, 6.68, 7.2, 11.2, 0.16, 3.51, 0xe7dfc8);
    door(g, 0, 6.1, 3.3, 3.7);
    for (let i = 0; i < 3; i++)
      box(g, 0, 0.27 + i * 0.12, 9.45 - i * 0.52, 8.6 - i * 0.32, 0.19, 1.2, 0xdcd6bd);
    box(g, 0, 9.2, 6.27, 10.0, 2.3, 0.36, trim);
    sign(g, 'PREFEITURA', 'MARCELÂNDIA', 0, 9.2, 6.49, 9.75, 2.17, '#35665e', '#f8f3e6', 0, true);
    // Above the lower roof cornice, entirely on the central rear facade.
    backSign(
      g,
      'PREFEITURA',
      '#35665e',
      '#f8f3e6',
      10.05,
      -7.65,
      9.7,
      'MARCELÂNDIA',
      0,
      2.0,
      0.28,
      true,
    );
    // Flag of Brazil in stylized geometry; not a reproduction of the municipal crest.
    const flag = group(g, -10.2, 0.48, 9.1);
    cyl(flag, 0, 2.85, 0, 0.06, 5.7, 0x9ca8a2, 0.075, 8);
    sphere(flag, 0, 5.76, 0, 0.12, 0xc9ad56);
    box(flag, 1.09, 5.21, 0, 2.1, 1.17, 0.045, 0x448950, false);
    box(flag, 1.09, 5.21, 0.03, 0.76, 0.76, 0.045, 0xe2bf56, false).rotation.z = Math.PI / 4;
    cyl(flag, 1.09, 5.21, 0.069, 0.27, 0.03, 0x366ba0, 0.27, 16).rotation.x = Math.PI / 2;
    for (const xx of [-8.1, 8.1]) {
      planter(g, xx, 8.6, 2.4);
      bench(g, xx, 10.1, 0);
    }
  } else if (c.model === 'waterworks') {
    // Customer service office with a blue elevated water tank, intake pipes and service yard.
    const wall = 0xdbe8e6,
      blue = 0x3b91b5,
      deep = 0x30617d,
      metal = 0xb5c7c7;
    box(g, -3.8, 3.45, -0.4, 16.7, 6.9, 13.2, wall);
    box(g, -3.8, 7.07, -0.4, 17.3, 0.48, 13.8, deep);
    box(g, -9.4, 4.25, 0.1, 5.45, 8.5, 13.6, blue);
    box(g, -9.4, 8.66, 0.1, 5.8, 0.32, 14, deep);
    // A thick fascia bridges the two facade depths; the lettering sits beyond both.
    box(g, -3.8, 5.56, 6.69, 16.9, 2.22, 1.0, deep);
    sign(g, 'ÁGUAS DE', 'MARCELÂNDIA', -3.8, 5.56, 7.22, 16.6, 2.06, '#30617d', '#f5fafa', 0, true);
    for (const xx of [-9.6, -5.5, 0.5]) windows(g, xx, 2.25, 6.25, 3.05, 3.2);
    door(g, -2.12, 6.4, 2.75, 3.12);
    box(g, -3.8, 3.9, 7.52, 17.2, 0.24, 2.35, blue);
    for (let i = 0; i < 3; i++) {
      const side = group(g, -12.18, 0, -4.5 + i * 4, -Math.PI / 2);
      windows(side, 0, 2.55, 0.12, 2.8, 2.8);
    }
    backSign(
      g,
      'ÁGUAS DE',
      '#30617d',
      '#f5fafa',
      5.25,
      -6.68,
      16,
      'MARCELÂNDIA',
      -3.8,
      2.05,
      0.58,
      true,
    );
    // Compact water tower mounted on four braced legs; all inside the D02 site.
    const tower = group(g, 8.65, 0.4, -2.75);
    for (const xx of [-2.05, 2.05])
      for (const zz of [-2.05, 2.05]) {
        cyl(tower, xx, 4.0, zz, 0.18, 8, metal, 0.27, 10);
        box(tower, xx, 0.15, zz, 0.66, 0.3, 0.66, deep);
      }
    for (const zz of [-2.05, 2.05]) {
      rod(tower, new THREE.Vector3(-2.05, 0.65, zz), new THREE.Vector3(2.05, 7.5, zz), 0.1, deep);
      rod(tower, new THREE.Vector3(2.05, 0.65, zz), new THREE.Vector3(-2.05, 7.5, zz), 0.1, deep);
    }
    for (const xx of [-2.05, 2.05]) {
      rod(tower, new THREE.Vector3(xx, 0.65, -2.05), new THREE.Vector3(xx, 7.5, 2.05), 0.1, deep);
      rod(tower, new THREE.Vector3(xx, 0.65, 2.05), new THREE.Vector3(xx, 7.5, -2.05), 0.1, deep);
    }
    cyl(tower, 0, 8.27, 0, 3.04, 1.15, deep, 1.95, 24);
    cyl(tower, 0, 10.85, 0, 3.06, 4.05, blue, 3.06, 28);
    cyl(tower, 0, 12.98, 0, 2.6, 0.48, 0x80bdd1, 3.08, 28);
    for (const yy of [9.25, 12.42]) cyl(tower, 0, yy, 0, 3.11, 0.14, 0xe2eaeb, 3.11, 28);
    cyl(tower, 0, 4.4, 0, 0.17, 8.5, deep, 0.17, 10);
    box(tower, 0, 0.8, 3.7, 1.45, 1.55, 1.8, blue);
    cyl(tower, 0, 1.64, 3.7, 0.37, 0.16, metal, 0.37, 12);
    // Water drop symbol built from a simple custom shape.
    const drop = new THREE.Shape();
    drop.moveTo(0, 1.03);
    drop.bezierCurveTo(-0.4, 0.48, -0.75, -0.03, -0.75, -0.4);
    drop.bezierCurveTo(-0.75, -1.35, 0.75, -1.35, 0.75, -0.4);
    drop.bezierCurveTo(0.75, -0.03, 0.4, 0.48, 0, 1.03);
    mesh(tower, new THREE.ShapeGeometry(drop, 12), mat(0xe8f4f5), 0, 10.85, 3.075, false);
    roofAC(g, -3.2, 7.33, -3.4);
    for (const xx of [6.1, 9.5]) {
      cyl(g, xx, 1.0, 7.45, 0.55, 1.7, blue, 0.55, 16);
      cyl(g, xx, 1.91, 7.45, 0.63, 0.11, metal, 0.63, 16);
      box(g, xx, 0.18, 7.45, 1.6, 0.35, 1.6, deep);
    }
  } else if (c.model === 'hospital') {
    // Stylized civic hospital; a recognizable exterior rather than a replica of the real facade.
    const wall = 0xe8ece3,
      accent = 0x35887f,
      deep = 0x215850,
      roof = 0xb6c5bf;
    // Shallow wings and taller entrance hall; rear faces are deliberately staggered.
    box(g, 0, 3.25, -0.7, 24, 6.5, 12.4, wall);
    box(g, 0, 6.58, -0.7, 24.7, 0.34, 13, roof);
    box(g, 0, 5.03, -0.15, 14.4, 10.06, 13.7, 0xf0f1e9);
    box(g, 0, 10.17, -0.15, 15, 0.28, 14.3, deep);
    for (const side of [-1, 1]) {
      box(g, side * 9.65, 5.9, 5.58, 4.9, 0.45, 0.24, accent);
      for (const y of [2.1, 4.55]) windows(g, side * 9.6, y, 5.61, 3.65, 1.75);
      for (let zi = 0; zi < 3; zi++) {
        const wing = group(g, side * 12.05, 0, -4.4 + zi * 4, (side * Math.PI) / 2);
        for (const y of [2.1, 4.55]) windows(wing, 0, y, 0.1, 2.85, 1.75);
      }
      // A pair of facade pilasters and side lights frame the central entry without piercing the sign.
      box(g, side * 6.45, 3.3, 6.79, 0.46, 6, 0.24, accent);
      box(g, side * 5.7, 4.8, 6.82, 0.22, 1.3, 0.13, whiteLight, false);
      roofAC(g, side * 9.35, 6.75, -3.2);
    }
    box(g, 0, 8.45, 6.93, 13.75, 2.76, 0.48, deep);
    sign(
      g,
      'HOSPITAL',
      'MUNICIPAL MARIA ZÉLIA',
      0,
      8.45,
      7.2,
      13.45,
      2.52,
      '#215850',
      '#ffffff',
      0,
      true,
    );
    backSign(
      g,
      'HOSPITAL',
      '#215850',
      '#ffffff',
      8.45,
      -7.0,
      13.45,
      'MUNICIPAL MARIA ZÉLIA',
      0,
      2.52,
      0.32,
      true,
    );
    // A generic teal medical symbol is used instead of the protected Red Cross emblem.
    box(g, 0, 5.73, 6.83, 2.22, 0.64, 0.18, accent);
    box(g, 0, 5.73, 6.835, 0.64, 2.22, 0.19, accent);
    door(g, 0, 6.84, 4.3, 3.4);
    for (const side of [-1, 1]) windows(g, side * 4.3, 2.14, 6.82, 2.25, 2.35);
    box(g, 0, 4.05, 8.2, 10.9, 0.36, 3.35, deep);
    box(g, 0, 4.28, 8.2, 11.2, 0.12, 3.55, accent);
    for (const x of [-4.9, 4.9]) {
      box(g, x, 2.12, 9.23, 0.26, 3.8, 0.26, 0xb4c4bd);
      box(g, x, 0.57, 9.23, 0.5, 0.2, 0.5, roof);
      box(g, x, 3.83, 9.23, 0.45, 0.12, 0.5, whiteLight, false);
    }
    box(g, 0, 0.51, 8.6, 8.65, 0.24, 3.5, 0xe5e4d9);
    roofAC(g, 4.4, 10.31, -3.3);
    roofAC(g, 1.9, 10.31, -3.3);
    // Stationary, unbranded ambulance in the service forecourt.
    const van = group(g, 10.15, 0.45, 8.55, Math.PI / 2);
    box(van, 0, 0.65, 0, 1.75, 0.98, 3.9, 0xf6f6ef);
    box(van, 0, 1.37, -0.58, 1.75, 1.14, 2.5, 0xf6f6ef);
    box(van, 0, 1.31, 1.04, 1.67, 0.68, 0.68, glass);
    box(van, 0, 1.78, 1.24, 0.88, 0.16, 0.3, 0x4495c9);
    for (const side of [-1, 1]) {
      box(van, side * 0.89, 1.02, -0.43, 0.04, 0.21, 2.75, accent);
      box(van, side * 0.9, 1.52, -0.65, 0.05, 0.19, 0.65, accent);
      box(van, side * 0.905, 1.52, -0.65, 0.05, 0.65, 0.19, accent);
      for (const z of [-1.2, 1.2]) {
        cyl(van, side * 0.92, 0.37, z, 0.37, 0.24, 0x344248, 0.37, 12).rotation.z = Math.PI / 2;
      }
    }
    box(van, 0, 0.61, 1.98, 1.6, 0.16, 0.1, 0xb5c0bd);
    for (const x of [-0.57, 0.57]) {
      box(van, x, 0.84, 1.98, 0.37, 0.19, 0.07, whiteLight, false);
      box(van, x, 0.84, -1.98, 0.24, 0.2, 0.07, redLight, false);
    }
  } else {
    const accent = c.color,
      light = new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.77),
      dark = new THREE.Color(accent).multiplyScalar(0.48);
    box(g, 0, 3.7, -0.9, 22.8, 7.4, 13.4, light);
    box(g, 0, 7.55, -0.9, 23.5, 0.36, 14, accent);
    box(g, 0, 6.1, 6.3, 23, 2.25, 0.6, dark);
    sign(g, c.name.toUpperCase(), c.subtitle, 0, 6.1, 6.64, 22.3, 2.07, '#273f36', '#fff');
    for (const x of [-8, -3, 3, 8]) windows(g, x, 2.2, 5.94, 3.9, 3.1, true);
    door(g, 0, 6.18, 3.2, 3.1);
    box(g, 0, 4.06, 7.5, 23, 0.25, 3, accent);
    for (const x of [-11.5, 11.5])
      for (let i = 0; i < 3; i++) {
        const side = group(g, x, 0, -4 + i * 4, x < 0 ? -Math.PI / 2 : Math.PI / 2);
        windows(side, 0, 2.9, 0.1, 3.25, 3.6);
      }
    roofAC(g, 6.8, 7.8, -3);
    backSign(g, c.name.toUpperCase(), '#273f36', '#fff', 5.5, -7.6, 19);
  }
  // decorative landscape and small accessible parking pads
  for (let xx of [-15, 15]) {
    line(g, xx, 0.47, 2.5, 2.3, 0.04, 0.12, 0xede6cc);
    line(g, xx, 0.47, 5.1, 2.3, 0.04, 0.12, 0xede6cc);
  }
  g.userData.company = c.id;
  g.traverse((o) => {
    o.userData.company = c.id;
  });
  return g;
}
function car(p: THREE.Object3D, color: number) {
  const g = group(p);
  g.userData.dynamic = true;
  box(g, 0, 0.62, 0, 2.1, 1.0, 4.1, color);
  box(g, 0, 1.43, -0.2, 1.7, 0.75, 2.25, 0x557481);
  box(g, 0, 1.8, -0.2, 1.62, 0.11, 1.92, color);
  for (let x of [-1.08, 1.08])
    for (let z of [-1.2, 1.2]) {
      let w = cyl(g, x, 0.37, z, 0.45, 0.28, 0x263235);
      w.rotation.z = Math.PI / 2;
      let hub = cyl(g, x * 1.08, 0.37, z, 0.22, 0.05, 0xa3b1ac);
      hub.rotation.z = Math.PI / 2;
    }
  for (let x of [-0.65, 0.65]) {
    box(g, x, 0.75, 2.09, 0.46, 0.21, 0.06, whiteLight);
    box(g, x, 0.74, -2.09, 0.46, 0.18, 0.05, redLight);
  }
  return g;
}

function taxiCar(p: THREE.Object3D, t: Taxi) {
  const g = car(p, new THREE.Color(t.color).getHex());
  g.scale.setScalar(1.16);
  // Contrasting checkered sides, roof sign and dark bumpers distinguish paid taxi from scenery.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++)
        if ((i + j) % 2 === 0)
          box(
            g,
            side * 1.065,
            0.73 + j * 0.14,
            -0.82 + i * 0.27,
            0.04,
            0.14,
            0.27,
            0x243536,
            false,
          );
  box(g, 0, 0.57, 2.07, 1.86, 0.19, 0.15, 0x33434a);
  box(g, 0, 0.57, -2.07, 1.86, 0.19, 0.15, 0x33434a);
  box(g, 0, 1.99, -0.2, 1.45, 0.35, 0.75, 0xf9e6a9);
  sign(g, 'TÁXI', '', 0, 2.01, 0.19, 1.39, 0.3, '#263c3b', '#ffdf76');
  sign(g, 'TÁXI', '', 0, 2.01, -0.59, 1.39, 0.3, '#263c3b', '#ffdf76', Math.PI);
  g.traverse((o) => {
    o.userData.company = t.id;
  });
  return g;
}

/** Original stylized Brazilian emergency fleet; no real-time locations or dispatch simulation. */
function emergencyCar(p: THREE.Object3D, vehicle: EmergencyVehicle) {
  const g = group(p);
  g.userData.dynamic = true;
  const fire = vehicle.kind === 'fire',
    ambulance = vehicle.kind === 'ambulance',
    police = vehicle.kind === 'police',
    width = fire ? 3.15 : ambulance ? 2.85 : 2.55,
    length = fire ? 7.1 : ambulance ? 6 : 5.2,
    body = fire ? 0xc32838 : ambulance ? 0xf8f7ed : 0xc9d1d4,
    stripe = fire ? 0xf0d262 : ambulance ? 0xdf6c28 : 0x2b4774,
    tire = fire ? 0.57 : 0.49,
    front = length / 2,
    cabinZ = fire ? 2.25 : ambulance ? 1.5 : 0.45,
    cabinTop = fire ? 3.0 : ambulance ? 3.05 : 2.28,
    cabinDepth = fire ? 2.15 : ambulance ? 2.4 : 2.75,
    windowY = cabinTop - 0.47,
    dark = 0x27383e,
    windows = 0x45677b;
  box(g, 0, 0.8, 0, width, 0.75, length, body);
  box(g, 0, 0.48, 0, width - 0.24, 0.23, length + 0.15, dark);
  box(g, 0, (cabinTop + 1.1) / 2, cabinZ, width - 0.12, cabinTop - 1.1, cabinDepth, body);
  box(g, 0, cabinTop, cabinZ, width - 0.1, 0.13, cabinDepth - 0.02, body);
  const cabinFront = cabinZ + cabinDepth / 2,
    cabinBack = cabinZ - cabinDepth / 2;
  box(g, 0, windowY, cabinFront + 0.013, width - 0.33, 0.65, 0.035, windows, false);
  box(g, 0, windowY, cabinFront + 0.036, 0.07, 0.65, 0.03, body, false);
  for (const side of [-1, 1]) {
    const sideX = side * (width / 2 - 0.04);
    box(g, sideX, windowY, cabinZ + 0.04, 0.035, 0.64, cabinDepth - 0.48, windows, false);
    box(g, sideX + side * 0.024, windowY, cabinZ, 0.035, 0.64, 0.07, body, false);
    box(
      g,
      side * (width / 2 + 0.13),
      windowY - 0.15,
      cabinFront - 0.24,
      0.23,
      0.23,
      0.22,
      dark,
      false,
    );
    box(g, side * (width / 2 + 0.015), 1.03, 0, 0.045, 0.25, length - 0.14, stripe, false);
    for (const z of [-length * 0.32, length * 0.32]) {
      const wheel = cyl(g, side * (width / 2 - 0.06), tire, z, tire, 0.36, dark, tire, 12);
      wheel.rotation.z = Math.PI / 2;
      const hub = cyl(
        g,
        side * (width / 2 + 0.135),
        tire,
        z,
        tire * 0.51,
        0.055,
        0xc1c9c7,
        tire * 0.51,
        10,
      );
      hub.rotation.z = Math.PI / 2;
    }
    box(g, side * (width * 0.33), 1.0, front + 0.018, 0.48, 0.26, 0.07, whiteLight, false);
    box(g, side * (width * 0.38), 1.02, -front - 0.018, 0.38, 0.3, 0.07, redLight, false);
  }
  box(g, 0, 0.9, front + 0.025, width * 0.54, 0.38, 0.09, dark);
  if (ambulance) {
    const rearDepth = length - cabinDepth - 0.55,
      rearZ = -front + rearDepth / 2 + 0.06;
    box(g, 0, 2.06, rearZ, width, 2.25, rearDepth, body);
    box(g, 0, 3.23, rearZ, width - 0.08, 0.13, rearDepth - 0.05, body);
    for (const side of [-1, 1]) {
      box(g, side * (width / 2 + 0.016), 1.57, rearZ, 0.04, 0.31, rearDepth, stripe, false);
      sign(
        g,
        'SAMU 192',
        '',
        side * (width / 2 + 0.044),
        2.46,
        rearZ,
        rearDepth - 0.25,
        0.59,
        '#f8f7ed',
        '#bd4422',
        (side * Math.PI) / 2,
      );
      box(g, side * width * 0.25, 2.52, -front - 0.012, width * 0.34, 0.5, 0.035, windows, false);
    }
    box(g, 0, 2.03, -front - 0.023, 0.055, 1.65, 0.04, dark, false);
    for (const side of [-1, 1])
      box(g, side * 0.13, 1.87, -front - 0.052, 0.1, 0.25, 0.04, dark, false);
    // Emergency medical symbol as an original geometric cross, in blue.
    box(g, 0, 3.312, rearZ, 0.33, 0.025, 1.1, 0x326c9c, false);
    box(g, 0, 3.313, rearZ, 1.05, 0.025, 0.34, 0x326c9c, false);
  } else if (police) {
    // Double-cab pickup, grey paint and navy identification, inspired by Brazilian PM fleets.
    box(g, 0, 1.25, front - 0.55, width - 0.08, 0.32, 1.05, body);
    box(g, 0, 1.08, -front + 0.75, width - 0.28, 0.16, 1.4, dark);
    for (const side of [-1, 1]) {
      box(g, side * (width / 2 - 0.12), 1.43, -front + 0.75, 0.16, 0.68, 1.42, body);
      sign(
        g,
        'POLÍCIA',
        '190',
        side * (width / 2 + 0.018),
        1.37,
        cabinZ,
        1.86,
        0.46,
        '#2b4774',
        '#ffffff',
        (side * Math.PI) / 2,
      );
    }
    box(g, 0, 1.35, -front + 0.09, width - 0.08, 0.52, 0.16, body);
    for (const side of [-1, 1]) box(g, side * 0.78, 1.61, cabinBack - 0.16, 0.11, 0.61, 0.11, dark);
    box(g, 0, 1.91, cabinBack - 0.16, 1.66, 0.11, 0.11, dark);
  } else {
    const rearDepth = length - cabinDepth - 0.34,
      rearZ = -front + rearDepth / 2 + 0.02;
    box(g, 0, 2.03, rearZ, width, 2.13, rearDepth, body);
    box(g, 0, 3.15, rearZ, width - 0.15, 0.18, rearDepth, 0xb8c4c6);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = -front + 0.75 + i * 1.27;
        box(g, side * (width / 2 + 0.02), 2.09, z, 0.045, 1.22, 1.13, 0x9faeb1, false);
        for (let y = 1.64; y < 2.63; y += 0.19)
          box(g, side * (width / 2 + 0.049), y, z, 0.028, 0.025, 1.08, 0x64777e, false);
        box(g, side * (width / 2 + 0.05), 1.54, z, 0.045, 0.09, 0.38, dark, false);
      }
      sign(
        g,
        'BOMBEIROS 193',
        '',
        side * (width / 2 + 0.056),
        2.91,
        rearZ,
        rearDepth - 0.15,
        0.34,
        '#a62331',
        '#fff2c2',
        (side * Math.PI) / 2,
      );
    }
    // Ladder and small hose reel on the equipment housing.
    for (const x of [-0.54, 0.54]) box(g, x, 3.39, rearZ, 0.11, 0.13, rearDepth - 0.2, 0x697d85);
    for (let z = -front + 0.4; z < -front + rearDepth - 0.1; z += 0.43)
      box(g, 0, 3.39, z, 1.08, 0.075, 0.1, 0xdee4e3, false);
    const reel = cyl(g, 1.08, 3.41, rearZ - 0.4, 0.28, 0.48, 0x343f42, 0.28, 10);
    reel.rotation.z = Math.PI / 2;
    box(g, 0, 2.11, -front - 0.018, 1.35, 1.3, 0.09, 0x9ca9ad);
  }
  // Roof lightbar: steady colored materials, no fast flashing or siren audio.
  const top = cabinTop + 0.065;
  box(g, 0, top + 0.055, cabinZ, width * 0.75, 0.12, 0.44, dark);
  box(g, -width * 0.18, top + 0.19, cabinZ, width * 0.33, 0.23, 0.39, redLight, false);
  box(
    g,
    width * 0.18,
    top + 0.19,
    cabinZ,
    width * 0.33,
    0.23,
    0.39,
    police ? lit(0x3976dc) : redLight,
    false,
  );
  g.traverse((o) => {
    o.userData.company = vehicle.id;
  });
  return g;
}

const activeBillboards = config.advertising.billboards
  .filter((b) => b.enabled)
  .map((b) => ({ position: billboardPosition(b), footprint: billboardFootprint(b) }));
function decorationClear(x: number, z: number, radius = 1.8) {
  return !activeBillboards.some(
    (b) =>
      Math.abs(x - b.position[0]) < b.footprint.halfX + radius &&
      Math.abs(z - b.position[1]) < b.footprint.halfZ + radius,
  );
}
function vacantPlot(parent: THREE.Group, p: Plot) {
  const [x, z] = p.position,
    g = group(parent, x, 0.25, z);
  // A prepared commercial plot, lawn, curb, entry apron and a clearly signposted site.
  box(g, 0, 0.03, 0, 33, 0.42, 23, 0xcbd1b5);
  box(g, 0, 0.28, 0, 30.8, 0.11, 20.6, 0xaac69a);
  box(g, 0, 0.37, 8.1, 29, 0.1, 4.4, 0xdadccb);
  box(g, 0, 0.43, 6.9, 5.9, 0.12, 7.3, 0xb8c6ae);
  // subtle plot markers and segmented perimeter inside the curb
  const border = p.tier === 'premium' ? 0xeac679 : 0xe7ebcc;
  for (const xx of [-13.3, 13.3])
    for (let zz = -7.6; zz <= 5.4; zz += 3.25) line(g, xx, 0.37, zz, 0.15, 0.035, 1.4, border);
  for (const zz of [-8.4, 5.9])
    for (let xx = -11.7; xx <= 11.7; xx += 3.9)
      if (zz < 0 || Math.abs(xx) > 3) line(g, xx, 0.37, zz, 2, 0.035, 0.15, border);
  for (const xx of [-13.6, 13.6])
    for (const zz of [-8.4, 5.8]) {
      box(g, xx, 0.65, zz, 0.42, 0.61, 0.42, 0x6c8a70);
      box(g, xx, 0.98, zz, 0.49, 0.15, 0.49, 0xe4e9cd);
    }
  for (const xx of [-12, 12]) if (decorationClear(x + xx, z - 6.4)) tree(g, xx, -6.4, 0.76);
  for (const xx of [-10.7, 10.7]) if (decorationClear(x + xx, z + 8.1)) planter(g, xx, 8.1, 2.4);
  // Low physical sign does not obstruct the future building footprint.
  const lotSignZ = [3.8, 9.1, -3.8, -8.2].find((zz) => decorationClear(x, z + zz, 3.5));
  if (lotSignZ !== undefined) {
    const board = group(g, 0, 0.42, lotSignZ);
    for (const xx of [-2.6, 2.6]) box(board, xx, 0.9, 0, 0.18, 1.8, 0.22, 0x507160);
    const bg = p.tier === 'premium' ? '#785937' : '#375948',
      fg = p.tier === 'premium' ? '#ffebbc' : '#e9f0cf',
      sub = p.tier === 'premium' ? 'PREMIUM' : 'DISPONÍVEL';
    box(board, 0, 2, 0, 6.7, 1.65, 0.25, bg);
    sign(board, p.name.toUpperCase(), sub, 0, 2, 0.136, 6.5, 1.52, bg, fg);
    sign(board, p.name.toUpperCase(), sub, 0, 2, -0.136, 6.5, 1.52, bg, fg, Math.PI);
  }
  g.traverse((o) => (o.userData.company = p.id));
  return g;
}
// Tapered terrain with irregular cutaway soil strata, under the entire city.
function island(p: THREE.Object3D, w: number, d: number, cz: number) {
  const W = w / 2,
    D = d / 2,
    b = 6,
    points: [number, number][] = [
      [-W + b, -D],
      [W - b, -D],
      [W, -D + b],
      [W, D - b],
      [W - b, D],
      [-W + b, D],
      [-W, D - b],
      [-W, -D + b],
    ];
  // The grass cap and earth strata use the exact same boundary; no rectangular slab overhangs.
  const layers = [
    { y: 0.24, s: 1, c: 0x91b78b },
    { y: -1.1, s: 1, c: 0x697a4f },
    { y: -3.2, s: 0.994, c: 0xa17b51 },
    { y: -7.1, s: 0.973, c: 0x987052 },
    { y: -11.1, s: 0.95, c: 0x79513b },
    { y: -12.1, s: 0.92, c: 0x684a37 },
  ];
  const ring = (j: number, i: number) => {
    const l = layers[j],
      a = points[i];
    return new THREE.Vector3(a[0] * l.s, l.y, cz + a[1] * l.s);
  };
  function surface(vertices: THREE.Vector3[], color: number) {
    const geo = new THREE.BufferGeometry().setFromPoints(vertices);
    geo.computeVertexNormals();
    mesh(
      p,
      geo,
      new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }),
      0,
      0,
      0,
    );
  }
  const top: THREE.Vector3[] = [],
    bottom: THREE.Vector3[] = [];
  for (let i = 0; i < points.length; i++) {
    const n = (i + 1) % points.length;
    top.push(new THREE.Vector3(0, layers[0].y, cz), ring(0, n), ring(0, i));
    const last = layers.length - 1;
    bottom.push(new THREE.Vector3(0, layers[last].y, cz), ring(last, i), ring(last, n));
  }
  surface(top, layers[0].c);
  surface(bottom, layers.at(-1)!.c);
  for (let j = 0; j < layers.length - 1; j++) {
    const vertices: THREE.Vector3[] = [];
    for (let i = 0; i < points.length; i++) {
      const n = (i + 1) % points.length,
        a = ring(j, i),
        b = ring(j, n),
        c = ring(j + 1, n),
        e = ring(j + 1, i);
      vertices.push(a, e, b, b, e, c);
    }
    surface(vertices, layers[j + 1].c);
  }
}
function flowerBed(p: THREE.Object3D, x: number, z: number, w: number, d: number) {
  box(p, x, 0.33, z, w, 0.38, d, 0xbfc7b0);
  box(p, x, 0.55, z, w - 0.25, 0.08, d - 0.25, 0x5b6946);
  for (let i = 0; i < Math.floor(w / 1.05); i++)
    for (let j = 0; j < Math.floor(d / 0.95); j++) {
      const xx = x - w / 2 + 0.6 + i * 1.05,
        zz = z - d / 2 + 0.55 + j * 0.95;
      shrub(p, xx, zz, 0.55);
      sphere(p, xx, 0.85, zz, 0.19, [0xf4d296, 0xe3a6b5, 0xf2e6d0][(i + j) % 3], 0.65);
    }
}
function plaza(p: THREE.Object3D, x: number, z: number) {
  // The old fourth column becomes civic space, not commercial inventory.
  const g = group(p, x, 0.27, z);
  box(g, 0, 0.03, 0, 33, 0.42, 24, 0xc8cdb4);
  box(g, 0, 0.28, 0, 31, 0.12, 22, 0xa3bb8c);
  box(g, 0, 0.36, 0, 24, 0.12, 21, 0xd7d3bd);
  for (let x = -12; x <= 12; x += 3) line(g, x, 0.43, 0, 0.055, 0.025, 21, 0xbdbca9);
  for (let z = -10; z <= 10; z += 3) line(g, 0, 0.435, z, 24, 0.025, 0.055, 0xbdbca9);
  cyl(g, 0, 0.52, -1.1, 5.55, 0.32, 0xe3dfc9);
  cyl(g, 0, 0.78, -1.1, 4.5, 0.62, 0xadb6ac);
  cyl(g, 0, 1.08, -1.1, 4.13, 0.09, 0x6cabb8);
  const rim = mesh(g, new THREE.TorusGeometry(4.29, 0.24, 8, 32), mat(0xe3e0c7), 0, 1.12, -1.1);
  rim.rotation.x = Math.PI / 2;
  cyl(g, 0, 1.52, -1.1, 0.58, 1.25, 0x9aa9a3, 1.12);
  cyl(g, 0, 2.13, -1.1, 1.45, 0.27, 0xcdd6c6, 0.99);
  cyl(g, 0, 2.29, -1.1, 1.17, 0.06, 0x7bb5c3);
  cyl(g, 0, 3.0, -1.1, 0.1, 1.5, 0x9ed4da, 0.32, 10);
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const splash = cyl(
      g,
      Math.sin(ang) * 1.3,
      1.95,
      -1.1 + Math.cos(ang) * 1.3,
      0.08,
      1.13,
      0xa6dce0,
      0.12,
      6,
    );
    splash.rotation.z = Math.sin(ang) * 0.22;
    splash.rotation.x = Math.cos(ang) * 0.22;
  }
  for (const xx of [-13.1, 13.1]) {
    for (const zz of [-8, 5.8]) {
      if (decorationClear(x + xx, z + zz, 2.7)) tree(g, xx, zz, 1.14);
      if (decorationClear(x + xx, z + zz + 2, 2.0)) flowerBed(g, xx, zz + 2, 3.1, 2.3);
    }
  }
  for (const xx of [-7.8, 7.8]) {
    bench(g, xx, -6.7, 0);
    bench(g, xx, 4.8, Math.PI);
    lamp(g, xx, -10, 0);
    lamp(g, xx, 8.3, Math.PI);
  }
  // Plaza entrance and flower borders on both sides of the boulevard.
  box(g, 0, 0.38, 10.7, 11, 0.12, 1.6, 0xe0d9c4);
  flowerBed(g, -8.5, 10.5, 6, 1.6);
  flowerBed(g, 8.5, 10.5, 6, 1.6);
}
function park(p: THREE.Object3D, x: number, z: number) {
  const park = group(p, x, 0.27, z);
  box(park, 0, 0.03, 0, 33, 0.42, 24, 0xc5cdb5);
  box(park, 0, 0.28, 0, 31, 0.11, 22, 0xabc690);
  box(park, 0, 0.37, 0, 5, 0.12, 22, 0xd8d5bd);
  box(park, 0, 0.38, 0, 30, 0.12, 4.5, 0xd8d5bd);
  cyl(park, 0, 0.45, 0, 5, 0.12, 0xdedac4);
  for (const xx of [-11, -6, 6, 11])
    for (const zz of [-8, 8])
      if ((zz > 0 || Math.abs(xx) > 8) && decorationClear(x + xx, z + zz, 2.5))
        tree(park, xx, zz, 1.08);
  for (const xx of [-9, 9]) {
    if (decorationClear(x + xx, z, 3.4)) flowerBed(park, xx, 0, 6, 2.2);
    if (decorationClear(x + xx, z + 3.1, 1.4)) bench(park, xx, 3.1, Math.PI);
    if (decorationClear(x + xx, z - 4.3, 1.1)) lamp(park, xx, -4.3, Math.PI / 2);
  }
  if (decorationClear(x, z, 1.6)) {
    box(park, 0, 1.8, 0, 2.3, 0.25, 2.3, 0xa2a99a);
    cyl(park, 0, 0.95, 0, 0.7, 1.7, 0xb3b6a5, 1.05);
    sphere(park, 0, 2.65, 0, 1.3, 0x597b6a, 1.15);
  }
}
function garden(p: THREE.Object3D, x: number, z: number) {
  const garden = group(p, x, 0.27, z);
  box(garden, 0, 0.03, 0, 33, 0.42, 25, 0xc5cdb5);
  box(garden, 0, 0.28, 0, 31, 0.12, 23, 0xa6c190);
  box(garden, 0, 0.37, 0, 5, 0.1, 22, 0xdad8bf);
  box(garden, 0, 0.37, 0, 28, 0.1, 4, 0xdad8bf);
  for (const xx of [-11, -6, 6, 11])
    for (const zz of [-7, 7])
      if (decorationClear(x + xx, z + zz, 2.7)) tree(garden, xx, zz, 0.94 + Math.abs(xx) / 25);
  for (const xx of [-9, 9]) {
    if (decorationClear(x + xx, z + 2.9, 1.4)) bench(garden, xx, 2.9, Math.PI);
    if (decorationClear(x + xx, z - 1.6, 2.5)) flowerBed(garden, xx, -1.6, 4, 1.6);
  }
}
function playground(p: THREE.Object3D, x: number, z: number) {
  const g = group(p, x, 0.27, z);
  const teal = 0x408a89,
    yellow = 0xf2c45e,
    red = 0xc96752,
    blue = 0x5388a6,
    wood = 0xd7b57e,
    steel = 0x49696b;
  box(g, 0, 0.03, 0, 33, 0.42, 24, 0xc7d0b4);
  box(g, 0, 0.28, 0, 31, 0.12, 22, 0xa5c18f);
  box(g, 0, 0.38, 0, 25, 0.13, 18.4, 0xd8b98b);
  box(g, 0, 0.46, 0, 23.8, 0.04, 17.2, 0xe6cda2);
  // Four-post tower, elevated deck, colorful gabled roof, rails, ladder and long slide.
  const tower = group(g, -6, 0.44, -2.8);
  for (const xx of [-1.8, 1.8])
    for (const zz of [-1.65, 1.65]) box(tower, xx, 2.15, zz, 0.34, 4.3, 0.34, teal);
  box(tower, 0, 2.25, 0, 4.1, 0.3, 3.8, wood);
  for (const xx of [-1.8, 1.8]) {
    box(tower, xx, 3, 0, 0.15, 1.1, 3.45, yellow);
    box(tower, xx, 3.55, 0, 0.23, 0.15, 3.6, teal);
  }
  for (const zz of [-1.65, 1.65]) {
    for (const xx of [-1.4, -0.75, 0.75, 1.4]) box(tower, xx, 2.96, zz, 0.14, 1.1, 0.16, red);
  }
  const roof = group(tower, 0, 4.4, 0);
  box(roof, -1.1, 0.29, 0, 2.58, 0.24, 4.55, red).rotation.z = 0.37;
  box(roof, 1.1, 0.29, 0, 2.58, 0.24, 4.55, red).rotation.z = -0.37;
  // Slope 3D slide + side rails.
  const slide = group(tower, 0, 1.28, 4.47);
  slide.rotation.x = 0.43;
  box(slide, 0, 0, 0, 1.75, 0.18, 5.8, yellow);
  for (const xx of [-0.95, 0.95]) box(slide, xx, 0.22, 0, 0.16, 0.42, 5.9, red);
  for (const xx of [-0.8, 0.8])
    rod(tower, new THREE.Vector3(xx, 0.08, -4.65), new THREE.Vector3(xx, 2.35, -1.67), 0.1, steel);
  for (let i = 0; i < 6; i++) {
    const f = i / 6;
    box(tower, 0, 0.24 + 2.05 * f, -4.55 + 2.8 * f, 1.72, 0.12, 0.28, wood);
  }
  // Twin swing with A-frames and suspended seats.
  const swing = group(g, 7, 0.44, -3.8);
  for (const xx of [-3.5, 3.5])
    for (const zz of [-1.8, 1.8])
      rod(swing, new THREE.Vector3(xx, 0, zz), new THREE.Vector3(xx, 4.2, 0), 0.16, teal);
  rod(swing, new THREE.Vector3(-3.7, 4.22, 0), new THREE.Vector3(3.7, 4.22, 0), 0.19, yellow);
  for (const xx of [-1.65, 1.65]) {
    for (const dx of [-0.6, 0.6])
      rod(
        swing,
        new THREE.Vector3(xx + dx, 4.09, 0),
        new THREE.Vector3(xx + dx, 1.12, 0.16),
        0.05,
        steel,
      );
    box(swing, xx, 1.07, 0.16, 1.45, 0.13, 0.72, red);
  }
  // Low seesaw and circular sandbox.
  const see = group(g, 7, 0.45, 4.9);
  box(see, 0, 0.5, 0, 0.65, 1.0, 1.15, teal);
  box(see, 0, 1.07, 0, 5.9, 0.19, 0.62, blue).rotation.z = 0.12;
  for (const xx of [-2.5, 2.5]) {
    const yy = 1.15 + xx * 0.12;
    box(see, xx, yy, 0, 0.95, 0.15, 0.9, red);
    rod(
      see,
      new THREE.Vector3(xx * 0.8, yy, 0),
      new THREE.Vector3(xx * 0.8, yy + 0.62, 0),
      0.075,
      steel,
    );
  }
  cyl(g, -0.6, 0.48, 5.0, 2.6, 0.34, yellow, 2.65, 20);
  cyl(g, -0.6, 0.68, 5.0, 2.25, 0.07, 0xf5dfb4, 2.25, 20);
  for (const xx of [-13.4, 13.4])
    for (const zz of [-8, 7.3]) {
      tree(g, xx, zz, 0.92);
      shrub(g, xx, zz + 1, 0.8);
    }
  for (const xx of [-10.6, 10.6]) {
    bench(g, xx, 9.4, Math.PI);
    lamp(g, xx, -9.7, 0);
  }
  box(g, 0, 0.39, 10.2, 4.1, 0.1, 2.7, 0xd8d5bd);
}
function buildEnvironment(p: THREE.Object3D, e: Environment) {
  const [x, z] = e.position;
  ({ plaza, park, garden, playground })[e.model](p, x, z);
}
// Shared creative builder for fixed screens and airborne banners.
function adTexture(slide: Slide, changed: () => void, banner = false) {
  const cn = document.createElement('canvas');
  cn.width = banner ? 1024 : 768;
  cn.height = banner ? 208 : 320;
  const W = cn.width,
    H = cn.height,
    ctx = cn.getContext('2d')!;
  const company =
    'companyId' in slide ? commercialCompanies.find((c) => c.id === slide.companyId) : undefined;
  const text = company?.name ?? ('text' in slide ? slide.text : 'Marcelândia Digital'),
    sub = company ? '' : 'subtitle' in slide ? slide.subtitle || '' : '',
    bg = company ? '#ffffff' : 'color' in slide ? slide.color || '#315a47' : '#315a47',
    fg = '#fff5da';
  function base() {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (banner && !company) {
      ctx.fillStyle = '#b6c7a4';
      ctx.fillRect(0, 0, W, 8);
      ctx.fillRect(0, H - 8, W, 8);
    }
  }
  base();
  if (company) drawCompanyAd(ctx, W, H, company);
  else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg;
    ctx.font = '800 ' + Math.round(H * (sub ? 0.36 : 0.46)) + 'px Arial';
    ctx.fillText(text.toUpperCase(), W / 2, sub ? H * 0.4 : H * 0.5, W * 0.92);
    if (sub) {
      ctx.font = '600 ' + Math.round(H * 0.18) + 'px Arial';
      ctx.fillText(sub.toUpperCase(), W / 2, H * 0.75, W * 0.92);
    }
  }
  const t = new THREE.CanvasTexture(cn);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const imagePath = company && adImagePath(company);
  if (company && imagePath) {
    const img = new Image();
    img.onload = () => {
      base();
      drawCompanyAd(ctx, W, H, company, img);
      invalidateTexture(cn);
      t.needsUpdate = true;
      changed();
    };
    img.src = import.meta.env.BASE_URL + imagePath;
  }
  return t;
}
function adDisplay(textures: THREE.CanvasTexture[]) {
  const material = new THREE.MeshStandardMaterial({
    map: textures[0],
    emissive: 0xffffff,
    emissiveMap: textures[0],
    emissiveIntensity: 0.08,
    roughness: 0.7,
  });
  signBoards.push(material);
  let index = 0;
  return {
    material,
    select(n: number) {
      const next = n % textures.length;
      if (next === index) return false;
      index = next;
      material.map = textures[next];
      material.emissiveMap = textures[next];
      material.needsUpdate = true;
      return true;
    },
  };
}
function advertisingBoard(p: THREE.Object3D, b: Billboard, changed: () => void) {
  const [x, z] = billboardPosition(b);
  const g = group(p, x, 0.58, z, (b.rotationDeg * Math.PI) / 180);
  for (const x of [-5.7, 5.7]) {
    box(g, x, 0.25, 0, 1.7, 0.5, 1.65, 0xa9b4a9);
    box(g, x, 3.25, 0, 0.52, 6.2, 0.58, 0x354d47);
  }
  box(g, 0, 7.45, 0, 15.3, 7.22, 0.84, 0x283e38);
  box(g, 0, 7.45, 0, 14.85, 6.4, 0.91, 0x617669);
  const display = adDisplay(b.slides.map((s) => adTexture(s, changed)));
  mesh(g, new THREE.PlaneGeometry(14.4, 6), display.material, 0, 7.45, 0.48, false);
  mesh(g, new THREE.PlaneGeometry(14.4, 6), display.material, 0, 7.45, -0.48, false).rotation.y =
    Math.PI;
  for (const r of [0, Math.PI])
    sign(
      g,
      'PUBLICIDADE DIGITAL',
      '',
      0,
      11.1,
      r === 0 ? 0.46 : -0.46,
      10,
      0.68,
      '#283e38',
      '#e0e8d6',
      r,
    );
  for (const x of [-5.6, 0, 5.6]) box(g, x, 4, 0, 0.85, 0.1, 1.2, whiteLight, false);
  return (seconds: number) => display.select(adIndex(seconds, b.intervalSeconds, b.slides.length));
}
function rod(
  p: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  c: THREE.ColorRepresentation,
) {
  const direction = b.clone().sub(a),
    o = cyl(p, 0, 0, 0, r, direction.length(), c, r, 6);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return o;
}
function airplane(p: THREE.Object3D, changed: () => void) {
  const settings = config.advertising.airplane,
    scheduler = new FlightSchedule(settings),
    g = group(p),
    plane = group(g);
  g.userData.dynamic = true;
  // Single-engine high-wing aircraft, original stylized geometry. Longitudinal axis +X.
  const shell = 0xf5ead6,
    accent = 0xcf8841,
    metal = 0x475d5e;
  cyl(plane, 0.7, 0, 0, 0.95, 5.9, shell, 0.79, 12).rotation.z = -Math.PI / 2;
  cyl(plane, -3.55, 0, 0, 0.79, 3.0, shell, 0.32, 12).rotation.z = -Math.PI / 2;
  cyl(plane, 4.0, 0, 0, 0.72, 0.85, accent, 0.95, 12).rotation.z = -Math.PI / 2;
  sphere(plane, 4.45, 0, 0, 0.46, metal);
  box(plane, 1.1, 0.79, 0, 2.45, 0.98, 1.62, 0x426c82);
  box(plane, 1.1, 1.26, 0, 2.55, 0.13, 1.69, shell);
  for (const z of [-0.85, 0.85]) box(plane, 1.45, 0.84, z, 0.08, 0.78, 0.06, 0xe4eadd, false);
  const wing = box(plane, 0.35, 1.39, 0, 3.0, 0.25, 12.2, shell);
  wing.rotation.y = 0.04;
  for (const z of [-4.35, 4.35]) {
    box(plane, 0.4, 1.5, z, 2.95, 0.04, 1.4, accent, false);
    rod(
      plane,
      new THREE.Vector3(-0.4, -0.36, z > 0 ? 0.65 : -0.65),
      new THREE.Vector3(-0.05, 1.25, z),
      0.08,
      metal,
    );
  }
  box(plane, -4.25, 0.17, 0, 1.65, 0.17, 5.0, shell);
  box(plane, -4.55, 1.04, 0, 1.22, 1.82, 0.23, accent);
  for (const z of [-1, 1]) {
    rod(
      plane,
      new THREE.Vector3(0.7, -0.38, z * 0.55),
      new THREE.Vector3(0.45, -1.34, z * 1.35),
      0.08,
      metal,
    );
    cyl(plane, 0.45, -1.4, z * 1.35, 0.47, 0.24, 0x293638, 0.47, 12).rotation.x = Math.PI / 2;
  }
  const prop = group(plane, 4.7, 0, 0);
  box(prop, 0, 0, 0, 0.09, 3.2, 0.17, metal, false);
  box(prop, 0, 0, 0, 0.09, 0.17, 3.2, metal, false);
  // Tow lines converge on the tail; the fabric is readable from either side.
  const banner = group(g, -25.1, -0.8, 0),
    bw = 29,
    bh = 5.8;
  rod(
    g,
    new THREE.Vector3(-5.05, 0.02, 0),
    new THREE.Vector3(-10.4, -0.8 + bh / 2, 0),
    0.045,
    0x6c7774,
  );
  rod(
    g,
    new THREE.Vector3(-5.05, 0.02, 0),
    new THREE.Vector3(-10.4, -0.8 - bh / 2, 0),
    0.045,
    0x6c7774,
  );
  box(banner, 0, 0, 0, bw + 0.32, bh + 0.3, 0.08, 0xd7dfcb, false);
  const display = adDisplay(settings.slides.map((s) => adTexture(s, changed, true)));
  mesh(banner, new THREE.PlaneGeometry(bw, bh), display.material, 0, 0, 0.047, false);
  mesh(banner, new THREE.PlaneGeometry(bw, bh), display.material, 0, 0, -0.047, false).rotation.y =
    Math.PI;
  g.visible = false;
  return {
    request(seconds: number) {
      return scheduler.request(seconds);
    },
    update(seconds: number, paused: boolean) {
      const phase = scheduler.phase(seconds),
        visible = !paused && phase.visible;
      const switched = g.visible !== visible;
      g.visible = visible;
      if (!visible) return switched;
      const x = -116 + phase.progress * 282;
      g.position.set(
        x,
        settings.altitude + Math.sin(phase.progress * Math.PI) * 1.3,
        cityBounds.backRoad + 9,
      );
      prop.rotation.x = seconds * 17;
      display.select(phase.slide);
      return true;
    },
    visible: () => g.visible,
  };
}
function buildAvenueSign(root: THREE.Object3D, roadLength: number, avenue: number) {
  // Street-name monument on the grass, just outside the west endpoint of the avenue.
  const avenueSign = group(root, -roadLength / 2 - 2.2, 0.24, avenue, Math.PI / 2);
  for (const x of [-5.5, 5.5]) {
    box(avenueSign, x, 0.17, 0, 1.1, 0.34, 1.1, 0xd8d7c0);
    box(avenueSign, x, 1.72, 0, 0.28, 2.8, 0.32, 0x476354);
  }
  box(avenueSign, 0, 4.02, 0, 15.0, 3.7, 0.32, 0xe1e8d4);
  box(avenueSign, 0, 4.02, 0, 14.6, 3.32, 0.38, 0x183e31);
  for (const side of [1, -1]) {
    sign(
      avenueSign,
      'AVENIDA',
      'JOSÉ BIANCHINI',
      0,
      4.02,
      side * 0.215,
      14.35,
      3.08,
      '#183e31',
      '#ffffff',
      side === 1 ? 0 : Math.PI,
      true,
    );
  }
  return avenueSign;
}
function trafficSign(
  p: THREE.Object3D,
  x: number,
  z: number,
  type: 'stop' | 'speed' | 'pedestrian',
  rotation = 0,
) {
  const g = group(p, x, 0.395, z, rotation);
  cyl(g, 0, 1.45, 0, 0.075, 2.9, 0x526866, 0.1, 8);
  const cn = document.createElement('canvas');
  cn.width = cn.height = 192;
  const ctx = cn.getContext('2d')!;
  ctx.clearRect(0, 0, 192, 192);
  ctx.translate(96, 96);
  ctx.lineJoin = 'round';
  if (type === 'stop') {
    const oct = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 8 + (i * Math.PI) / 4;
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    oct(93);
    ctx.fillStyle = '#ba433f';
    ctx.fill();
    oct(83);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 60px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PARE', 0, 2, 150);
  } else if (type === 'speed') {
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.fillStyle = '#b9423d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 69, 0, Math.PI * 2);
    ctx.fillStyle = '#f6f0e1';
    ctx.fill();
    ctx.fillStyle = '#26343b';
    ctx.font = '900 86px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('40', 0, 4);
  } else {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#eac459';
    ctx.strokeStyle = '#463a27';
    ctx.lineWidth = 7;
    ctx.fillRect(-63, -63, 126, 126);
    ctx.strokeRect(-58, -58, 116, 116);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#3c3c32';
    ctx.beginPath();
    ctx.arc(0, -37, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c3c32';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(-4, 14);
    ctx.lineTo(-27, 46);
    ctx.moveTo(-4, 14);
    ctx.lineTo(22, 43);
    ctx.moveTo(0, -10);
    ctx.lineTo(27, 4);
    ctx.moveTo(0, -10);
    ctx.lineTo(-24, 2);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(cn);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({
    map: t,
    transparent: true,
    roughness: 0.9,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  mesh(g, new THREE.PlaneGeometry(1.9, 1.9), m, 0, 3.0, 0.1, false);
  // Metal back is smaller than the paid face silhouette; no road intrusion.
  cyl(g, 0, 3.0, 0, 0.72, 0.15, 0xa9b3ac, 0.72, 12).rotation.x = Math.PI / 2;
}
function reservePlot(p: THREE.Object3D, plot: Plot) {
  const [x, z] = plot.position,
    g = group(p, x, 0.25, z);
  // Unopened area remains green: no lot ID, selection or availability label.
  box(g, 0, 0.03, 0, 33, 0.38, 23, 0xb1c89e);
  box(g, 0, 0.24, 0, 31, 0.1, 21, 0x9bb98e);
  for (const xx of [-10, 0, 10])
    for (const zz of [-6, 6]) if (decorationClear(x + xx, z + zz, 2.2)) tree(g, xx, zz, 0.9);
}

export type CityDiagnostics = {
  renderer: 'WebGL2' | 'Canvas';
  before: SceneStats;
  after: SceneStats;
  drawCalls: number | undefined;
  renderMs: number;
  p95Ms: number;
  frames: number;
  pixelWidth: number;
  pixelHeight: number;
  quality: number;
  shadowUpdates: number;
};
export type CityAPI = {
  zoom: (delta: number) => void;
  rotate: (delta: number) => void;
  reset: () => void;
  focus: (id: string) => void;
  setNight: (v: boolean) => void;
  setAnimationsPaused: (v: boolean) => void;
  setViewCovered: (covered: boolean) => void;
  filter: (ids: string[]) => void;
  refreshLabels: () => void;
  select: (id: string | null) => void;
  requestFlight: () => 'started' | 'already-flying' | 'unavailable';
  requestExpress?: () => 'started' | 'already-running';
  diagnostics: () => CityDiagnostics;
  dispose: () => void;
};
export function mountCity(
  host: HTMLDivElement,
  onPick: (id: string) => void,
  onLabels: (p: Record<string, MapLabelPosition>) => void,
  onFlightChange: (flying: boolean) => void = () => {},
  createDevExpress?: ExpressFactory,
  onExpressChange: (running: boolean) => void = () => {},
  createNetworkSign?: NetworkSignFactory,
): CityAPI {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbded3);
  scene.fog = new THREE.Fog(0xcbded3, 380, 650);
  const camera = new THREE.OrthographicCamera(-120, 120, 82, -82, 0.1, 900);
  const isMobile = () => host.clientWidth < 760 || matchMedia('(pointer: coarse)').matches;
  let renderer: THREE.WebGLRenderer | SoftwareRenderer;
  const canvas = document.createElement('canvas');
  try {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: isMobile() ? 'default' : 'high-performance',
    });
    if (!gl) throw Error('WebGL2 unavailable');
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    renderer = new SoftwareRenderer();
  }
  const software = renderer instanceof SoftwareRenderer;
  renderer.domElement.setAttribute('aria-label', 'Cidade tridimensional interativa');
  renderer.domElement.setAttribute('role', 'img');
  host.appendChild(renderer.domElement);
  let dirty = true,
    labelsDirty = true,
    active = true,
    anim = 0,
    shadowDirty = true;
  const hemi = new THREE.HemisphereLight(0xf9ffe9, 0x627c70, 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 3.0);
  sun.position.set(-100, 155, 65);
  sun.target.position.set(0, 0, -16);
  scene.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -125;
  sun.shadow.camera.right = 125;
  sun.shadow.camera.top = 125;
  sun.shadow.camera.bottom = -125;
  sun.shadow.camera.far = 400;
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00016;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd7eaff, 0.68);
  fill.position.set(45, 35, -50);
  scene.add(fill);
  const root = group(scene),
    { roadXs, roadZs, width, depth, rowCenters, backRoad, frontRoad, roadLength, streetDepth } =
      cityBounds,
    cz = cityBounds.center[1];
  const westExtension = createDevExpress?.westExtension ?? 0;
  const terrainWidth = width + westExtension;
  sun.target.position.z = cz;
  sun.position.z = cz + 81;
  const shadowExtent = Math.max(125, depth * 0.64, createDevExpress ? terrainWidth * 0.55 : 0);
  sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.camera.left = -shadowExtent;
  sun.shadow.camera.right = shadowExtent;
  sun.shadow.camera.updateProjectionMatrix();
  if (westExtension) island(group(root, -westExtension / 2), terrainWidth, depth, cz);
  else island(root, width, depth, cz);
  const railway = createDevExpress?.(root, cityBounds);
  const networkSign = createNetworkSign?.(root, cityBounds);
  const avenue = cityBounds.avenueZ;
  // Wide main boulevard, two carriageways, planted median and premium frontage.
  for (const z of roadZs) {
    const main = z === avenue,
      w = main ? 18.8 : 10.4,
      r = main ? 14.6 : 7.6;
    box(root, 0, 0.32, z, roadLength, 0.15, w, palette.sidewalk);
    box(root, 0, 0.36, z, roadLength, 0.12, r, palette.road);
    if (main) {
      for (const x of [-72, -24, 24, 72]) {
        box(root, x, 0.47, z, 35.5, 0.28, 2.5, 0xd4d6bf);
        box(root, x, 0.63, z, 34.5, 0.1, 1.85, 0x88a775);
        for (const dx of [-12, 0, 12]) {
          shrub(root, x + dx, z, 0.68);
          if (dx === 0) tree(root, x + dx, z, 0.7);
        }
        for (const side of [-1, 1])
          line(root, x, 0.476, z + side * 1.56, 35.8, 0.025, 0.12, 0xf3e1a2);
        for (const side of [-1, 1])
          for (const dx of [-14, -7, 0, 7, 14])
            line(root, x + dx, 0.47, z + side * 4.55, 3.1, 0.025, 0.12, 0xf3efda);
      }
    } else
      for (let x = -92; x <= 92; x += 5.65)
        if (roadXs.every((rx) => Math.abs(x - rx) > 7.1))
          line(root, x, 0.445, z, 2.7, 0.035, 0.12, 0xf7df8f);
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++)
        line(root, -72 + i * 48, 0.45, z + side * (r / 2 + 0.45), 36, 0.05, 0.19, palette.curb);
  }
  for (const x of roadXs) {
    box(root, x, 0.32, cz, 10.8, 0.15, streetDepth, palette.sidewalk);
    box(root, x, 0.37, cz, 7.8, 0.12, streetDepth, palette.road);
    for (let z = backRoad + 3; z <= frontRoad - 2; z += 5.65)
      if (roadZs.every((rz) => Math.abs(z - rz) > (rz === avenue ? 11 : 7.1)))
        line(root, x, 0.46, z, 0.12, 0.035, 2.7, 0xf7df8f);
    for (const side of [-1, 1])
      for (const z of rowCenters) line(root, x + side * 4.4, 0.45, z, 0.2, 0.05, 20, palette.curb);
  }
  for (const x of roadXs)
    for (const z of roadZs)
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++) {
          if (x + side * 5.5 > -101 && x + side * 5.5 < 101)
            line(root, x + side * 5.5, 0.475, z - 2.8 + i * 1.4, 0.85, 0.035, 0.7, 0xf6efd8);
          if (z + side * 5.9 > backRoad - 4 && z + side * 5.9 < frontRoad + 4)
            line(
              root,
              x - 2.8 + i * 1.4,
              0.475,
              z + side * (z === avenue ? 9.2 : 5.9),
              0.7,
              0.035,
              0.85,
              0xf6efd8,
            );
        }
  const groups = new Map<string, THREE.Group>();
  companies.forEach((c) => groups.set(c.id, buildCompany(root, c)));
  vacantPlots.forEach((p) => groups.set(p.id, vacantPlot(root, p)));
  closedPlots.forEach((p) => reservePlot(root, p));
  environments.forEach((e) => buildEnvironment(root, e));
  // Unassigned fourth-column cells remain a green landscape, not inventory.
  for (const [i, z] of rowCenters.entries()) {
    const code = String.fromCharCode(65 + i) + '04';
    if (environments.some((e) => e.lot === code)) continue;
    const g = group(root, 72, 0.26, z);
    box(g, 0, 0.04, 0, 33, 0.38, 23, 0xacc59b);
    for (const xx of [-10, 0, 10])
      for (const zz of [-6, 6]) if (decorationClear(72 + xx, z + zz, 2.2)) tree(g, xx, zz, 0.95);
  }
  for (const x of [-72, -24, 24, 72])
    for (const z of roadZs) {
      const off = z === avenue ? 8.6 : 5.1;
      if (z !== backRoad) lamp(root, x, z - off, Math.PI / 2);
      if (z !== frontRoad) lamp(root, x, z + off, -Math.PI / 2);
    }
  for (const x of roadXs)
    for (const z of rowCenters) {
      if (x !== -96) lamp(root, x - 5.3, z, 0);
      if (x !== 96) lamp(root, x + 5.3, z, Math.PI);
    }
  // A continuous green verge separates all perimeter streets from the earth edge.
  for (const x of [-91, -72, -50, -27, -5, 17, 39, 61, 83, 99]) {
    tree(root, x, backRoad - 10, 0.9);
    tree(root, x, frontRoad + 10, 0.9);
  }
  for (const x of [-107, 107])
    for (let z = backRoad + 6; z < frontRoad; z += 19) {
      // Keep the entrance monument visible and clear of tree canopies.
      if (x < 0 && Math.abs(z - avenue) < 10.5) continue;
      if (railway?.blocksDecoration(x, z, 2.1) || networkSign?.blocksDecoration(x, z, 2.1))
        continue;
      tree(root, x, z, 0.92);
    }
  for (const x of [-58, -10, 10, 58])
    for (const z of [backRoad + 8, frontRoad - 8]) bench(root, x, z, z > avenue ? Math.PI : 0);
  const boards = config.advertising.billboards
    .filter((b) => b.enabled)
    .map((b) =>
      advertisingBoard(root, b, () => {
        dirty = true;
      }),
    );
  const aircraft = config.advertising.airplane.enabled
    ? airplane(root, () => {
        dirty = true;
      })
    : null;
  buildAvenueSign(root, roadLength, avenue);
  // Right-hand traffic: signs are on the right shoulder of the incoming lane,
  // facing drivers on the transverse streets before they enter the avenue.
  const approach = (
    x: number,
    side: 1 | -1,
    type: 'stop' | 'speed' | 'pedestrian',
    distance: number,
  ) => {
    const place = avenueApproachSign(x, avenue, side, distance);
    trafficSign(root, place.x, place.z, type, place.rotation);
  };
  for (const x of [-48, 0, 48]) {
    for (const side of [1, -1] as const) {
      approach(x, side, 'stop', 10.5);
      line(root, x + side * 1.95, 0.46, avenue + side * 10.5, 3.5, 0.035, 0.24, 0xf6efd8);
    }
  }
  approach(-48, 1, 'speed', 16.5);
  approach(48, -1, 'speed', 16.5);
  approach(0, 1, 'pedestrian', 16.5);
  approach(0, -1, 'pedestrian', 16.5);
  const roadCars = [
    { g: car(root, 0xf8c978), direction: 1, lane: avenue + 4.5, offset: 0 },
    { g: car(root, 0xf2eee0), direction: -1, lane: avenue - 4.5, offset: 63 },
    { g: car(root, 0x719f92), direction: -1, lane: frontRoad - 1.75, offset: 128 },
  ];
  const movingVehicles = [...taxis, ...emergencyVehicles];
  const vehicleGroups = new Map([
    ...taxis.map((t) => [t.id, taxiCar(root, t)] as const),
    ...emergencyVehicles.map((e) => [e.id, emergencyCar(root, e)] as const),
  ]);
  const outline = new THREE.Mesh(
    new THREE.RingGeometry(1, 1.07, 44),
    new THREE.MeshBasicMaterial({ color: 0xfde594, side: THREE.DoubleSide }),
  );
  outline.rotation.x = -Math.PI / 2;
  outline.scale.setScalar(13);
  outline.visible = false;
  outline.position.y = 0.7;
  root.add(outline);
  const before = sceneStats(root);
  const excluded = new Set<THREE.Object3D>([
    ...groups.values(),
    ...vehicleGroups.values(),
    ...(networkSign ? [networkSign.group] : []),
    outline,
  ]);
  batchStatic(root, excluded, 76);
  groups.forEach((g) => batchStatic(g, new Set(), 0));
  vehicleGroups.forEach((g) => batchStatic(g, new Set(), 0));
  const after = sceneStats(root);
  let night = false,
    filtered = new Set([...companies, ...movingVehicles].map((c) => c.id)),
    lastTime = performance.now(),
    lastRender = 0,
    lastShadow = -Infinity,
    shadowUpdates = 0,
    frames = 0,
    lastRenderCost = 0;
  const renderTimes: number[] = [];
  const diagnostic = new URLSearchParams(window.location.search).has('diagnostico');
  const resolution = new DynamicResolution();
  let baseRatio = 1,
    appliedRatio = 0;
  let mobile = isMobile(),
    lastWidth = 0,
    lastHeight = 0;
  const hidden = () => document.visibilityState === 'hidden';
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2(),
    anchor = new THREE.Vector3();
  function hit(x: number, y: number) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((x - r.left) / r.width) * 2 - 1, (-(y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    // Do not pick through an inactive building into another one behind it.
    const first = ray
      .intersectObjects(
        [
          ...groups.values(),
          ...[...vehicleGroups.values()].filter((g) => g.visible),
          ...(networkSign ? [networkSign.group] : []),
        ],
        true,
      )
      .find((h) => typeof h.object.userData.company === 'string');
    const id = first?.object.userData.company as string | undefined;
    return id && (id === networkSign?.id || id.startsWith('plot-') || filtered.has(id))
      ? id
      : undefined;
  }
  const orbitRadius = Math.max(295, Math.hypot(terrainWidth, depth) * 1.25);
  camera.far = orbitRadius * 3;
  camera.updateProjectionMatrix();
  let lastHover = 0;
  const controller = new StableCamera(
    camera,
    renderer.domElement,
    {
      onChange() {
        dirty = true;
        labelsDirty = true;
      },
      onPick(x, y) {
        const id = hit(x, y);
        if (id) onPick(id);
      },
      onHover(x, y) {
        const now = performance.now();
        if (now - lastHover > 70) {
          lastHover = now;
          renderer.domElement.style.cursor = hit(x, y) ? 'pointer' : 'grab';
        }
      },
    },
    createDevExpress ? [-westExtension / 2, cz] : cityBounds.center,
    orbitRadius,
  );
  function applyResolution() {
    const ratio = baseRatio * resolution.scale;
    if (!software && Math.abs(ratio - appliedRatio) > 0.025) {
      renderer.setPixelRatio(ratio);
      appliedRatio = ratio;
      renderer.setSize(lastWidth, lastHeight, false);
      dirty = true;
    }
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h || (w === lastWidth && h === lastHeight)) return;
    lastWidth = w;
    lastHeight = h;
    mobile = isMobile();
    baseRatio = pixelRatio(window.devicePixelRatio || 1, w, h, mobile);
    if (!software) {
      appliedRatio = baseRatio * resolution.scale;
      renderer.setPixelRatio(appliedRatio);
      renderer.setSize(w, h, false);
    } else renderer.setSize(w, h);
    const aspect = w / h;
    const v = Math.max(172, depth * 0.8 + 44, (Math.hypot(terrainWidth, depth) * 1.045) / aspect);
    camera.left = (-v * aspect) / 2;
    camera.right = (v * aspect) / 2;
    camera.top = v / 2;
    camera.bottom = -v / 2;
    camera.updateProjectionMatrix();
    dirty = true;
    labelsDirty = true;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  const clockStart = performance.now();
  const labelItems = [
    ...companies.map((c) => ({ id: c.id, position: c.position, height: c.labelHeight })),
    ...vacantPlots.map((p) => ({ id: p.id, position: p.position, height: 2.8 })),
    ...(networkSign
      ? [{ id: networkSign.id, position: networkSign.position, height: networkSign.height }]
      : []),
  ];
  function labels() {
    const r: Record<string, MapLabelPosition> = {};
    const w = lastWidth,
      h = lastHeight;
    for (const item of [
      ...labelItems,
      ...movingVehicles.map((t) => {
        const g = vehicleGroups.get(t.id)!;
        return {
          id: t.id,
          position: [g.position.x, g.position.z],
          height: 'kind' in t ? 4.85 : 3.9,
        };
      }),
    ]) {
      anchor.set(item.position[0], item.height, item.position[1]);
      anchor.project(camera);
      const x = ((anchor.x + 1) * w) / 2,
        y = ((1 - anchor.y) * h) / 2;
      r[item.id] = {
        x,
        y,
        visible: anchor.z < 1 && anchor.z > -1 && x >= 0 && x <= w && y >= 0 && y <= h,
        showName:
          item.id === networkSign?.id
            ? networkSign.showLabel(camera.zoom, mobile)
            : showMapLabel(item.id, camera.zoom, w, mobile),
        showPin:
          item.id === networkSign?.id
            ? !networkSign.showLabel(camera.zoom, mobile)
            : showMapPin(item.id, camera.zoom, mobile),
      };
    }
    onLabels(r);
  }
  const motionClock = new AnimationClock();
  let flying = false,
    expressRunning = false,
    animationsPaused = false,
    lastTaxiTick = -Infinity,
    lastTrafficTick = -Infinity;
  let viewCovered = false;
  const paint = (now: number) => {
    anim = 0;
    if (!active || hidden() || viewCovered) return;
    anim = requestAnimationFrame(paint);
    const moving = controller.moving,
      step = software ? (moving ? 33 : 83) : moving ? (mobile ? 22 : 16) : mobile ? 50 : 33;
    if (now - lastRender < step - 1 && !dirty) return;
    const adSeconds = (now - clockStart) / 1000;
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    const seconds = motionClock.advance(dt, animationsPaused);
    const moved = controller.update(dt);
    if (!dirty && !moved && now - lastRender < step - 1) return;
    for (const board of boards) if (board(adSeconds)) dirty = true;
    if (aircraft && aircraft.update(seconds, animationsPaused)) dirty = true;
    const visible = aircraft?.visible() ?? false;
    if (visible !== flying) {
      flying = visible;
      onFlightChange(flying);
    }
    // Static camera still shows moving cars, but at a power-conscious cadence.
    let ambientMoving = false;
    if (railway?.update(seconds, animationsPaused)) ambientMoving = true;
    const running = railway?.running() ?? false;
    if (running !== expressRunning) {
      expressRunning = running;
      onExpressChange(running);
    }
    if (
      roadCars.length &&
      (lastTrafficTick === -Infinity ||
        (!animationsPaused && now - lastTrafficTick >= (software ? 180 : 0)))
    ) {
      roadCars.forEach((c) => {
        const k = ((c.offset + seconds * 3.5) % 194) - 97;
        c.g.position.set(c.direction * k, 0.43, c.lane);
        c.g.rotation.y = (c.direction * Math.PI) / 2;
      });
      lastTrafficTick = now;
      ambientMoving = true;
    }
    // Keep interactive vehicles moving even with the software fallback, at a reduced cadence.
    if (
      movingVehicles.length &&
      (lastTaxiTick === -Infinity ||
        (!animationsPaused && now - lastTaxiTick >= (software ? 220 : 0)))
    ) {
      for (const t of movingVehicles) {
        const pose = taxiPose(seconds, t, cityBounds),
          g = vehicleGroups.get(t.id)!;
        g.position.set(pose.x, 0.43, pose.z);
        g.rotation.y = pose.rotation;
      }
      lastTaxiTick = now;
      if (movingVehicles.some((t) => filtered.has(t.id))) {
        dirty = true;
        labelsDirty = true;
        ambientMoving = true;
      }
    }
    if (!dirty && !moved && !ambientMoving) return;
    if (
      !software &&
      resolution.update(now, Math.max(lastRenderCost, moved ? Math.min(dt * 1000, 100) : 0), moving)
    )
      applyResolution();
    if (
      renderer instanceof THREE.WebGLRenderer &&
      (shadowDirty || (ambientMoving && now - lastShadow > (mobile ? 180 : 125)))
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
      shadowDirty = false;
      shadowUpdates++;
    }
    const started = performance.now();
    renderer.render(scene, camera);
    lastRenderCost = performance.now() - started;
    frames++;
    if (diagnostic) {
      renderTimes.push(lastRenderCost);
      if (renderTimes.length > 180) renderTimes.shift();
    }
    if (moved || labelsDirty || lastRender === 0) {
      labels();
      labelsDirty = false;
    }
    lastRender = now;
    dirty = false;
  };
  const visibility = () => {
    if (hidden() || viewCovered) {
      if (anim) cancelAnimationFrame(anim);
      anim = 0;
    } else if (active && !anim) {
      lastTime = performance.now();
      dirty = true;
      labelsDirty = true;
      anim = requestAnimationFrame(paint);
    }
  };
  document.addEventListener('visibilitychange', visibility);
  visibility();
  function setNight(v: boolean) {
    night = v;
    railway?.setNight(v);
    networkSign?.setNight(v);
    const bg = v ? 0x152f3d : 0xcbded3;
    scene.background = new THREE.Color(bg);
    (scene.fog as THREE.Fog).color.set(bg);
    hemi.intensity = v ? 0.55 : 2.1;
    hemi.color.set(v ? 0x89b5da : 0xf9ffe9);
    sun.intensity = v ? 0.26 : 3;
    sun.color.set(v ? 0x8eacd7 : 0xfff0d0);
    fill.intensity = v ? 0.83 : 0.68;
    if (renderer instanceof SoftwareRenderer) renderer.setNight(v);
    else renderer.toneMappingExposure = v ? 1.28 : 1.24;
    litMaterials.forEach((m) => (m.emissiveIntensity = v ? 1.65 : 0.05));
    lampHead.emissiveIntensity = v ? 3.6 : 0.04;
    streetGlows.forEach((m) => (m.visible = v));
    signBoards.forEach((m) => (m.emissiveIntensity = v ? 0.75 : 0.03));
    dirty = true;
    shadowDirty = true;
  }
  const location = (id: string) =>
    companies.find((c) => c.id === id) || vacantPlots.find((p) => p.id === id);
  return {
    requestExpress: railway
      ? () => {
          const result = railway.request(motionClock.seconds);
          dirty = true;
          return result;
        }
      : undefined,
    requestFlight() {
      if (!aircraft) return 'unavailable';
      animationsPaused = false;
      const result = aircraft.request(motionClock.seconds);
      dirty = true;
      return result;
    },
    setViewCovered(covered) {
      viewCovered = covered;
      visibility();
    },
    setAnimationsPaused(v) {
      animationsPaused = v;
      lastTime = performance.now();
      dirty = true;
      labelsDirty = true;
    },
    zoom(delta) {
      controller.zoom(delta);
    },
    rotate(delta) {
      controller.rotate(delta);
    },
    reset() {
      controller.reset();
    },
    focus(id) {
      const c = location(id);
      if (id === networkSign?.id)
        controller.focus(networkSign.position[0], networkSign.position[1], 2.2);
      else if (c)
        controller.focus(c.position[0], c.position[1], id.startsWith('plot-') ? 1.5 : 3.5);
      else if (vehicleGroups.has(id)) {
        const g = vehicleGroups.get(id)!;
        controller.focus(g.position.x, g.position.z, 2.0);
      }
    },
    setNight,
    refreshLabels() {
      labelsDirty = true;
      dirty = true;
    },
    filter(ids) {
      const next = new Set(ids);
      if (next.size === filtered.size && [...next].every((id) => filtered.has(id))) return;
      filtered = next;
      vehicleGroups.forEach((g, id) => {
        g.visible = filtered.has(id);
      });
      groups.forEach((g, id) => {
        if (id.startsWith('plot-')) return;
        const show = filtered.has(id);
        g.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const orig = o.userData.original as THREE.Material | undefined;
            if (!orig) o.userData.original = o.material;
            const original = o.userData.original as THREE.Material;
            if (!show) {
              if (!o.userData.dim) {
                const clone = original.clone() as THREE.MeshStandardMaterial;
                clone.color?.lerp(new THREE.Color(0x6a8075), 0.78).multiplyScalar(0.62);
                clone.emissiveIntensity = 0;
                clone.emissiveMap = null;
                clone.transparent = false;
                clone.opacity = 1;
                clone.depthWrite = true;
                clone.map = null;
                o.userData.dim = clone;
              }
              o.material = o.userData.dim;
            } else o.material = original;
          }
        });
      });
      dirty = true;
      labelsDirty = true;
    },
    select(id) {
      const c = id ? location(id) : undefined;
      outline.visible = !!c;
      if (c) outline.position.set(c.position[0], 0.72, c.position[1]);
      dirty = true;
    },
    diagnostics() {
      const ordered = [...renderTimes].sort((a, b) => a - b);
      return {
        renderer: software ? 'Canvas' : 'WebGL2',
        before,
        after,
        drawCalls: renderer instanceof THREE.WebGLRenderer ? renderer.info.render.calls : undefined,
        renderMs: lastRenderCost,
        p95Ms: ordered[Math.max(0, Math.ceil(ordered.length * 0.95) - 1)] || 0,
        frames,
        pixelWidth: renderer.domElement.width,
        pixelHeight: renderer.domElement.height,
        quality: resolution.scale,
        shadowUpdates,
      };
    },
    dispose() {
      active = false;
      cancelAnimationFrame(anim);
      document.removeEventListener('visibilitychange', visibility);
      ro.disconnect();
      controller.dispose();
      railway?.dispose();
      networkSign?.dispose();
      renderer.dispose();
      if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement);
    },
  };
}
