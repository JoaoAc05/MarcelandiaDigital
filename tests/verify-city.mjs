import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  companies,
  commercialCompanies,
  publicServices,
  taxis,
  environments,
  plots,
  vacantPlots,
  closedPlots,
  cityBounds,
  config,
  plotContact,
  taxiContact,
  companyContact,
} from '../src/data.ts';
import {
  compileCity,
  adIndex,
  flightPhase,
  FlightSchedule,
  billboardPosition,
  billboardColumn,
  billboardCell,
  billboardFootprint,
  rowZ,
  taxiPose,
  avenueApproachSign,
  lotPosition,
  whatsappLink,
} from '../src/city-config.ts';
import { StableCamera } from '../src/camera.ts';
import {
  adImagePath,
  adTextColor,
  containArtwork,
  drawCompanyAd,
  whiteContrast,
} from '../src/advertising-art.ts';
// Campaign artwork can differ from the catalog without modifying the company logo.
for (const company of commercialCompanies) {
  assert.ok(whiteContrast(adTextColor(company)) >= 5, company.name + ' ad contrast');
  if (company.adBrand?.mark) assert.ok(adImagePath(company));
}
for (const [width, height] of [
  [768, 320],
  [1024, 208],
]) {
  const fit = containArtwork(491, 109, { x: 20, y: 20, w: width - 40, h: height - 40 });
  assert.ok(fit.x >= 20 && fit.y >= 20 && fit.x + fit.w <= width - 20 + 0.001);
  assert.ok(fit.y + fit.h <= height - 20 + 0.001);
  assert.ok(Math.abs(fit.w / fit.h - 491 / 109) < 0.001);
  // Exercise the two advertising sizes, including the text fallback and the
  // lockup of a future square logo. The canvas mock checks actual drawing bounds.
  for (const company of commercialCompanies) {
    for (const image of [undefined, { naturalWidth: 150, naturalHeight: 150 }]) {
      const draws = [];
      const mock = {
        font: '',
        save() {},
        restore() {},
        beginPath() {},
        arc() {},
        clip() {},
        measureText(text) {
          const size = Number(/([\d.]+)px/.exec(this.font)[1]);
          return {
            width: text.length * size * 0.6,
            actualBoundingBoxAscent: size * 0.72,
            actualBoundingBoxDescent: size * 0.18,
          };
        },
        drawImage(...args) {
          const [x, y, w, h] = args.slice(-4);
          assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
        },
        fillText(text, x, y) {
          const measured = this.measureText(text);
          assert.ok(x >= 0 && x + measured.width <= width && y <= height);
          draws.push(text);
        },
      };
      drawCompanyAd(mock, width, height, company, image);
      assert.deepEqual(draws, [company.adBrand?.wordmark || company.name]);
    }
  }
}
const badBrand = structuredClone(config);
badBrand.companies[0].adBrand = {
  wordmark: 'Teste',
  color: '#123456',
  font: 'sans',
  mark: { src: 'brands/test.png', crop: [-1, 0, 20, 20] },
};
assert.throws(() => compileCity(badBrand), /Identidade publicitária inválida/);

// Public-service policy is independent of the commercial tour and campaigns.
assert.equal(commercialCompanies.length + publicServices.length, companies.length);
assert.ok(commercialCompanies.every((c) => c.kind !== 'public-service'));
assert.ok(publicServices.every((c) => c.kind === 'public-service'));
for (const service of publicServices) {
  assert.equal(plots.find((p) => p.code === service.lot).companyId, service.id);
  assert.ok(!vacantPlots.some((p) => p.code === service.lot));
}

assert.ok(
  config.advertising.billboards
    .flatMap((b) => b.slides)
    .concat(config.advertising.airplane.slides)
    .every((s) => !('companyId' in s) || commercialCompanies.some((c) => c.id === s.companyId)),
);
if (publicServices.length)
  for (const target of ['billboard', 'airplane']) {
    const invalid = structuredClone(config),
      id = publicServices[0].id;
    if (target === 'billboard') invalid.advertising.billboards[0].slides.push({ companyId: id });
    else invalid.advertising.airplane.slides.push({ companyId: id });
    assert.throws(
      () => compileCity(invalid),
      /utilidade pública não pode participar de publicidade/,
    );
  }
