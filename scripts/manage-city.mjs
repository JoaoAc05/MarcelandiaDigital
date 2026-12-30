import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import {
  compileCity,
  validateConfig,
  models,
  isCommercial,
  billboardColumn,
  environmentModels,
} from '../src/city-config.ts';
import { validateHealthConfig } from '../src/health-policy.ts';
import { validateEmergencyConfig } from '../src/emergency.ts';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'config/city.json');
const load = () => JSON.parse(fs.readFileSync(file, 'utf8'));
function check(config) {
  validateConfig(config);
  validateHealthConfig(JSON.parse(fs.readFileSync(path.join(root, 'config/health.json'), 'utf8')));
  validateEmergencyConfig(
    JSON.parse(fs.readFileSync(path.join(root, 'config/emergency.json'), 'utf8')),
  );
  for (const c of config.companies)
    for (const asset of [c.logo, c.adBrand?.mark?.src])
      if (asset && !fs.existsSync(path.join(root, 'public', asset)))
        throw Error('Logo não encontrado em public/' + asset);
  return compileCity(config);
}
function save(config) {
  check(config);
  const temp = file + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(config, null, 2) + '\n');
  fs.renameSync(temp, file);
  console.log(
    'Configuração salva. Execute npm run dev para revisar e npm run build para publicar.',
  );
}
function report(config) {
  const city = check(config);
  console.log('\nEMPRESAS');
  console.table(
    city.companies.map(({ id, name, lot, model, sector, kind, url, whatsapp }) => ({
      id,
      name,
      lot,
      model,
      sector,
      kind: kind || 'commercial',
      site: !!url,
      whatsapp: !!whatsapp,
    })),
  );
  console.log('\nLOTES');
  console.table(
    city.plots.map((p) => ({
      lote: p.code,
      tipo: p.tier,
      status: p.companyId || p.environmentId || (p.open ? 'disponível' : 'fechado'),
    })),
  );
  console.log('\nAMBIENTES');
  console.table(
    (config.environments ?? city.environments).map((e) => ({
      id: e.id,
      lote: e.lot,
      modelo: e.model,
      ativo: e.enabled,
    })),
  );
  console.log('\nTÁXIS');
  console.table(
    (config.taxis ?? []).map((t) => ({
      id: t.id,
      nome: t.name,
      ativo: t.enabled,
      whatsapp: t.whatsapp,
      velocidade: t.speed,
      offset: t.routeOffset,
    })),
  );
  console.log(
    '\nRESUMO: ' +
      city.commercialCompanies.length +
      ' empresas / ' +
      city.publicServices.length +
      ' serviços / ' +
      city.taxis.length +
      ' táxis ativos / ' +
      city.vacantPlots.length +
      ' lotes disponíveis / ' +
      city.environments.length +
      ' ambientes ativos.',
  );
  console.log('\nOUTDOORS');
  console.table(
    config.advertising.billboards.map((b) => ({
      id: b.id,
      ativo: b.enabled,
      linha: b.row,
      coluna: billboardColumn(b),
      offsetX: b.offsetX ?? 0,
      offsetZ: b.offsetZ,
      rotacao: b.rotationDeg,
      intervalo: b.intervalSeconds,
      anuncios: b.slides.length,
    })),
  );
  console.log(
    'Avião:',
    config.advertising.airplane.enabled ? 'ativo' : 'inativo',
    config.advertising.airplane.intervalSeconds + ' s entre passagens',
  );
}
const cmd = process.argv[2];
if (cmd === 'validate' || cmd === 'list') {
  try {
    const config = load();
    check(config);
    if (cmd === 'list') report(config);
    else console.log('Configuração válida.');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
  process.exit();
}
if (cmd) {
  console.error('Uso: npm run manage [-- list|validate]');
  process.exit(1);
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (question, defaultValue = '') => {
  const value = (
    await rl.question(question + (defaultValue !== '' ? ' [' + defaultValue + ']' : '') + ': ')
  ).trim();
  return value || String(defaultValue);
};
const yn = async (question, value = true) => {
  const v = (await ask(question, value ? 's' : 'n')).toLowerCase();
  if (!['s', 'n', 'sim', 'não', 'nao'].includes(v)) throw Error('Responda s ou n.');
  return ['s', 'sim'].includes(v);
};
const numeric = async (q, d) => Number(await ask(q, d));
const listSlides = (slides) =>
  slides
    .map((s) =>
      'companyId' in s ? s.companyId : [s.text, s.subtitle || '', s.color || '#315a47'].join('|'),
    )
    .join('; ');
async function editSlides(current) {
  console.log(
    'IDs de empresas disponíveis: ' +
      load()
        .companies.filter(isCommercial)
        .map((c) => c.id)
        .join(', '),
  );
  console.log(
    'Separe anúncios com ponto e vírgula. Use ID da empresa ou texto|subtítulo|#cor. Exemplo: orcontec; SUA EMPRESA AQUI|Anuncie conosco|#315a47',
  );
  const v = await ask('Sequência de anúncios', listSlides(current));
  return v
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      if (!s.includes('|')) return { companyId: s };
      const [text, subtitle, color] = s.split('|');
      return { text, subtitle: subtitle || '', color: color || '#315a47' };
    });
}
async function editCompany(config) {
  const id = await ask('ID da empresa (ex.: minha-loja; existente para editar)');
  const old = config.companies.find((c) => c.id === id);
  console.log('Setores: ' + config.sectors.map((s) => s.id).join(', '));
  console.log('Modelos: ' + Object.keys(models).join(', '));
  const vacant = check(config).vacantPlots.map((p) => p.code);
  console.log('Lotes disponíveis: ' + vacant.join(', ') + (old ? ' | atual: ' + old.lot : ''));
  const c = {
    id,
    name: await ask('Nome', old?.name),
    sector: await ask('Setor', old?.sector || 'comercio'),
    lot: (await ask('Lote', old?.lot || vacant[0] || '')).toUpperCase(),
    model: await ask('Modelo', old?.model || 'store'),
    color: await ask('Cor hexadecimal', old?.color || '#5a846d'),
    subtitle: await ask('Subtítulo', old?.subtitle),
    description: await ask('Descrição', old?.description),
  };
  c.kind = (await yn(
    'Serviço de utilidade pública (sem anúncios e sem tour)?',
    old?.kind === 'public-service',
  ))
    ? 'public-service'
    : 'commercial';
  const url = await ask('URL (digite - para remover)', old?.url || '-');
  if (url !== '-') c.url = url;
  const whatsapp = await ask(
    'WhatsApp com DDI (somente dígitos; - para remover)',
    old?.whatsapp || '-',
  );
  if (whatsapp !== '-') c.whatsapp = whatsapp;
  const logo = await ask(
    'Logo dentro de public/ (ex.: brands/minha-loja.png; - sem logo)',
    old?.logo || '-',
  );
  if (logo !== '-') c.logo = logo;
  // Keep curated advertising artwork when editing unrelated company fields.
  if (old?.adBrand) {
    c.adBrand = structuredClone(old.adBrand);
    // The old crop is tied to the old catalog image. Remove stale coordinates
    // only when replacing the source image; keep an independent mark untouched.
    if (!c.adBrand.mark?.src && old.logo !== c.logo) {
      if (c.logo && c.adBrand.mark) delete c.adBrand.mark.crop;
      else delete c.adBrand.mark;
    }
  }
  c.rotationDeg = await numeric('Rotação em graus', old?.rotationDeg || 0);
  if (old) config.companies.splice(config.companies.indexOf(old), 1, c);
  else config.companies.push(c);
  save(config);
}
async function editLots(config) {
  console.log(
    'Os códigos comerciais são A01–Z03. Um ambiente ativo reserva o espaço; mova ou desative o ambiente para liberar a vaga. D01 abre uma nova linha atrás de C; os demais lotes permanecem fechados.',
  );
  const codes = (await ask('Códigos separados por vírgula'))
    .toUpperCase()
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (!codes.length) throw Error('Informe pelo menos um código.');
  const open = await yn('Abrir estes lotes?', true);
  for (const code of codes) {
    if (config.companies.some((c) => c.lot === code) && !open)
      throw Error('Lote ocupado não pode ser fechado: ' + code);
    const current = config.lots.find((p) => p.code === code);
    if (current) current.open = open;
    else config.lots.push({ code, open });
  }
  save(config);
}
async function editEnvironment(config) {
  config.environments ??= check(config).environments.map(({ position, ...e }) => e);
  console.log(
    'Ambientes: ' +
      config.environments.map((e) => e.id + ' (' + e.lot + ', ' + e.model + ')').join(', '),
  );
  console.log('Modelos: ' + environmentModels.join(', '));
  const id = await ask('ID do ambiente, novo ou existente');
  const old = config.environments.find((e) => e.id === id);
  const e = {
    id,
    lot: (await ask('Lote A01–Z04', old?.lot || 'D04')).toUpperCase(),
    model: await ask('Modelo', old?.model || 'garden'),
    enabled: await yn('Ativar ambiente?', old?.enabled ?? true),
  };
  if (old) config.environments.splice(config.environments.indexOf(old), 1, e);
  else config.environments.push(e);
  save(config);
}
async function editTaxi(config) {
  config.taxis ??= [];
  console.log('Táxis: ' + config.taxis.map((t) => t.id + ' (' + t.name + ')').join(', '));
  const id = await ask('ID do táxi (ex.: taxi-maicom), novo ou existente');
  const old = config.taxis.find((t) => t.id === id);
  const t = {
    id,
    name: await ask('Nome do prestador de transporte', old?.name),
    subtitle: await ask('Serviços (resumo)', old?.subtitle || 'Táxi e transporte'),
    description: await ask(
      'Descrição dos serviços',
      old?.description || 'Entre em contato para informações sobre o transporte.',
    ),
    whatsapp: await ask('WhatsApp com DDI (somente dígitos)', old?.whatsapp),
    enabled: await yn('Ativar táxi?', old?.enabled ?? true),
    color: await ask('Cor hexadecimal', old?.color || '#f8ce59'),
    speed: await numeric('Velocidade (2–10)', old?.speed ?? 5.2),
    routeOffset: await numeric(
      'Posição inicial no percurso (0–0.999)',
      old?.routeOffset ?? ((config.taxis.length * 0.19 + 0.1) % 1).toFixed(3),
    ),
  };
  if (old) config.taxis.splice(config.taxis.indexOf(old), 1, t);
  else config.taxis.push(t);
  save(config);
}
async function editBillboard(config) {
  console.log('Outdoors: ' + config.advertising.billboards.map((b) => b.id).join(', '));
  const id = await ask('ID do outdoor, novo ou existente');
  const old = config.advertising.billboards.find((b) => b.id === id);
  const b = {
    id,
    enabled: await yn('Ativar outdoor?', old?.enabled ?? true),
    row: (await ask('Linha da quadra (A–Z, conforme mapa)', old?.row || 'A')).toUpperCase(),
    column: await ask(
      'Coluna 1–3 (lotes) ou 4 (paisagismo)',
      String(old ? billboardColumn(old) : 4),
    ),
    offsetX: await numeric('Deslocamento X (esquerda/direita, -16.5 a 16.5)', old?.offsetX ?? 0),
    offsetZ: await numeric('Deslocamento Z (fundos/frente, -10.5 a 10.5)', old?.offsetZ ?? -8.4),
    rotationDeg: await numeric('Rotação em graus', old?.rotationDeg || 0),
    intervalSeconds: await numeric('Segundos entre anúncios', old?.intervalSeconds || 4.5),
    slides: await editSlides(
      old?.slides || [
        { text: 'SUA EMPRESA AQUI', subtitle: 'Marcelândia Digital', color: '#315a47' },
      ],
    ),
  };
  if (old) config.advertising.billboards.splice(config.advertising.billboards.indexOf(old), 1, b);
  else config.advertising.billboards.push(b);
  save(config);
}
async function editAirplane(config) {
  const a = config.advertising.airplane;
  config.advertising.airplane = {
    enabled: await yn('Ativar avião?', a.enabled),
    intervalSeconds: await numeric('Intervalo entre inícios de passagens (s)', a.intervalSeconds),
    flightSeconds: await numeric('Duração de uma passagem (s)', a.flightSeconds),
    altitude: await numeric('Altitude', a.altitude),
    slides: await editSlides(a.slides),
  };
  save(config);
}
try {
  for (;;) {
    console.log(
      '\nMARCELÂNDIA DIGITAL — GESTÃO LOCAL\n1. Listar cidade\n2. Cadastrar/editar empresa ou serviço\n3. Abrir/fechar lotes\n4. Cadastrar/editar outdoor\n5. Editar avião puxa-faixa\n6. Cadastrar/editar lote de ambiente\n7. Cadastrar/editar taxista\n0. Sair',
    );
    const option = await ask('Escolha', '0');
    if (option === '0') break;
    try {
      const config = load();
      if (option === '1') report(config);
      else if (option === '2') await editCompany(config);
      else if (option === '3') await editLots(config);
      else if (option === '4') await editBillboard(config);
      else if (option === '5') await editAirplane(config);
      else if (option === '6') await editEnvironment(config);
      else if (option === '7') await editTaxi(config);
      else console.log('Opção inválida.');
    } catch (e) {
      console.error('Nada foi salvo: ' + e.message);
    }
  }
} finally {
  rl.close();
}
