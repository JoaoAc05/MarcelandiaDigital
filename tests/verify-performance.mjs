import assert from 'node:assert/strict';
import * as THREE from 'three';
import { batchStatic, sceneStats, pixelRatio, DynamicResolution } from '../src/optimization.ts';
import {
  analyticsEnabled,
  readConsent,
  eventParameters,
  sanitizedLocation,
} from '../src/analytics-policy.ts';

const parent = new THREE.Group();
parent.position.set(3, 0, 2);
const material = new THREE.MeshStandardMaterial({ color: 0x336699 });
const glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4 });
function add(x, mat = material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  mesh.position.set(x, 0, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const a = add(2),
  b = add(4),
  transparent = add(6, glass),
  dynamic = add(8);
dynamic.userData.dynamic = true;
const before = sceneStats(parent);
const merged = batchStatic(parent, new Set(), 0);
const after = sceneStats(parent);
assert.equal(merged.merged, 1);
assert.equal(after.meshes, before.meshes - 1);
assert.equal(after.triangles, before.triangles);
assert.equal(transparent.parent, parent);
assert.equal(dynamic.parent, parent);
assert.equal(a.parent, null);
assert.equal(b.parent, null);
const groupMesh = parent.children.find((o) => o !== transparent && o !== dynamic);
assert.equal(groupMesh.material, material);
assert.equal(groupMesh.castShadow, true);
assert.equal(groupMesh.receiveShadow, true);
parent.updateMatrixWorld(true);
const ray = new THREE.Raycaster(new THREE.Vector3(5, 3, 2), new THREE.Vector3(0, -1, 0));
assert.ok(ray.intersectObject(groupMesh).length > 0, 'merged building remains raycastable');
assert.ok(pixelRatio(3, 390, 844, true) <= 1.65);
assert.ok(pixelRatio(3, 844, 390, true) <= 1.65);
const quality = new DynamicResolution();
for (let i = 0; i < 9; i++) quality.update(i * 32, 35, true);
assert.ok(quality.scale < 1);
quality.update(340, 16, false);
assert.equal(quality.scale, 1);
const hosts = ['marcelandiadigital.com.br', 'www.marcelandiadigital.com.br'];
assert.equal(analyticsEnabled('G-EXAMPLE1234', hosts[0], hosts), true);
assert.equal(analyticsEnabled('G-EXAMPLE1234', hosts[1], hosts), true);
assert.equal(analyticsEnabled('G-EXAMPLE1234', 'localhost', hosts), false);
assert.equal(analyticsEnabled('', hosts[0], hosts), false);
assert.equal(readConsent(null), 'unset');
assert.equal(readConsent('granted'), 'granted');
assert.equal(readConsent('denied'), 'denied');
assert.deepEqual(
  eventParameters('company_view', {
    company_id: 'doce-sabor',
    sector_id: 'alimentacao',
    selection_source: 'map',
    email: 'a@b.com',
    search: 'private',
  }),
  { company_id: 'doce-sabor', sector_id: 'alimentacao', selection_source: 'map' },
);
assert.deepEqual(eventParameters('company_view', { company_id: 'personal email@example.com' }), {});
assert.deepEqual(eventParameters('city_ready', { renderer: 'Canvas', load_ms: 123.4 }), {
  renderer: 'Canvas',
  load_ms: 123,
});
assert.equal(
  sanitizedLocation(
    'https://marcelandiadigital.com.br/?utm_source=instagram&contact=a%40b.com#secret',
  ),
  'https://marcelandiadigital.com.br/?utm_source=instagram',
);
assert.deepEqual(
  eventParameters('public_service_view', {
    service_id: 'prefeitura',
    selection_source: 'map',
    company_id: 'prefeitura',
  }),
  { service_id: 'prefeitura', selection_source: 'map' },
);
assert.deepEqual(
  eventParameters('airplane_request', { request_result: 'started', company_id: 'orcontec' }),
  { request_result: 'started' },
);
assert.deepEqual(
  eventParameters('company_whatsapp_click', {
    company_id: 'doce',
    sector_id: 'alimentacao',
    phone: '5566996124820',
  }),
  { company_id: 'doce', sector_id: 'alimentacao' },
);
assert.deepEqual(
  eventParameters('taxi_whatsapp_click', {
    taxi_id: 'taxi-maicom',
    phone: '5566996018815',
    name: 'Maicom Fernandes',
  }),
  { taxi_id: 'taxi-maicom' },
);
assert.deepEqual(
  eventParameters('taxi_view', {
    taxi_id: 'taxi-maicom',
    selection_source: 'catalog',
    name: 'Nome',
  }),
  { taxi_id: 'taxi-maicom', selection_source: 'catalog' },
);
console.log('Performance, geometry, picking, resolution and analytics policy tests passed.');
