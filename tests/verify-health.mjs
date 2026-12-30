import assert from 'node:assert/strict';
import empty from '../config/health.json' with { type: 'json' };
import {
  activePharmacy,
  healthTimestamp,
  formatHealthTime,
  validHealthUrl,
  validateHealthConfig,
} from '../src/health-policy.ts';
import {
  emergencyContactsFor,
  localEmergency,
  validateEmergencyConfig,
  formatEmergencyPhone,
} from '../src/emergency.ts';
import { eventParameters } from '../src/analytics-policy.ts';

validateHealthConfig(empty);
validateEmergencyConfig(localEmergency);
assert.deepEqual(
  emergencyContactsFor('ambulance').map((c) => c.phone),
  ['+556635361825', '+5566999162896'],
);
assert.equal(emergencyContactsFor('police')[0].phone, '+5566999023021');
assert.equal(emergencyContactsFor('fire')[0].phone, '+556635414521');
assert.match(emergencyContactsFor('fire')[0].note, /administrativas/);
assert.equal(emergencyContactsFor('health')[0].phone, '+556635362450');
assert.equal(formatEmergencyPhone('+5566999162896'), '(66) 99916-2896');
assert.equal(formatEmergencyPhone('+556635361825'), '(66) 3536-1825');
assert.throws(() =>
  validateEmergencyConfig({
    ...localEmergency,
    contacts: [{ ...localEmergency.contacts[0], phone: '192' }],
  }),
);
assert.throws(() =>
  validateEmergencyConfig({
    ...localEmergency,
    contacts: [{ ...localEmergency.contacts[0], sourceUrl: 'javascript:alert(1)' }],
  }),
);
assert.throws(() => validateEmergencyConfig({ ...localEmergency, verifiedOn: '2026-02-30' }));
assert.equal(activePharmacy(empty.pharmacy, Date.now()), null);
for (const url of ['https://example.invalid/ubs', './saude/ubs/', '/saude/plantao/'])
  assert.ok(validHealthUrl(url));
for (const url of [
  null,
  '',
  '#',
  'javascript:alert(1)',
  '//example.invalid/',
  '/\\example.invalid',
  '../a',
  'http://example.invalid',
  'https://user:pass@example.invalid',
])
  assert.equal(validHealthUrl(url), false);
for (const time of [
  '2027-02-30T08:00:00-04:00',
  '2027-01-01T08:00:00',
  '2027-01-01T25:00:00-04:00',
])
  assert.ok(Number.isNaN(healthTimestamp(time)));

const config = {
  hospital: { mapsUrl: 'https://example.invalid/hospital' },
  ubs: { pageUrl: './saude/ubs/' },
  pharmacy: {
    calendarUrl: './saude/plantao/',
    source: 'Fonte de teste',
    sourceUrl: 'https://example.invalid/escala',
    updatedAt: '2027-01-01T07:00:00-04:00',
    pharmacies: [
      {
        id: 'teste-a',
        name: 'Farmácia fictícia A',
        whatsapp: '5500000000000',
        phone: '+5500000000000',
        address: 'Endereço fictício',
        mapsUrl: 'https://example.invalid/mapa',
        routeUrl: 'https://example.invalid/rota',
      },
      { id: 'teste-b', name: 'Farmácia fictícia B', whatsapp: '5500000000001' },
    ],
    shifts: [
      {
        pharmacyId: 'teste-a',
        startsAt: '2027-01-01T08:00:00-04:00',
        endsAt: '2027-01-02T08:00:00-04:00',
      },
      {
        pharmacyId: 'teste-b',
        startsAt: '2027-01-02T08:00:00-04:00',
        endsAt: '2027-01-03T08:00:00-04:00',
      },
    ],
  },
};
validateHealthConfig(config);
const active = (iso) => activePharmacy(config.pharmacy, Date.parse(iso))?.pharmacy.id ?? null;
assert.equal(active('2027-01-01T11:59:59Z'), null);
assert.equal(active('2027-01-01T12:00:00Z'), 'teste-a');
assert.equal(active('2027-01-02T11:59:59Z'), 'teste-a');
assert.equal(active('2027-01-02T12:00:00Z'), 'teste-b');
assert.equal(active('2027-01-03T12:00:00Z'), null);
assert.match(formatHealthTime('2027-01-01T12:00:00Z'), /08:00/);
for (const tamper of [
  (v) => {
    v.pharmacy.source = null;
  },
  (v) => {
    v.pharmacy.updatedAt = null;
  },
  (v) => {
    v.pharmacy.shifts[0].pharmacyId = 'inexistente';
  },
  (v) => {
    v.pharmacy.shifts[0].endsAt = v.pharmacy.shifts[1].endsAt;
  },
  (v) => {
    v.pharmacy.shifts[0].endsAt = v.pharmacy.shifts[0].startsAt;
  },
  (v) => {
    v.pharmacy.pharmacies[0].whatsapp = '(66) 99999-0000';
  },
  (v) => {
    v.ubs.pageUrl = 'javascript:alert(1)';
  },
]) {
  const copy = structuredClone(config);
  tamper(copy);
  assert.throws(() => validateHealthConfig(copy));
}
const overlapping = structuredClone(config.pharmacy);
overlapping.shifts[0].endsAt = overlapping.shifts[1].endsAt;
assert.equal(activePharmacy(overlapping, Date.parse('2027-01-02T13:00:00Z')), null);
assert.deepEqual(
  eventParameters('health_action_click', {
    service_id: 'hospital-municipal',
    health_action: 'pharmacy_whatsapp',
    phone: 'test',
    pharmacy_name: 'not-collected',
  }),
  { service_id: 'hospital-municipal', health_action: 'pharmacy_whatsapp' },
);
assert.deepEqual(
  eventParameters('health_action_click', {
    service_id: 'hospital-municipal',
    health_action: 'invalid_value',
  }),
  { service_id: 'hospital-municipal' },
);
console.log(
  'PASS: links seguros, ausência de dados, troca de plantão no horário de Marcelândia, escala incompleta e métricas sem contatos.',
);
