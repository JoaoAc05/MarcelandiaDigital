// Local-only audit: validate generated static pages; optionally simulate 300 cold visits.
// Does not contact the production website or third-party services.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import raw from '../config/city.json' with { type: 'json' };
import { compileCity } from '../src/city-config.ts';
import { SITE_ORIGIN, entityPath, entityUrl, SHARE_IMAGE } from '../src/seo-policy.ts';

const { companies } = compileCity(raw);
const root = resolve('dist');
const contents = new Map();
function scan(folder) {
  for (const name of readdirSync(folder)) {
    const file = resolve(folder, name);
    if (statSync(file).isDirectory()) scan(file);
    else {
      const key = '/' + relative(root, file).replaceAll('\\', '/');
      const bytes = readFileSync(file);
      const compress = /\.(?:js|css|html|xml|txt|svg)$/.test(name);
      contents.set(key, { bytes, payload: compress ? gzipSync(bytes) : bytes, compress });
    }
  }
}
scan(root);
const paths = ['/', ...companies.map((c) => '/' + entityPath(c))];
const sitemap = contents.get('/sitemap.xml').bytes.toString();
assert.ok(
  contents
    .get('/robots.txt')
    .bytes.toString()
    .includes(SITE_ORIGIN + '/sitemap.xml'),
);
assert.ok(contents.has('/compartilhar.jpg'));
for (const path of paths) {
  const file = contents.get(path + 'index.html');
  assert.ok(file, 'Missing HTML: ' + path);
  const html = file.bytes.toString();
  const url = SITE_ORIGIN + path;
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  assert.ok(html.includes('property="og:url" content="' + url + '"'));
  assert.ok(html.includes('property="og:image" content="' + SHARE_IMAGE + '"'));
  assert.ok(html.includes('<h1>') && html.includes('application/ld+json'));
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'));
  const documentUrl = new URL(path, 'http://localhost');
  const base = /<base href="([^"]+)"/.exec(html)?.[1];
  const baseUrl = new URL(base || '.', documentUrl);
  for (const [, ref] of html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css|svg))"/g))
    assert.ok(contents.has(new URL(ref, baseUrl).pathname), 'Asset not reachable: ' + ref);
  if (path !== '/') assert.ok(base, 'Nested page missing base URL');
}
for (const c of companies) assert.ok(sitemap.includes(entityUrl(c)));
const assets = [...contents.keys()].filter((key) => key.startsWith('/assets/'));
const images = new Set(['/favicon.svg', '/brands/brasao-marcelandia.webp']);
for (const c of companies)
  for (const image of [c.logo, c.adBrand?.mark?.src])
    if (image) {
      assert.ok(contents.has('/' + image), 'Missing brand artwork: ' + image);
      images.add('/' + image);
    }
const resources = [...assets, ...images].filter((path) => contents.has(path));
const cold = ['/index.html', ...resources];
const bytes = cold.reduce((sum, key) => sum + contents.get(key).bytes.length, 0);
const compressed = cold.reduce((sum, key) => sum + contents.get(key).payload.length, 0);
const total = [...contents.values()].reduce((sum, f) => sum + f.bytes.length, 0);
console.log(
  JSON.stringify(
    {
      pages: paths.length,
      deployedBytes: total,
      coldVisitBytes: bytes,
      coldVisitGzipBytes: compressed,
      resourcesPerVisit: cold.length,
    },
    null,
    2,
  ),
);

if (process.argv.includes('--300')) {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = contents.get(path.endsWith('/') ? path + 'index.html' : path);
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Length': file.payload.length,
      ...(file.compress ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.end(file.payload);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const times = [];
  let requests = 0;
  try {
    const begin = performance.now();
    // All 300 sessions start together. Each loads its HTML and then its assets.
    const visits = await Promise.allSettled(
      Array.from({ length: 300 }, async (_, i) => {
        const started = performance.now();
        const download = async (path) => {
          const response = await fetch(origin + path);
          if (!response.ok) throw new Error('HTTP ' + response.status);
          await response.arrayBuffer();
          requests++;
        };
        await download(paths[i % paths.length]);
        // Browser-like bounded parallelism per simulated visitor.
        for (let j = 0; j < resources.length; j += 4)
          await Promise.all(resources.slice(j, j + 4).map(download));
        times.push(performance.now() - started);
      }),
    );
    times.sort((a, b) => a - b);
    const failures = visits.filter((v) => v.status === 'rejected').length;
    console.log(
      JSON.stringify(
        {
          localOnly: true,
          sessions: 300,
          successful: 300 - failures,
          failures,
          requests,
          elapsedMs: Math.round(performance.now() - begin),
          p95VisitMs: Math.round(times[Math.ceil(times.length * 0.95) - 1] || 0),
        },
        null,
        2,
      ),
    );
    assert.equal(failures, 0);
  } finally {
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
  }
}
