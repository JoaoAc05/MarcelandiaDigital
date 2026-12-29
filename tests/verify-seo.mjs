import assert from 'node:assert/strict';
import raw from '../config/city.json' with { type: 'json' };
import { compileCity, isPublicService } from '../src/city-config.ts';
import {
  SITE_ORIGIN,
  SHARE_IMAGE,
  entityPath,
  entityUrl,
  sharedEntity,
  entityTitle,
  entityDescription,
} from '../src/seo-policy.ts';
const { companies } = compileCity(raw);
assert.equal(SITE_ORIGIN, 'https://marcelandiadigital.com.br');
assert.equal(SHARE_IMAGE, SITE_ORIGIN + '/compartilhar.jpg');
for (const c of companies) {
  const path = entityPath(c);
  assert.ok(path.startsWith(isPublicService(c) ? 'servicos/' : 'empresas/'));
  assert.equal(sharedEntity(new URL(entityUrl(c)), companies)?.id, c.id);
  assert.equal(
    sharedEntity(new URL(SITE_ORIGIN + '/MarcelandiaDigital/' + path), companies)?.id,
    c.id,
  );
  assert.equal(sharedEntity(new URL(SITE_ORIGIN + '/?empresa=' + c.id), companies)?.id, c.id);
  assert.equal(
    sharedEntity(
      new URL(SITE_ORIGIN + '/' + (isPublicService(c) ? 'empresas/' : 'servicos/') + c.id + '/'),
      companies,
    ),
    null,
  );
  assert.ok(entityTitle(c).includes(c.name));
  assert.ok(entityDescription(c).includes(c.description));
}
assert.equal(new Set(companies.map(entityUrl)).size, companies.length);
assert.equal(sharedEntity(new URL(SITE_ORIGIN + '/'), companies), null);
assert.equal(sharedEntity(new URL(SITE_ORIGIN + '/empresas/inexistente/'), companies), null);
assert.throws(() => entityPath({ ...companies[0], id: '../invalido' }));
console.log(
  'PASS: rotas compartilháveis, metadados individuais, IDs e compatibilidade com subdiretório.',
);