assert.equal(plots.length, cityBounds.rowCenters.length * 3);
assert.equal(
  vacantPlots.length,
  plots.filter((p) => p.open && !p.companyId && !p.environmentId).length,
);
assert.ok(plots.every((p) => !p.id.endsWith('04')));
assert.ok(
  vacantPlots.every(
    (p) => p.tier === (p.code.startsWith('A') || p.code.startsWith('B') ? 'premium' : 'standard'),
  ),
);
assert.equal(plots.filter((p) => p.companyId).length, companies.length);
assert.equal(new Set(plots.map((p) => p.id)).size, plots.length);
assert.equal(new Set(plots.map((p) => p.position.join(','))).size, plots.length);
assert.ok(
  cityBounds.rowCenters[0] > cityBounds.avenueZ && cityBounds.avenueZ > cityBounds.rowCenters[1],
);
assert.ok(
  cityBounds.width / 2 > cityBounds.roadLength / 2 + 10,
  'Green border must separate asphalt from island edge',
);
assert.ok(cityBounds.depth / 2 > (cityBounds.frontRoad - cityBounds.backRoad) / 2 + 10);
assert.ok(closedPlots.every((p) => !p.open && !p.companyId && !p.environmentId));
if (vacantPlots[0])
  assert.ok(decodeURIComponent(plotContact(vacantPlots[0])).includes(vacantPlots[0].name));
