import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cityBounds } from '../src/data.ts';
import {
  createExpressRailway,
  expressPose,
  expressSectionAlpha,
  expressRoute,
  ExpressSchedule,
  EXPRESS_WEST_EXTENSION,
  EXPRESS_IDLE_SECONDS,
} from '../src/dev/express-train.ts';
import {
  compileExpressConfig,
  educationSlideIndex,
  expressConfig,
} from '../src/dev/express-config.ts';

const route = expressRoute(cityBounds);
const cycle = route.travel + EXPRESS_IDLE_SECONDS;
assert.ok(route.x < -cityBounds.halfWidth);
assert.ok(route.x > -cityBounds.halfWidth - EXPRESS_WEST_EXTENSION);
assert.equal(createExpressRailway.westExtension, EXPRESS_WEST_EXTENSION);
assert.equal(EXPRESS_IDLE_SECONDS, 60);
assert.ok(route.start >= cityBounds.center[1] - cityBounds.depth / 2 + 6);
assert.ok(route.end <= cityBounds.center[1] + cityBounds.depth / 2 - 6);
assert.equal(expressPose(0, route).z, route.max);
assert.equal(expressPose(0, route).direction, -1);
assert.equal(expressPose(0, route).alpha, 0);
assert.equal(expressPose(route.travel / 2, route).alpha, 1);
assert.equal(expressPose(route.travel, route).z, route.min);
assert.equal(expressPose(route.travel, route).alpha, 0);
assert.equal(expressPose(route.travel + 59.99, route).active, false);
assert.equal(expressPose(cycle, route).z, route.max);
assert.equal(expressPose(cycle, route).active, true);
let previous = route.max;
for (let t = 0.05; t < route.travel; t += 0.05) {
  const next = expressPose(t, route);
  assert.equal(next.x, route.x);
  assert.ok(next.z >= route.min && next.z <= route.max);
  assert.ok(next.z <= previous && previous - next.z < 1);
  assert.ok(next.alpha >= 0 && next.alpha <= 1);
  previous = next.z;
}
assert.ok(expressPose(0.5, route).alpha < expressPose(2, route).alpha);
assert.ok(
  expressPose(route.travel - 0.5, route).alpha < expressPose(route.travel - 2, route).alpha,
);

const schedule = new ExpressSchedule(route);
assert.equal(schedule.request(2), 'already-running');
assert.equal(schedule.request(route.travel + 5), 'started');
assert.equal(schedule.phase(route.travel + 5).alpha, 0);
assert.equal(schedule.phase(route.travel + 6).active, true);
assert.equal(schedule.request(route.travel + 6), 'already-running');
assert.equal(schedule.phase(route.travel + 5 + cycle - 0.01).active, false);
assert.equal(schedule.phase(route.travel + 5 + cycle + 0.01).active, true);

// Each railway section reveals and departs in front-to-back order.
assert.equal(expressSectionAlpha(0, route, 0), 0);
assert.ok(expressSectionAlpha(1.5, route, 0) > expressSectionAlpha(1.5, route, 3));
assert.equal(expressSectionAlpha(route.travel / 2, route, 3), 1);
assert.ok(
  expressSectionAlpha(route.travel - 1.5, route, 0) <
    expressSectionAlpha(route.travel - 1.5, route, 3),
);
assert.equal(expressSectionAlpha(route.travel, route, 3), 0);
const root = new THREE.Group();
const express = createExpressRailway(root, cityBounds);
const train = root.getObjectByName('EXPRESSO_CONHECIMENTO_DEV');
const track = root.getObjectByName('EXPRESSO_FERROVIA_DEV');
const board = root.getObjectByName('EXPRESSO_EDUCACAO_DEV');
assert.ok(train && track && board);
const settings = expressConfig.educationBillboard;
assert.equal(board.userData.billboardId, settings.id);
assert.equal(board.position.x, -cityBounds.halfWidth + settings.offsetX);
assert.equal(board.position.z, cityBounds.backRoad + settings.offsetZ);
assert.equal(board.rotation.y, THREE.MathUtils.degToRad(settings.rotationDeg));
assert.ok(settings.slides.length >= 2);
assert.deepEqual([settings.offsetX, settings.offsetZ, settings.rotationDeg], [6.5, 30, 68]);
assert.ok(express.blocksDecoration(board.position.x, board.position.z, 2));
assert.equal(express.blocksDecoration(0, 0, 2), false);
assert.equal(educationSlideIndex(0, settings), 0);
assert.equal(educationSlideIndex(settings.intervalSeconds - 0.01, settings), 0);
assert.equal(educationSlideIndex(settings.intervalSeconds, settings), 1);
assert.equal(educationSlideIndex(settings.intervalSeconds * settings.slides.length, settings), 0);
assert.ok(Math.abs(train.rotation.y - Math.PI) < 0.0001);
const trackBounds = new THREE.Box3().setFromObject(track);
const boardBounds = new THREE.Box3().setFromObject(board);
const westEdge = -cityBounds.halfWidth - EXPRESS_WEST_EXTENSION;
assert.ok(trackBounds.min.x - westEdge > 1 && trackBounds.min.x - westEdge < 3);
assert.ok(boardBounds.min.x > trackBounds.max.x + 0.5);
assert.ok(boardBounds.max.x < -cityBounds.roadLength / 2);
assert.ok(boardBounds.min.z > route.start && boardBounds.max.z < route.end);

