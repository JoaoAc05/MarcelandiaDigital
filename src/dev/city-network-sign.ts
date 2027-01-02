import * as THREE from "three";
import "./city-network.css";

import raw from "../../config/city-network-dev.json" with { type: "json" };
import {
  networkExitFootprint,
  networkExitStyle,
  networkSignPosition,
  NETWORK_EXIT_ROTATION,
  showNetworkExitLabel,
  type NetworkSignBounds,
} from "./city-network-sign-policy.ts";
export type NetworkSign = {
  id: string;
  group: THREE.Group;
  position: [number, number];
  height: number;
  showLabel: (zoom: number, mobile: boolean) => boolean;
  blocksDecoration: (x: number, z: number, radius: number) => boolean;
  setNight: (v: boolean) => void;
  dispose: () => void;
};
export type NetworkSignFactory = (
  parent: THREE.Object3D,
  bounds: NetworkSignBounds,
) => NetworkSign;
export const NETWORK_EXIT_ID = "network-exit-dev";

/** Two local-only exit models, both in the western green shoulder. */
export function createNetworkSign(
  parent: THREE.Object3D,
  bounds: NetworkSignBounds,
): NetworkSign {
  const [x, z] = networkSignPosition(bounds);
  const style = networkExitStyle(raw.exitStyle);
  const [halfX, halfZ] = networkExitFootprint(style);
  const g = new THREE.Group();
  g.name = "CITY_NETWORK_EXIT_DEV";
  g.position.set(x, 0.36, z);
  g.rotation.y = NETWORK_EXIT_ROTATION;
  parent.add(g);
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  function block(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
  ) {
    const geometry = new THREE.BoxGeometry(w, h, d),
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    materials.push(material);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }
  const illuminated: THREE.MeshStandardMaterial[] = [];
  const textures: THREE.Texture[] = [];
  let height = 6.95;
  function model(
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    metalness = 0,
    emissive = false,
  ) {
    geometries.push(geometry);
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: metalness ? 0.38 : 0.8,
      metalness,
      emissive: emissive ? color : 0x000000,
      emissiveIntensity: emissive ? 0.1 : 0,
    });
    materials.push(material);
    if (emissive) illuminated.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }
  if (style === "monument") {
    // Low, round stone plinth, accent ring and a sculptural map pin framing a globe.
    model(
      new THREE.CylinderGeometry(3.75, 3.75, 0.24, 32),
      0xd3d0bd,
      0,
      0.12,
      0,
    );
    model(
      new THREE.CylinderGeometry(2.95, 3.25, 0.65, 32),
      0x858f87,
      0,
      0.53,
      0,
    );
    model(
      new THREE.CylinderGeometry(2.85, 2.85, 0.16, 32),
      0xe5d5ab,
      0,
      0.94,
      0,
    );
    model(
      new THREE.CylinderGeometry(2.35, 2.6, 0.55, 32),
      0x254d42,
      0,
      1.29,
      0,
      0.15,
    );
    const pin = new THREE.Shape();
    pin.moveTo(0, 0);
    pin.bezierCurveTo(-0.95, 2.0, -3.15, 3.95, -3.15, 5.55);
    pin.bezierCurveTo(-3.15, 9.7, 3.15, 9.7, 3.15, 5.55);
    pin.bezierCurveTo(3.15, 3.95, 0.95, 2.0, 0, 0);
    const opening = new THREE.Path();
    opening.absarc(0, 5.7, 2.13, 0, Math.PI * 2, true);
    pin.holes.push(opening);
    const pinGeo = new THREE.ExtrudeGeometry(pin, {
      depth: 0.8,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 2,
      curveSegments: 20,
    });
    model(pinGeo, 0x24644c, 0, 1.5, -0.4, 0.18);
    const globeY = 7.2;
    model(
      new THREE.SphereGeometry(1.79, 24, 16),
      0x325e72,
      0,
      globeY,
      0,
      0.16,
      true,
    );
    const wireColor = 0xe0c88a;
    // Latitude hoops follow the sphere and longitude hoops are rotated about Y.
    for (const dy of [-0.88, 0, 0.88]) {
      const ring = model(
        new THREE.TorusGeometry(Math.sqrt(1.82 ** 2 - dy ** 2), 0.055, 6, 32),
        wireColor,
        0,
        globeY + dy,
        0,
        0.36,
        true,
      );
      ring.rotation.x = Math.PI / 2;
    }
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const ring = model(
        new THREE.TorusGeometry(1.82, 0.055, 6, 32),
        wireColor,
        0,
        globeY,
        0,
        0.36,
        true,
      );
      ring.rotation.y = a;
    }
    // Two inset lights make the landmark recognizable at night without a billboard.
    for (const a of [0, Math.PI]) {
      const light = model(
        new THREE.CylinderGeometry(0.27, 0.27, 0.09, 12),
        0xfbe8a1,
        Math.sin(a) * 2.45,
        1.0,
        Math.cos(a) * 2.45,
        0.1,
        true,
      );
      light.castShadow = false;
    }
    height = 10.5;
  } else {
    for (const xx of [-3.25, 3.25]) {
      block(0.8, 0.22, 0.95, xx, 0.12, 0, 0xd3d1be);
      block(0.24, 5.0, 0.25, xx, 2.55, 0, 0x9fa8a5);
    }
    block(8.8, 3.5, 0.34, 0, 4.72, 0, 0x284c37);
    block(7.2, 1.1, 0.25, 0, 2.23, 0, 0xdbcfa6);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 408;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#245334";
    ctx.fillRect(0, 0, 1024, 408);
    ctx.strokeStyle = "#f3e9cc";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(13, 13, 998, 382, 34);
    ctx.stroke();
    ctx.fillStyle = "#f6eed7";
    ctx.font = "800 100px Arial";
    ctx.textAlign = "center";
    ctx.fillText("OUTRAS", 580, 125);
    ctx.fillText("CIDADES", 580, 237);
    ctx.strokeStyle = "#f6eed7";
    ctx.lineWidth = 19;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(98, 114);
    ctx.lineTo(98, 221);
    ctx.lineTo(178, 195);
    ctx.lineTo(244, 221);
    ctx.lineTo(244, 114);
    ctx.lineTo(178, 140);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(171, 97, 37, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#245334";
    ctx.beginPath();
    ctx.arc(171, 97, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f6eed7";
    ctx.beginPath();
    ctx.moveTo(185, 321);
    ctx.lineTo(280, 268);
    ctx.lineTo(280, 301);
    ctx.lineTo(827, 301);
    ctx.lineTo(827, 341);
    ctx.lineTo(280, 341);
    ctx.lineTo(280, 374);
    ctx.closePath();
    ctx.fill();
    const lower = document.createElement("canvas");
    lower.width = 768;
    lower.height = 120;
    const lc = lower.getContext("2d")!;
    lc.fillStyle = "#f3e9cc";
    lc.fillRect(0, 0, 768, 120);
    lc.fillStyle = "#254a33";
    lc.textAlign = "center";
    lc.font = "700 54px Arial";
    lc.fillText("Explorar Mato Grosso", 384, 79);
    textures.push(
      new THREE.CanvasTexture(canvas),
      new THREE.CanvasTexture(lower),
    );
    textures.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    });
    for (const [i, [w, h, y, d]] of [
      [8.55, 3.39, 4.72, 0.19],
      [7.05, 1.0, 2.23, 0.15],
    ].entries()) {
      const geometry = new THREE.PlaneGeometry(w, h);
      geometries.push(geometry);
      const material = new THREE.MeshStandardMaterial({
        map: textures[i],
        emissive: 0xffffff,
        emissiveMap: textures[i],
        emissiveIntensity: 0.15,
        roughness: 0.85,
      });
      materials.push(material);
      illuminated.push(material);
      // Front and back remain readable while orbiting the city.
      for (const side of [1, -1]) {
        const face = new THREE.Mesh(geometry, material);
        face.position.set(0, y, d * side);
        face.rotation.y = side < 0 ? Math.PI : 0;
        g.add(face);
      }
    }
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.company = NETWORK_EXIT_ID;
  });
  return {
    id: NETWORK_EXIT_ID,
    group: g,
    position: [x, z],
    height,
    showLabel: showNetworkExitLabel,
    blocksDecoration: (px, pz, r) =>
      Math.abs(px - x) < halfX + r && Math.abs(pz - z) < halfZ + r,
    setNight: (v) =>
      illuminated.forEach((m) => (m.emissiveIntensity = v ? 0.85 : 0.15)),
    dispose() {
      geometries.forEach((o) => o.dispose());
      materials.forEach((o) => o.dispose());
      textures.forEach((t) => t.dispose());
      g.removeFromParent();
    },
  };
}