// Test expansion independently of the currently published catalog.
const fixture = structuredClone(config);
fixture.city.minRows = 3;
fixture.environments = [];
fixture.taxis = [];
fixture.lots = [
  { code: 'A01', open: true },
  { code: 'B01', open: true },
];
fixture.companies = [
  {
    id: 'sample',
    name: 'Exemplo',
    sector: config.sectors[0].id,
    description: 'Exemplo',
    subtitle: 'Comércio',
    color: '#578a65',
    model: 'store',
    lot: 'A01',
  },
];
fixture.advertising.billboards = [
  {
    id: 'test',
    enabled: true,
    row: 'A',
    offsetZ: 0,
    intervalSeconds: 4.5,
    rotationDeg: 0,
    slides: [{ companyId: 'sample' }],
  },
];
fixture.advertising.airplane = {
  enabled: true,
  intervalSeconds: 46,
  flightSeconds: 17,
  altitude: 32,
  slides: [{ companyId: 'sample' }, { text: 'Anúncio' }],
};
const civicFixture = structuredClone(fixture);
civicFixture.companies.push({
  ...fixture.companies[0],
  id: 'civic',
  lot: 'B01',
  kind: 'public-service',
  model: 'hospital',
  sector: 'utilidade-publica',
  url: 'https://example.com/servico',
});
const civicCity = compileCity(civicFixture);
assert.equal(civicCity.commercialCompanies.length, 1);
assert.equal(civicCity.publicServices.length, 1);
assert.equal(civicCity.publicServices[0].model, 'hospital');
assert.ok(!civicCity.vacantPlots.some((p) => p.code === 'B01'));
assert.equal(companyContact(civicCity.publicServices[0]), undefined);
const civicBoard = structuredClone(civicFixture);
Object.assign(civicBoard.advertising.billboards[0], {
  row: 'B',
  column: '1',
  offsetX: 0,
  offsetZ: 0,
  rotationDeg: 0,
});
assert.throws(() => compileCity(civicBoard), /Outdoor não pode ocupar lote de utilidade pública/);
civicFixture.advertising.airplane.slides.push({ companyId: 'civic' });
assert.throws(() => compileCity(civicFixture), /utilidade pública/);
const before = compileCity(fixture);
assert.equal(before.vacantPlots.length, 1);
// Every column maps to the correct virtual quadra; old entries stay at column 4.
const legacy = fixture.advertising.billboards[0];
assert.equal(billboardColumn(legacy), 4);
assert.deepEqual(billboardPosition(legacy), [72, rowZ(0)]);
// Position offsets are independent of the rotation, with legacy X defaulting to zero.
for (const rotationDeg of [0, 90, -90, 180, 45]) {
  const rotated = { ...legacy, row: 'C', column: '1', offsetX: -3, offsetZ: 2, rotationDeg };
  assert.deepEqual(billboardPosition(rotated), [-75, rowZ(2) + 2]);
}
for (const b of config.advertising.billboards) {
  const foot = billboardFootprint(b);
  assert.ok(Math.abs(b.offsetX ?? 0) + foot.halfX <= 16.5);
  assert.ok(Math.abs(b.offsetZ) + foot.halfZ <= 11.5);
}
const lateral = structuredClone(fixture);
lateral.advertising.billboards = [
  { ...legacy, row: 'C', column: '1', offsetX: -14.8, offsetZ: 0, rotationDeg: 90 },
];
assert.doesNotThrow(() => compileCity(lateral));
assert.deepEqual(billboardPosition(lateral.advertising.billboards[0]), [-86.8, rowZ(2)]);
const parkBoardConflict = structuredClone(lateral);
parkBoardConflict.environments = [{ id: 'play', lot: 'C01', model: 'playground', enabled: true }];
assert.throws(() => compileCity(parkBoardConflict), /praça ou parquinho/);
lateral.advertising.billboards[0].offsetX = 14.8;
assert.doesNotThrow(() => compileCity(lateral));
lateral.advertising.billboards[0].offsetX = -16;
assert.throws(() => compileCity(lateral), /limites da quadra/);
lateral.advertising.billboards[0].offsetX = '0';
assert.throws(() => compileCity(lateral), /Outdoor inválido/);
lateral.advertising.billboards[0].offsetX = -14.8;
lateral.advertising.billboards[0].rotationDeg = 0;
assert.throws(() => compileCity(lateral), /limites da quadra/);
for (const [column, x] of [
  ['1', -72],
  ['2', -24],
  ['3', 24],
  ['4', 72],
]) {
  const b = { ...legacy, row: 'D', column, offsetZ: -8.4 };
  assert.deepEqual(billboardPosition(b), [x, rowZ(3) - 8.4]);
  assert.equal(billboardCell(b), 'D0' + column);
  assert.ok(Math.abs(b.offsetZ) + billboardFootprint(b).halfZ < 11.5);
}
const multi = structuredClone(fixture);
multi.city.minRows = 4;
multi.advertising.billboards = [
  { ...legacy, id: 'one', row: 'D', column: '3', offsetZ: -8.4 },
  { ...legacy, id: 'two', row: 'D', column: '4', offsetZ: -8.4 },
];
assert.doesNotThrow(() => compileCity(multi));
multi.advertising.billboards[1].column = 3;
assert.throws(() => compileCity(multi), /quadra D03/);
multi.advertising.billboards[1].enabled = false;
assert.doesNotThrow(() => compileCity(multi));
multi.advertising.billboards[1].column = '5';
assert.throws(() => compileCity(multi), /coluna 1–4/);
multi.advertising.billboards[1].column = '4';
multi.advertising.billboards[1].rotationDeg = 90;
assert.throws(() => compileCity(multi), /limites da quadra/);
const occupiedBoard = structuredClone(fixture);
occupiedBoard.advertising.billboards = [{ ...legacy, row: 'A', column: '1', offsetZ: -8.4 }];
assert.throws(() => compileCity(occupiedBoard), /lote ocupado/);
occupiedBoard.advertising.billboards[0].offsetZ = -10.4;
assert.doesNotThrow(() => compileCity(occupiedBoard));
fixture.lots.push({ code: 'D01', open: true });
const expanded = compileCity(fixture);
assert.equal(expanded.vacantPlots.length, 2);
assert.equal(expanded.plots.length, 12);
assert.ok(expanded.cityBounds.backRoad < before.cityBounds.backRoad);
assert.equal(expanded.cityBounds.frontRoad, before.cityBounds.frontRoad);
assert.deepEqual(expanded.companies[0].position, before.companies[0].position);
assert.ok(expanded.closedPlots.some((p) => p.code === 'D02'));
fixture.companies.push({ ...fixture.companies[0], id: 'other', lot: 'D01' });
assert.equal(compileCity(fixture).vacantPlots.length, 1);
fixture.companies[1].lot = 'A01';
assert.throws(() => compileCity(fixture), /Duas empresas/);
fixture.companies[1].lot = 'D01';
fixture.advertising.billboards[0].slides = [{ companyId: 'missing' }];
assert.throws(() => compileCity(fixture), /empresa não encontrada/);
assert.equal(adIndex(0, 4.5, 4), 0);
assert.equal(adIndex(4.5, 4.5, 4), 1);
assert.equal(adIndex(18, 4.5, 4), 0);
const air = fixture.advertising.airplane;
assert.equal(flightPhase(0, air).visible, true);
assert.equal(flightPhase(17, air).visible, false);
assert.equal(flightPhase(46, air).visible, true);
assert.equal(flightPhase(46, air).slide, 1);
// WhatsApp contact links are derived from each establishment/taxi, not from city owner.
for (const c of commercialCompanies) assert.ok(c.whatsapp);
for (const c of companies) {
  if (!c.whatsapp) {
    assert.ok(c.kind === 'public-service', 'Only civic services may omit WhatsApp');
    assert.equal(companyContact(c), undefined);
    continue;
  }
  assert.ok(companyContact(c).startsWith('https://wa.me/' + c.whatsapp + '?text='));
  assert.ok(decodeURIComponent(companyContact(c)).includes(c.name));
}
assert.ok(taxis.length >= 1);
assert.ok(taxis.every((t) => !companies.some((c) => c.id === t.id)));
assert.ok(taxis.every((t) => decodeURIComponent(taxiContact(t)).includes(t.name)));
assert.ok(
  taxiContact(taxis.find((t) => t.id === 'taxi-maicom')).startsWith(
    'https://wa.me/5566996018815?text=',
  ),
);
assert.equal(whatsappLink('5566996018815', 'Olá!'), 'https://wa.me/5566996018815?text=Ol%C3%A1!');
const badPhone = structuredClone(config);
badPhone.companies[0].whatsapp = 'not-a-number';
assert.throws(() => compileCity(badPhone), /WhatsApp inválido/);
const badTaxi = structuredClone(config);
badTaxi.taxis[0].routeOffset = 1;
assert.throws(() => compileCity(badTaxi), /Táxi inválido/);
const taxiDisabled = structuredClone(config);
taxiDisabled.taxis[0].enabled = false;
assert.equal(compileCity(taxiDisabled).taxis.length, taxis.length - 1);
const taxiCollision = structuredClone(config);
taxiCollision.taxis.push({ ...taxiCollision.taxis[0] });
assert.throws(() => compileCity(taxiCollision), /ID de táxi inválido/);
const route = taxiPose(0, taxis[0], cityBounds);
assert.notDeepEqual(taxiPose(1, taxis[0], cityBounds), route);
const horizontalLength = 195.5,
  verticalLength = cityBounds.frontRoad - cityBounds.backRoad + 3.5;