const smoke = train.getObjectByName('EXPRESSO_SMOKE_DEV');
assert.ok(smoke);
// The train is outside the visible rail only while dissolving, one section at a time.
assert.ok(route.max > route.end && route.min < route.start);
for (let section = 0; section < 4; section++) {
  assert.equal(expressSectionAlpha(0, route, section), 0);
  assert.equal(expressSectionAlpha(route.travel, route, section), 0);
}
for (let t = 0.25; t < route.travel; t += 0.25) {
  express.update(t, false);
  root.updateMatrixWorld(true);
  for (let section = 0; section < 4; section++) {
    const part = train.children[section];
    const box = new THREE.Box3().setFromObject(part);
    assert.ok(box.min.x > westEdge);
    assert.ok(box.max.x < boardBounds.min.x);
    const alpha = expressSectionAlpha(t, route, section);
    if (alpha >= 0.999) {
      assert.ok(box.min.z >= route.start - 2.1);
      assert.ok(box.max.z <= route.end + 0.5);
    }
    if (part.visible) {
      assert.ok(box.min.z < route.end + 1.6 && box.max.z > route.start - 1.6);
    }
  }
}
// The engine is already visible near the very first sleepers, and stays solid almost to the far end.
const nearEntry = (route.max - (route.end + 8.65 - 3)) / 4.4;
const justBeforeExit = (route.max - (route.start + 8.65 + 3)) / 4.4;
const justAfterExit = (route.max - (route.start + 8.65 - 3)) / 4.4;
assert.ok(expressSectionAlpha(nearEntry, route, 0) > 0);
assert.equal(expressSectionAlpha(justBeforeExit, route, 0), 1);
assert.ok(expressSectionAlpha(justAfterExit, route, 0) < 1);
express.update(route.travel, false);
assert.equal(train.visible, false);
express.update(0, false);
express.update(2, false);
assert.equal(train.visible, true);
assert.equal(train.children[0].visible, true);
assert.equal(train.children[3].visible, false);
const initial = express.position();
express.update(4, false);
assert.ok(express.position().z < initial.z);
const paused = express.position();
express.update(4, true);
assert.deepEqual(express.position(), paused);
express.update(route.travel + 1, false);
assert.equal(train.visible, false);
assert.equal(track.visible, true);
assert.equal(board.visible, true);
assert.equal(express.running(), false);
assert.equal(express.request(route.travel + 2), 'started');
assert.equal(express.running(), true);
express.update(route.travel + 4, false);
assert.equal(train.visible, true);
assert.equal(express.request(route.travel + 4), 'already-running');
express.setNight(true);
express.setNight(false);
express.dispose();
assert.equal(root.children.length, 0);
// Configuration must actually drive the model, not just the default JSON.
const custom = compileExpressConfig({
  educationBillboard: {
    ...settings,
    id: 'escola-teste',
    offsetX: 4,
    offsetZ: 48,
    rotationDeg: -90,
    intervalSeconds: 2,
    slides: [{ text: 'ESCOLA TESTE', color: '#123456' }, { text: 'INFORMAÇÕES' }],
  },
}).educationBillboard;
assert.equal(custom.slides[1].subtitle, '');
assert.equal(custom.slides[1].color, '#245747');
assert.equal(educationSlideIndex(1.99, custom), 0);
assert.equal(educationSlideIndex(2, custom), 1);
assert.equal(educationSlideIndex(4, custom), 0);
const customRoot = new THREE.Group();
const customExpress = createExpressRailway(customRoot, cityBounds, custom);
const customBoard = customRoot.getObjectByName('EXPRESSO_EDUCACAO_DEV');
assert.equal(customBoard.userData.billboardId, custom.id);
assert.equal(customBoard.position.x, -cityBounds.halfWidth + 4);
assert.equal(customBoard.position.z, cityBounds.backRoad + 48);
assert.equal(customBoard.rotation.y, -Math.PI / 2);
// In Node there is no canvas; the panel's fallback material uses the configured color.
const panel = customBoard.children.find((obj) => obj.material?.emissive?.getHex() === 0xffffff);
assert.ok(panel);
assert.equal(panel.material.color.getHexString(), '123456');
customExpress.update(2, false);
assert.equal(panel.material.color.getHexString(), '245747');
customExpress.setNight(true);
assert.equal(panel.material.emissiveIntensity, 0.8);
customExpress.dispose();
assert.equal(customRoot.children.length, 0);

const disabled = compileExpressConfig({
  educationBillboard: { ...settings, enabled: false, slides: [] },
}).educationBillboard;
const disabledRoot = new THREE.Group();
const disabledExpress = createExpressRailway(disabledRoot, cityBounds, disabled);
assert.equal(disabledRoot.getObjectByName('EXPRESSO_EDUCACAO_DEV'), undefined);
assert.ok(disabledRoot.getObjectByName('EXPRESSO_CONHECIMENTO_DEV'));
assert.equal(educationSlideIndex(0, disabled), -1);
disabledExpress.update(2, false);
disabledExpress.setNight(true);
disabledExpress.dispose();
assert.equal(disabledRoot.children.length, 0);
for (const invalid of [
  { intervalSeconds: 0 },
  { enabled: 'true' },
  { rotationDeg: 361 },
  { offsetX: Infinity },
  { slides: [] },
  { slides: [{ text: '  ' }] },
  { slides: [{ text: 'ESCOLA', color: 'red' }] },
]) {
  assert.throws(
    () => compileExpressConfig({ educationBillboard: { ...settings, ...invalid } }),
    /express-dev.json/,
  );
}
assert.throws(
  () => createExpressRailway(new THREE.Group(), cityBounds, { ...settings, offsetX: 0 }),
  /entre os trilhos e o asfalto/,
);
assert.throws(
  () => createExpressRailway(new THREE.Group(), cityBounds, { ...settings, offsetZ: -100 }),
  /entre os trilhos e o asfalto/,
);

console.log(
  'PASS: configurable dev-only educational billboard, narrow railway, free clearance, independent school billboard, fade, 60-second break, manual activation and production isolation.',
);
