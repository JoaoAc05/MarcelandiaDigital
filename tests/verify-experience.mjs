import assert from 'node:assert/strict';
import {
  AnimationClock,
  isNightAt,
  showMapLabel,
  showMapPin,
  DETAIL_LABEL_ZOOM,
  MOBILE_VEHICLE_PIN_ZOOM,
  NAVIGATION_IDLE_MS,
  toggleSector,
  sectorIncludes,
  showCompactPin,
  allowMobileNames,
  MOBILE_LABEL_ZOOM,
  mapMarkerTransform,
} from '../src/experience-policy.ts';
import { shouldShowTourGuide, tourGuideLayout, tourGuideKey } from '../src/tour-guide-policy.ts';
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
for (const mobile of [false, true]) {
  assert.equal(showCompactPin('taxi-maicom', 'taxis', true, mobile), false);
  assert.equal(showCompactPin('taxi-maicom', 'all', true, mobile), false);
  assert.equal(showMapPin('taxi-maicom', 8, mobile), false);
}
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
  assert.equal(showMapPin(e.id, 1, true), false);
  assert.equal(showMapPin(e.id, MOBILE_VEHICLE_PIN_ZOOM - 0.01, true), false);
  assert.equal(showMapPin(e.id, MOBILE_VEHICLE_PIN_ZOOM, true), true);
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

// Pins and names stay tethered to the projected 3D positions, including under overlays.
for (const [x, y] of [
  [355, 422],
  [1, 1],
  [195, 826],
  [1165, 400],
]) {
  assert.equal(mapMarkerTransform({ x, y }), `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`);
}
assert.equal(
  mapMarkerTransform({ x: 48.3, y: 121.8 }),
  'translate3d(48px,122px,0) translate(-50%,-100%)',
);
for (const building of commercialCompanies) {
  assert.equal(showMapPin(building.id, 1, true), true);
}

// The optional tour guide waits for readiness and the privacy choice, not for acceptance.
const guide = { seen: false, ready: true, pendingPrivacy: false, busy: false };
assert.equal(tourGuideKey, 'md-tour-guide-v1');
assert.equal(shouldShowTourGuide(guide), true);
for (const key of ['seen', 'pendingPrivacy', 'busy']) {
  assert.equal(shouldShowTourGuide({ ...guide, [key]: true }), false);
}
assert.equal(shouldShowTourGuide({ ...guide, ready: false }), false);
for (const [viewport, target] of [
  [
    { width: 320, height: 640 },
    { left: 276, top: 85, width: 34, height: 42 },
  ],
  [
    { width: 1440, height: 900 },
    { left: 1260, top: 20, width: 145, height: 40 },
  ],
  [
    { width: 844, height: 390 },
    { left: 25, top: 275, width: 140, height: 40 },
  ],
  [
    { width: 390, height: 844 },
    { left: 12, top: 96, width: 36, height: 42 },
  ],
]) {
  const hint = tourGuideLayout(target, viewport);
  assert.ok(hint.left >= 12 && hint.left + hint.width <= viewport.width - 12);
  assert.ok(hint.maxHeight > 0);
  if (hint.above) assert.ok(hint.bottom >= viewport.height - target.top);
  else assert.ok(hint.top >= target.top + target.height);
  assert.equal(hint.arrowX, target.left + target.width / 2);
}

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
  'PASS: local theme, label zoom, anchored markers and vehicle zoom, sector filters, animation clock, recurring flight and transport contact.',
);
