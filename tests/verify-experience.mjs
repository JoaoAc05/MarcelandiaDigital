import assert from 'node:assert/strict';
import { AnimationClock, isNightAt, showMapLabel } from '../src/experience-policy.ts';
import { FlightSchedule, taxiPose } from '../src/city-config.ts';
import { config, taxis, cityBounds, taxiContact } from '../src/data.ts';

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
  assert.equal(showMapLabel('orcontec', 1.8, width, mobile), true);
  assert.equal(showMapLabel('taxi-maicom', 1, width, mobile), false);
  assert.equal(showMapLabel('taxi-maicom', 2.22, width, mobile), true);
  assert.equal(showMapLabel('prefeitura', 1, width, mobile), !mobile);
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
  'PASS: local theme, mobile and taxi label zoom, animation clock, recurring flight and transport contact.',
);
