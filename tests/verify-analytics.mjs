import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const id = 'G-TEST123456';
const root = new URL('../', import.meta.url);
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('src/analytics.ts', root))],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  globalName: 'analytics',
  define: { 'import.meta.env.VITE_GA_MEASUREMENT_ID': JSON.stringify(id) },
});

function setup({ hostname = 'marcelandia.joaoac.com.br', search = '', previous = null } = {}) {
  const loaded = [];
  let reloads = 0;
  const storage = new Map(previous ? [['md-analytics-consent-v1', previous]] : []);
  const window = {
    location: {
      hostname,
      search,
      href: 'https://' + hostname + '/' + search,
      reload() {
        reloads += 1;
      },
    },
  };
  const document = {
    referrer: '',
    createElement: () => ({}),
    head: { appendChild: (script) => loaded.push(script) },
  };
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const context = vm.createContext({ window, document, localStorage, URL, URLSearchParams });
  vm.runInContext(bundle.outputFiles[0].text, context);

  return {
    api: context.analytics,
    loaded,
    window,
    events: () =>
      Array.from(window.dataLayer || [], (entry) => Array.from(entry)).filter(
        (entry) => entry[0] === 'event',
      ),
    reloads: () => reloads,
  };
}

const direct = setup({ search: '?analytics_debug=1' });
assert.equal(direct.api.analyticsAvailable, true);
direct.api.initAnalytics();
direct.api.track('company_view', { company_id: 'orcontec' });
assert.equal(direct.loaded.length, 0);
assert.equal(direct.events().length, 0);
direct.api.setConsent('granted');
direct.api.initAnalytics();
assert.equal(direct.loaded.length, 1);
assert.equal(direct.loaded[0].id, 'md-ga4-tag');
assert.ok(direct.loaded[0].src.endsWith(id));
assert.equal(direct.events().filter((event) => event[1] === 'page_view').length, 1);
direct.api.track('company_view', {
  company_id: 'orcontec',
  sector_id: 'contabilidade',
  selection_source: 'map',
  phone: 'not-collected',
});
const event = direct.events().at(-1);
assert.equal(event[1], 'company_view');
assert.equal(event[2].company_id, 'orcontec');
assert.equal(event[2].send_to, id);
assert.equal(event[2].debug_mode, true);
assert.equal('phone' in event[2], false);
direct.api.setConsent('denied');
assert.equal(direct.reloads(), 1);
direct.api.track('company_website_click', { company_id: 'orcontec' });
assert.equal(direct.events().length, 2);

const normal = setup({ previous: 'granted' });
normal.api.initAnalytics();
normal.api.track('company_website_click', { company_id: 'decor' });
assert.equal('debug_mode' in normal.events().at(-1)[2], false);
const denied = setup({ previous: 'denied' });
denied.api.initAnalytics();
assert.equal(denied.loaded.length, 0);
const local = setup({ hostname: 'localhost', previous: 'granted' });
local.api.initAnalytics();
assert.equal(local.api.analyticsAvailable, false);
assert.equal(local.loaded.length, 0);
console.log('Analytics: consentimento, eventos, destino, depuração e host validados.');
