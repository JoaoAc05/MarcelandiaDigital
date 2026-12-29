import { readFileSync, readdirSync } from 'node:fs';
import { analyticsEnabled } from '../src/analytics-policy.ts';
import { SITE_ORIGIN } from '../src/seo-policy.ts';

const settings = JSON.parse(
  readFileSync(new URL('../config/analytics.json', import.meta.url), 'utf8'),
);
const id = (process.env.VITE_GA_MEASUREMENT_ID || settings.measurementId || '')
  .trim()
  .toUpperCase();
const host = new URL(SITE_ORIGIN).hostname;

function fail(message) {
  console.error('[Analytics] ' + message);
  process.exit(1);
}

if (!analyticsEnabled(id, host, settings.allowedHostnames)) {
  fail(
    'ID GA4 ausente/inválido ou domínio não autorizado. Configure a variável GA_MEASUREMENT_ID (G-...) em Settings > Secrets and variables > Actions > Variables, confira o domínio e execute o deploy novamente.',
  );
}

const built = process.argv.includes('--built');
const cname = readFileSync(
  new URL(built ? '../dist/CNAME' : '../public/CNAME', import.meta.url),
  'utf8',
).trim();
if (cname !== host || !settings.allowedHostnames.includes('www.' + host)) {
  fail('CNAME, SEO e domínios permitidos pelo Analytics devem corresponder ao domínio oficial.');
}
const html = readFileSync(
  new URL(built ? '../dist/index.html' : '../index.html', import.meta.url),
  'utf8',
);
if (/googletagmanager\.com\/(?:gtm\.js|gtag\/js)|\bGTM-[A-Z0-9]+\b/i.test(html)) {
  fail(
    'Remova a tag estática do HTML. A integração direta é carregada somente após consentimento.',
  );
}

if (built) {
  const assets = new URL('../dist/assets/', import.meta.url);
  const scripts = readdirSync(assets)
    .filter((file) => file.endsWith('.js'))
    .map((file) => readFileSync(new URL(file, assets), 'utf8'));
  if (!scripts.some((script) => script.includes(id) && script.includes('md-ga4-tag'))) {
    fail('O ID de medição não foi encontrado no módulo Analytics compilado.');
  }
}

console.log('[Analytics] ' + (built ? 'Build validado.' : 'Configuração válida para o deploy.'));
