import assert from 'node:assert/strict';
import {
  AnimationClock,
  isNightAt,
  showMapLabel,
  showMapPin,
  DETAIL_LABEL_ZOOM,
  NAVIGATION_IDLE_MS,
  toggleSector,
  sectorIncludes,
  showCompactPin,
  allowMobileNames,
  MOBILE_LABEL_ZOOM,
  placeMapMarker,
  overlaps,
} from '../src/experience-policy.ts';
import { emergencyVehicles, emergencyPhoneHref, PUBLIC_SECTOR } from '../src/emergency.ts';
import { FlightSchedule, taxiPose } from '../src/city-config.ts';
import {
  config,
  taxis,
  cityBounds,
  taxiContact,
  commercialCompanies,
  publicServices,
} from '../src/data.ts';

const time = (h, m = 0) => new Date(2026, 11, 28, h, m);
assert.equal(isNightAt(time(0)), true);
assert.equal(isNightAt(time(5, 59)), true);
assert.equal(isNightAt(time(6)), false);
assert.equal(isNightAt(time(17, 59)), false);
assert.equal(isNightAt(time(18)), true);
assert.equal(isNightAt(time(23, 59)), true);

for (const mobile of [false, true]) {
  const width = mobile ? 390 : 1200;
  assert.equal(showMapLabel('orcontec', 1, width, mobile), !mobile);
  assert.equal(showMapLabel('orcontec', 1.79, width, mobile), !mobile);
  assert.equal(showMapLabel('orcontec', 1.8, width, mobile), !mobile);
  assert.equal(showMapLabel('orcontec', MOBILE_LABEL_ZOOM - 0.01, width, mobile), !mobile);
  assert.equal(showMapLabel('orcontec', MOBILE_LABEL_ZOOM, width, mobile), true);
  assert.equal(showMapLabel('prefeitura', MOBILE_LABEL_ZOOM - 0.01, width, mobile), !mobile);
  assert.equal(showMapLabel('prefeitura', MOBILE_LABEL_ZOOM, width, mobile), true);
  assert.equal(showMapLabel('taxi-maicom', 1, width, mobile), false);
  assert.equal(showMapLabel('taxi-maicom', 2.22, width, mobile), !mobile);
  assert.equal(showMapLabel('taxi-maicom', MOBILE_LABEL_ZOOM, width, mobile), true);
  assert.equal(showMapLabel('prefeitura', 1, width, mobile), !mobile);
}

// Filtering is reversible in both directories and the mobile dock.
assert.equal(NAVIGATION_IDLE_MS, 6500);
assert.equal(toggleSector('all', 'contabil'), 'contabil');
assert.equal(toggleSector('contabil', 'contabil'), 'all');
assert.equal(toggleSector('contabil', 'tintas'), 'tintas');
assert.equal(toggleSector('tintas', 'all'), 'all');
assert.equal(toggleSector('all', 'all'), 'all');
for (const c of commercialCompanies) {
  assert.equal(sectorIncludes('all', c.sector), true);
  assert.equal(sectorIncludes(c.sector, c.sector), true);
  assert.equal(sectorIncludes('taxis', c.sector), false);
  assert.equal(showCompactPin(c.id, c.sector, true), true);
  assert.equal(showCompactPin(c.id, 'all', true), false);
  assert.equal(showCompactPin(c.id, 'all', true, true), true);
  assert.equal(showCompactPin(c.id, 'all', false, true), false);
  assert.equal(showCompactPin(c.id, c.sector, false), false);
}
for (const service of publicServices) {
  assert.equal(sectorIncludes('all', service.sector, true), true);
  assert.equal(showCompactPin(service.id, 'all', true, true), true);
  assert.equal(showCompactPin(service.id, 'all', false, true), false);
  for (const sector of commercialCompanies.map((c) => c.sector)) {
    assert.equal(sectorIncludes(sector, service.sector, true), false);
  }
  assert.equal(sectorIncludes(service.sector, service.sector, true), true);
}
assert.equal(showCompactPin('taxi-maicom', 'taxis', true), true);
assert.equal(sectorIncludes(PUBLIC_SECTOR, 'contabilidade'), false);
assert.equal(sectorIncludes(PUBLIC_SECTOR, 'taxis'), false);
assert.deepEqual(
  emergencyVehicles.map((e) => emergencyPhoneHref(e)),
  ['tel:192', 'tel:190', 'tel:193'],
);
for (const e of emergencyVehicles) {
  assert.equal(showMapPin(e.id, 1, false), false);
  assert.equal(showMapPin(e.id, DETAIL_LABEL_ZOOM - 0.01, false), false);
  assert.equal(showMapPin(e.id, DETAIL_LABEL_ZOOM, false), true);
  assert.equal(showMapPin(e.id, 1, true), true);
  assert.equal(showMapLabel(e.id, 8, 390, true), false);
  assert.equal(showMapLabel(e.id, 8, 1200, false), false);
  assert.equal(showCompactPin(e.id, 'all', true, false), true);
  assert.equal(showCompactPin(e.id, PUBLIC_SECTOR, true, true), true);
  assert.equal(showCompactPin(e.id, 'taxis', false, false), false);
  assert.equal(sectorIncludes(PUBLIC_SECTOR, PUBLIC_SECTOR, true), true);
}
assert.equal(publicServices[0].id, 'hospital-municipal');
assert.equal(publicServices[0].lot, 'D02');
assert.equal(publicServices.find((c) => c.id === 'aguas-marcelandia').lot, 'D03');
assert.equal(showCompactPin('plot-A01', 'tintas', true), false);
assert.equal(showCompactPin('plot-A01', 'all', true, true), false);
assert.equal(allowMobileNames(true, 4), true);
assert.equal(allowMobileNames(true, 5), false);
assert.equal(allowMobileNames(false, 20), true);