const length = 2 * (horizontalLength + verticalLength);
const returnPose = taxiPose(length / taxis[0].speed, taxis[0], cityBounds);
assert.ok(Math.hypot(returnPose.x - route.x, returnPose.z - route.z) < 1e-6);
for (let i = 0; i < 200; i++) {
  const pose = taxiPose(i, taxis[0], cityBounds);
  assert.ok(
    Math.abs(pose.x) <= 97.75 &&
      pose.z >= cityBounds.backRoad - 1.75 &&
      pose.z <= cityBounds.frontRoad + 1.75,
  );
}
// Right-hand lanes on all four legs, including both transverse streets.
const straightRoute = { speed: 1, routeOffset: 0 };
const east = taxiPose(horizontalLength / 2, straightRoute, cityBounds);
const north = taxiPose(horizontalLength + verticalLength / 2, straightRoute, cityBounds);
const west = taxiPose(
  horizontalLength + verticalLength + horizontalLength / 2,
  straightRoute,
  cityBounds,
);
const south = taxiPose(
  2 * horizontalLength + verticalLength + verticalLength / 2,
  straightRoute,
  cityBounds,
);
assert.equal(east.z, cityBounds.frontRoad + 1.75);
assert.equal(east.rotation, Math.PI / 2);
assert.equal(north.x, 97.75);
assert.equal(north.rotation, Math.PI);
assert.equal(west.z, cityBounds.backRoad - 1.75);
assert.equal(west.rotation, -Math.PI / 2);
assert.equal(south.x, -97.75);
assert.equal(south.rotation, 0);
for (const x of [-48, 0, 48]) {
  for (const side of [1, -1]) {
    for (const distance of [10.5, 16.5]) {
      const sign = avenueApproachSign(x, cityBounds.avenueZ, side, distance);
      assert.equal(sign.x, x + side * 5);
      assert.equal(sign.z, cityBounds.avenueZ + side * distance);
      assert.equal(sign.rotation, side === 1 ? 0 : Math.PI);
      assert.ok(Math.abs(sign.x - x) - 0.95 > 3.9, 'Entire sign face clears asphalt');
      assert.ok(Math.abs(sign.z - cityBounds.avenueZ) > 9.4, 'Sign clears avenue sidewalk');
    }
  }
}
// Ambient lots are fully relocatable, not saleable inventory while enabled.
assert.equal(environments.find((e) => e.model === 'plaza').lot, 'B04');
assert.equal(environments.find((e) => e.model === 'playground').lot, 'D04');
const parkCandidate = vacantPlots.find(
  (p) => !config.advertising.billboards.some((b) => b.enabled && billboardCell(b) === p.code),
);
if (parkCandidate) {
  const relocated = structuredClone(config);
  relocated.environments.find((e) => e.model === 'playground').lot = parkCandidate.code;
  const movedPark = compileCity(relocated);
  assert.deepEqual(
    movedPark.environments.find((e) => e.model === 'playground').position,
    lotPosition(parkCandidate.code),
  );
  assert.equal(movedPark.vacantPlots.length, vacantPlots.length - 1);
  assert.ok(!movedPark.vacantPlots.some((p) => p.code === parkCandidate.code));
  relocated.environments.find((e) => e.model === 'playground').enabled = false;
  assert.equal(compileCity(relocated).vacantPlots.length, vacantPlots.length);
}
const environmentConflict = structuredClone(config);
environmentConflict.environments[3].lot = 'D01';
assert.throws(() => compileCity(environmentConflict), /Ambiente não pode ocupar lote/);
environmentConflict.environments[3].lot = 'B04';
assert.throws(() => compileCity(environmentConflict), /Dois ambientes/);
environmentConflict.environments[3].lot = 'D05';
assert.throws(() => compileCity(environmentConflict), /Ambiente inválido/);
environmentConflict.environments[3].lot = 'E04';
const extraRow = compileCity(environmentConflict);
assert.equal(extraRow.cityBounds.rowCenters.length, 5);
assert.equal(extraRow.vacantPlots.length, vacantPlots.length);
// Auto flight starts at time zero and recurs with no request whatsoever, even after idle periods.
const auto = new FlightSchedule(air);
for (let i = 0; i < 6; i++) {
  const start = i * air.intervalSeconds;
  assert.equal(auto.phase(start).visible, true);
  assert.equal(auto.phase(start).progress, 0);
  assert.equal(auto.phase(start).slide, i % air.slides.length);
  assert.equal(auto.phase(start + air.flightSeconds).visible, false);
  assert.equal(auto.phase(start + air.intervalSeconds - 0.01).visible, false);
}
const idle = new FlightSchedule(air);
assert.equal(idle.phase(air.intervalSeconds * 3 + 1).visible, true);
assert.equal(idle.phase(air.intervalSeconds * 3 + 1).slide, 3 % air.slides.length);
// Manual request begins a new flight only when no flight is visible and resets cadence.
const schedule = new FlightSchedule(air);
assert.equal(schedule.phase(0).visible, true);
assert.equal(schedule.request(5), 'already-flying');
assert.equal(schedule.phase(17).visible, false);
assert.equal(schedule.request(20), 'started');
assert.equal(schedule.phase(20).progress, 0);
assert.equal(schedule.request(21), 'already-flying');
assert.equal(schedule.phase(37).visible, false);
assert.equal(schedule.phase(65).visible, false);
assert.equal(schedule.phase(66).visible, true);
assert.equal(schedule.phase(66).slide, 0);
const reduced = new FlightSchedule(air);
assert.equal(reduced.phase(0, true).visible, false);
assert.equal(reduced.request(2, true), 'started');
assert.equal(reduced.phase(3, true).visible, true);
assert.equal(reduced.phase(48, true).visible, false);
assert.equal(new FlightSchedule({ ...air, enabled: false }).request(1), 'unavailable');
globalThis.matchMedia = () => ({ matches: false });
class Canvas extends EventTarget {
  clientWidth = 1100;
  style = {};
  setPointerCapture() {}
  event(name, props) {
    const event = new Event(name, { cancelable: true });
    Object.assign(event, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, ...props });
    this.dispatchEvent(event);
  }
}
const canvas = new Canvas(),
  camera = new THREE.OrthographicCamera(-100, 100, 80, -80, 0.1, 900);
