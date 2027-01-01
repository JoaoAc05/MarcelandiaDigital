import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
const forbidden = [
  'EXPRESSO_CONHECIMENTO_DEV',
  'EXPRESSO_FERROVIA_DEV',
  'EXPRESSO_EDUCACAO_DEV',
  'Acionar Expresso do Conhecimento',
  'Ver expresso',
  'Expresso em percurso',
  'ESCOLAS DE MARCELÂNDIA',
  'Inspecionar locomotiva',
  'Ver composição completa',
  'Expresso (teste)',
  'express-train',
  'express-config',
  'express-dev.json',
  'educationBillboard',
  'outdoor-educacional-01',
  'CITY_NETWORK_EXIT_DEV',
  'network-exit-dev',
  'city-network-map',
  'city-network-sign',
  'city-network-dialog',
  'mato-grosso-2025',
  'Boa Esperança do Norte',
  'A origem fica à vista',
  'Explore Mato Grosso',
  'Outras cidades — explorar Mato Grosso',
];
async function scan(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (/\.(?:js|css|html|map|json)$/i.test(entry.name)) {
      const content = await readFile(path, 'utf8');
      for (const term of forbidden) {
        if (entry.name.includes(term) || content.includes(term)) {
          throw new Error(
            'Código experimental da locomotiva encontrado no build: ' + path + ' / ' + term,
          );
        }
      }
    }
  }
}
await scan('dist');
console.log(
  'PASS: nenhum modelo, trilho, outdoor, mapa estadual, configuração ou controle experimental foi encontrado no build de produção.',
);