// Name and compact-pin rectangles must never overlap the controls or each other.
for (const [w, h] of [
  [390, 844],
  [320, 480],
  [1200, 800],
  [844, 390],
]) {
  const obstacles = [
    { left: 0, top: 0, right: w, bottom: 110 },
    { left: w - 60, top: h * 0.28, right: w, bottom: h * 0.73 },
    { left: 0, top: h - 47, right: w, bottom: h },
    { left: 8, top: h - 96, right: 126, bottom: h - 52 },
  ];
  const occupied = [];
  for (const anchor of [
    { x: w - 35, y: h * 0.5 },
    { x: w - 35, y: h * 0.5 },
    { x: w / 2, y: h - 18 },
    { x: 1, y: 1 },
  ]) {
    const point =
      placeMapMarker(anchor, 114, 31, w, h, obstacles, occupied) ||
      placeMapMarker(anchor, 34, 34, w, h, obstacles, occupied, true);
    assert.ok(point, 'A name or compact pin can be positioned');
    assert.ok(obstacles.every((rect) => !overlaps(point.rect, rect, 6)));
    assert.ok(occupied.every((rect) => !overlaps(point.rect, rect, 4)));
    assert.ok(point.rect.left >= 0 && point.rect.right <= w);
    assert.ok(point.rect.top >= 0 && point.rect.bottom <= h);
    occupied.push(point.rect);
  }
}
const fullScreen = [{ left: 0, top: 0, right: 320, bottom: 480 }];
assert.equal(placeMapMarker({ x: 160, y: 240 }, 110, 32, 320, 480, fullScreen, []), null);
assert.equal(placeMapMarker({ x: 160, y: 240 }, 34, 34, 320, 480, fullScreen, [], true), null);
assert.equal(placeMapMarker({ x: 25, y: 60 }, 120, 32, 50, 100, [], []), null);
assert.ok(placeMapMarker({ x: 25, y: 60 }, 34, 34, 50, 100, [], [], true));

const settings = config.advertising.airplane;
const clock = new AnimationClock();
const schedule = new FlightSchedule(settings);
assert.equal(schedule.phase(clock.seconds).visible, true);
clock.advance(settings.flightSeconds + 1, false);
assert.equal(schedule.phase(clock.seconds).visible, false);
const before = clock.seconds;
clock.advance(60, true);
assert.equal(clock.seconds, before, 'Pausing does not advance the simulation.');
clock.advance(settings.intervalSeconds - before, false);
assert.equal(
  schedule.phase(clock.seconds).visible,
  true,
  'Automatic repeat without manual request.',
);
clock.advance(settings.flightSeconds + 1, false);
assert.equal(schedule.request(clock.seconds), 'started');
assert.equal(schedule.phase(clock.seconds).visible, true);

const maicom = taxis.find((t) => t.id === 'taxi-maicom');
assert.ok(maicom?.description.includes('Sinop'));
assert.ok(maicom?.description.includes('encomendas'));
assert.ok(taxiContact(maicom).startsWith('https://wa.me/5566996018815?text='));
assert.notDeepEqual(taxiPose(0, maicom, cityBounds), taxiPose(4, maicom, cityBounds));
console.log(
  'PASS: local theme, label zoom, collision-safe markers, sector filters, animation clock, recurring flight and transport contact.',
);
