import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import raw from '../config/city.json' with { type: 'json' };
import { compileCity, isPublicService } from '../src/city-config.ts';
import {
  SITE_ORIGIN,
  CITY_TITLE,
  CITY_DESCRIPTION,
  SHARE_IMAGE,
  entityPath,
  entityUrl,
  entityTitle,
  entityDescription,
} from '../src/seo-policy.ts';

const { companies, commercialCompanies, publicServices } = compileCity(raw);
const dist = resolve('dist');
const file = resolve(dist, 'index.html');
const template = readFileSync(file, 'utf8');
if (!existsSync(resolve(dist, 'compartilhar.jpg')))
  throw new Error('Imagem de compartilhamento ausente.');
const esc = (text) =>
  String(text ?? '').replace(
    /[&<>"']/g,
    (ch) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[ch],
  );
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const linkList = (list) =>
  list
    .map((c) => `<li><a href="${esc(entityPath(c))}">${esc(c.name)}</a> — ${esc(c.subtitle)}</li>`)
    .join('');
const directory = `<section><h2>Empresas locais</h2><ul>${linkList(commercialCompanies)}</ul></section>
<section><h2>Utilidade pública</h2><ul>${linkList(publicServices)}</ul></section>`;
const homeData = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Marcelândia Digital',
  url: SITE_ORIGIN + '/',
  description: CITY_DESCRIPTION,
  inLanguage: 'pt-BR',
};
function page(entity) {
  const url = entity ? entityUrl(entity) : SITE_ORIGIN + '/';
  const title = entity ? entityTitle(entity) : CITY_TITLE;
  const description = entity ? entityDescription(entity) : CITY_DESCRIPTION;
  const structured = entity
    ? {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        url,
        description,
        inLanguage: 'pt-BR',
        isPartOf: { '@type': 'WebSite', name: 'Marcelândia Digital', url: SITE_ORIGIN + '/' },
      }
    : {
        ...homeData,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: companies.map((c, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: c.name,
            url: entityUrl(c),
          })),
        },
      };
  const meta = `
    <link rel="canonical" href="${esc(url)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Marcelândia Digital">
    <meta property="og:locale" content="pt_BR">
    <meta property="og:url" content="${esc(url)}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:image" content="${SHARE_IMAGE}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:alt" content="Vista isométrica da cidade virtual Marcelândia Digital">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(description)}">
    <meta name="twitter:image" content="${SHARE_IMAGE}">
    <script type="application/ld+json">${json(structured)}</script>`;
  // An explicit base before any relative assets supports unique directory pages on GitHub Pages.
  const base = entity ? '<base href="../../">' : '';
  // Useful HTML also exists before JavaScript, including ordinary crawlable links.
  const content = entity
    ? `<h1>${esc(entity.name)}</h1><p>${esc(entity.subtitle)} · Marcelândia, MT</p><p>${esc(entity.description)}</p>
       ${entity.url ? `<p><a href="${esc(entity.url)}">${isPublicService(entity) ? 'Acessar site oficial' : 'Visitar site da empresa'}</a></p>` : ''}
       <p><a href="./">Explorar Marcelândia Digital</a></p><hr>${directory}`
    : `<h1>Marcelândia Digital</h1><p>${esc(CITY_DESCRIPTION)}</p>${directory}`;
  // The generated document uses Vite's actual hashed assets, without duplicating bundles.
  return template
    .replace('<head>', '<head>\n    ' + base)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${esc(description)}">`,
    )
    .replace('</head>', meta + '\n  </head>')
    .replace(
      '<div id="root"></div>',
      `<div id="root"><main class="seo-directory">${content}<noscript><p>A cidade 3D depende de JavaScript. Os links do catálogo continuam disponíveis.</p></noscript></main></div>`,
    );
}
writeFileSync(file, page(null));
for (const entity of companies) {
  const folder = resolve(dist, entityPath(entity));
  mkdirSync(folder, { recursive: true });
  writeFileSync(resolve(folder, 'index.html'), page(entity));
}
const urls = [SITE_ORIGIN + '/', ...companies.map(entityUrl)];
writeFileSync(
  resolve(dist, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((url) => `  <url><loc>${esc(url)}</loc></url>`).join('\n') +
    '\n</urlset>\n',
);
writeFileSync(
  resolve(dist, 'robots.txt'),
  'User-agent: *\nAllow: /\nSitemap: ' + SITE_ORIGIN + '/sitemap.xml\n',
);
console.log('SEO: ' + urls.length + ' URLs, previews, sitemap e robots.txt gerados.');