let picked = 0;
const control = new StableCamera(
  camera,
  canvas,
  {
    onPick() {
      picked++;
    },
    onChange() {},
    onHover() {},
  },
  cityBounds.center,
);
const settle = () => {
  for (let i = 0; i < 180; i++) control.update(1 / 60);
};
const start = camera.position.clone();
canvas.event('pointerdown', { clientX: 250, clientY: 200 });
canvas.event('pointermove', { clientX: 250, clientY: 400 });
canvas.event('pointerup', { clientX: 250, clientY: 400 });
settle();
assert.ok(camera.position.distanceTo(start) < 1e-6, 'Vertical drag must not tilt or rotate camera');
assert.equal(picked, 0, 'A drag cannot select a building');
canvas.event('pointerdown', { clientX: 250, clientY: 200 });
canvas.event('pointermove', { clientX: 350, clientY: 200 });
canvas.event('pointerup', { clientX: 350, clientY: 200 });
settle();
assert.ok(camera.position.distanceTo(start) > 1, 'Horizontal drag rotates camera');
assert.ok(Math.abs(camera.position.y - start.y) < 1e-6, 'Elevation remains fixed');
control.zoom(100);
settle();
assert.equal(camera.zoom, 5.2);
control.zoom(0.0001);
settle();
assert.equal(camera.zoom, 0.82);
control.reset();
settle();
assert.ok(camera.position.distanceTo(start) < 1e-6);
assert.equal(camera.zoom, 1);
control.focus(24, 24);
settle();
assert.equal(camera.zoom, 2.22);
canvas.clientWidth = 320;
control.zoom(100);
settle();
assert.equal(camera.zoom, 8);
control.dispose();
console.log(
  'PASS: WhatsApp, taxi route and registration, relocatable environment lots, billboard columns, automatic and manual flight, public services, configuration, backward expansion, closed lots, unique occupancy, ad rotation and repetition, green margin, camera controls.',
);
