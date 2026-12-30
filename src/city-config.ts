export type Model =
  | 'office'
  | 'paints'
  | 'apparel'
  | 'confectionery'
  | 'store'
  | 'cityhall'
  | 'waterworks'
  | 'hospital';
export type Slide = { companyId: string } | { text: string; subtitle?: string; color?: string };
export type Billboard = {
  id: string;
  enabled: boolean;
  row: string;
  column?: string | number;
  offsetX?: number;
  offsetZ: number;
  intervalSeconds: number;
  rotationDeg: number;
  slides: Slide[];
};
export type Airplane = {
  enabled: boolean;
  intervalSeconds: number;
  flightSeconds: number;
  altitude: number;
  slides: Slide[];
};
export type EnvironmentModel = 'plaza' | 'park' | 'garden' | 'playground';
export type EnvironmentInput = {
  id: string;
  lot: string;
  model: EnvironmentModel;
  enabled: boolean;
};
export type Environment = EnvironmentInput & { position: [number, number] };
export type Taxi = {
  id: string;
  name: string;
  subtitle?: string;
  description?: string;
  whatsapp: string;
  enabled: boolean;
  color: string;
  speed: number;
  routeOffset: number;
};
export const environmentModels: EnvironmentModel[] = ['plaza', 'park', 'garden', 'playground'];
export type AdBrand = {
  wordmark: string;
  color: string;
  font: 'sans' | 'serif' | 'italic';
  mark?: {
    src?: string;
    crop?: [number, number, number, number];
    circle?: boolean;
  };
};
export type CompanyInput = {
  id: string;
  name: string;
  sector: string;
  description: string;
  subtitle: string;
  url?: string;
  whatsapp?: string;
  color: string;
  lot: string;
  model: Model;
  logo?: string;
  adBrand?: AdBrand;
  rotationDeg?: number;
  kind?: 'commercial' | 'public-service';
};
export type CityConfig = {
  schemaVersion: number;
  city: { name: string; contactPhone: string; minRows: number };
  sectors: { id: string; name: string; color: string }[];
  lots: { code: string; open: boolean }[];
  companies: CompanyInput[];
  environments?: EnvironmentInput[];
  taxis?: Taxi[];
  advertising: { billboards: Billboard[]; airplane: Airplane };
};
export const models: Record<Model, number> = {
  office: 15.8,
  paints: 12.9,
  apparel: 12.9,
  confectionery: 12.9,
  store: 12,
  cityhall: 16.2,
  waterworks: 16.9,
  hospital: 13.2,
};
export const isPublicService = (c: CompanyInput) => c.kind === 'public-service';
export const isCommercial = (c: CompanyInput) => !isPublicService(c);
export type Company = CompanyInput & {
  position: [number, number];
  rotation: number;
  labelHeight: number;
  initials: string;
};
export type Plot = {
  id: string;
  name: string;
  code: string;
  position: [number, number];
  companyId?: string;
  environmentId?: string;
  tier: 'premium' | 'standard';
  open: boolean;
};
export const columns = [-72, -24, 24];
export const districtXs = [...columns, 72];
export function rowZ(index: number) {
  return index === 0 ? 24 : -19 - (index - 1) * 36;
}
// The fourth column remains the non-commercial landscape corridor. Old configs without
// a column retain their original placement rather than moving the board.
export function billboardColumn(b: Pick<Billboard, 'column'>) {
  return b.column === undefined ? 4 : Number(b.column);
}
export function billboardCell(b: Pick<Billboard, 'row' | 'column'>) {
  return b.row + String(billboardColumn(b)).padStart(2, '0');
}
export function billboardPosition(
  b: Pick<Billboard, 'row' | 'column' | 'offsetX' | 'offsetZ'>,
): [number, number] {
  // Offsets are map axes; their direction never changes when the board rotates.
  return [
    districtXs[billboardColumn(b) - 1] + (b.offsetX ?? 0),
    rowZ(b.row.charCodeAt(0) - 65) + b.offsetZ,
  ];
}
export function billboardFootprint(b: Pick<Billboard, 'rotationDeg'>) {
  const a = (b.rotationDeg * Math.PI) / 180;
  return {
    halfX: 7.65 * Math.abs(Math.cos(a)) + 0.85 * Math.abs(Math.sin(a)),
    halfZ: 7.65 * Math.abs(Math.sin(a)) + 0.85 * Math.abs(Math.cos(a)),
  };
}
export function lotPosition(code: string): [number, number] {
  return [districtXs[Number(code.slice(1)) - 1], rowZ(code.charCodeAt(0) - 65)];
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hex = (s: unknown) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const slug = (s: unknown) => typeof s === 'string' && /^[a-z0-9-]+$/.test(s);
const string = (s: unknown) => typeof s === 'string' && s.trim().length > 0;
const number = (n: unknown, min: number, max: number) =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const lotCode = (v: unknown) => typeof v === 'string' && /^[A-Z]0[1-3]$/.test(v);
const cellCode = (v: unknown) => typeof v === 'string' && /^[A-Z]0[1-4]$/.test(v);
export function validWhatsapp(value: unknown) {
  return typeof value === 'string' && /^\d{10,15}$/.test(value) && !value.startsWith('0');
}
export function whatsappLink(phone: string, message: string) {
  return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
}
// Legacy configurations render the original park, square and garden.
const legacyEnvironments: EnvironmentInput[] = [
  { id: 'jardim-avenida', lot: 'A04', model: 'park', enabled: true },
  { id: 'praca-central', lot: 'B04', model: 'plaza', enabled: true },
  { id: 'jardim', lot: 'C04', model: 'garden', enabled: true },
];
const environmentInputs = (c: CityConfig) => c.environments ?? legacyEnvironments;
const isActiveEnvironment = (e: EnvironmentInput) => e.enabled;

const localBrandPath = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^brands\/[a-zA-Z0-9_./-]+\.(svg|png|webp|jpe?g|avif)$/i.test(value) &&
  !value.includes('..');
export function validAdBrand(value: unknown): value is AdBrand {
  if (
    !isRecord(value) ||
    typeof value.wordmark !== 'string' ||
    !value.wordmark.trim() ||
    value.wordmark.length > 80 ||
    !hex(value.color) ||
    !['sans', 'serif', 'italic'].includes(String(value.font))
  )
    return false;
  if (value.mark === undefined) return true;
  if (!isRecord(value.mark)) return false;
  const mark = value.mark;
  return (
    (mark.src === undefined || localBrandPath(mark.src)) &&
    (mark.circle === undefined || typeof mark.circle === 'boolean') &&
    (mark.crop === undefined ||
      (Array.isArray(mark.crop) &&
        mark.crop.length === 4 &&
        mark.crop.every((v, i) => Number.isInteger(v) && v >= (i < 2 ? 0 : 1))))
  );
}
export function validateConfig(value: unknown): asserts value is CityConfig {
  const errors: string[] = [];
  const check = (ok: unknown, message: string) => {
    if (!ok) errors.push(message);
  };
  if (!isRecord(value)) throw Error('Configuração deve ser um objeto JSON.');
  const c = value as unknown as CityConfig;
  check(c.schemaVersion === 1, 'schemaVersion deve ser 1');
  check(
    isRecord(c.city) &&
      string(c.city.name) &&
      typeof c.city.contactPhone === 'string' &&
      /^\d{10,15}$/.test(c.city.contactPhone) &&
      Number.isInteger(c.city.minRows) &&
      number(c.city.minRows, 3, 26),
    'city: nome, telefone com DDI e minRows (3–26) são obrigatórios',
  );
  if (
    !Array.isArray(c.sectors) ||
    !Array.isArray(c.lots) ||
    !Array.isArray(c.companies) ||
    !isRecord(c.advertising)
  )
    throw Error('Configuração precisa das listas sectors, lots, companies e advertising.');
  const sectors = new Set<string>(),
    lots = new Map<string, boolean>(),
    ids = new Set<string>(),
    occupied = new Set<string>(),
    boards = new Set<string>(),
    activeBoardCells = new Set<string>(),
    publicIds = new Set<string>();
  for (const s of c.sectors) {
    if (!isRecord(s)) {
      errors.push('Setor inválido');
      continue;
    }
    check(slug(s.id) && string(s.name) && hex(s.color), 'Setor inválido: ' + s.id);
    check(!sectors.has(s.id), 'Setor duplicado: ' + s.id);
    sectors.add(s.id);
  }
  for (const l of c.lots) {
    if (!isRecord(l)) {
      errors.push('Lote inválido');
      continue;
    }
    check(
      lotCode(l.code) && typeof l.open === 'boolean',
      'Lote inválido: ' + l.code + ' (use A01–Z03 e open booleano)',
    );
    check(!lots.has(l.code), 'Lote duplicado: ' + l.code);
    lots.set(l.code, l.open);
  }
  for (const b of c.companies) {
    if (!isRecord(b)) {
      errors.push('Empresa inválida');
      continue;
    }
    check(
      slug(b.id) &&
        !b.id.startsWith('plot-') &&
        string(b.name) &&
        string(b.subtitle) &&
        string(b.description) &&
        hex(b.color),
      'Empresa inválida: ' + b.id,
    );
    check(!ids.has(b.id), 'Empresa duplicada: ' + b.id);
    ids.add(b.id);
    check(
      b.kind === undefined || b.kind === 'commercial' || b.kind === 'public-service',
      'Tipo de estabelecimento inválido: ' + b.id,
    );
    if (isPublicService(b)) publicIds.add(b.id);
    check(sectors.has(b.sector), 'Setor desconhecido: ' + b.sector);
    check(
      lots.has(b.lot) && lots.get(b.lot) === true,
      'Empresa ' + b.id + ' está em lote inexistente ou fechado: ' + b.lot,
    );
    check(!occupied.has(b.lot), 'Duas empresas no mesmo lote: ' + b.lot);
    occupied.add(b.lot);
    check(Object.hasOwn(models, b.model), 'Modelo desconhecido: ' + b.model);
    check(
      b.url === undefined || (typeof b.url === 'string' && /^https?:\/\//i.test(b.url)),
      'URL inválida: ' + b.id,
    );
    check(
      b.whatsapp === undefined || validWhatsapp(b.whatsapp),
      'WhatsApp inválido (somente dígitos, com DDI): ' + b.id,
    );
    check(
      b.logo === undefined || localBrandPath(b.logo),
      'Logo deve ser um arquivo local em brands/: ' + b.id,
    );
    check(
      b.adBrand === undefined ||
        (validAdBrand(b.adBrand) && (!b.adBrand.mark || !!(b.adBrand.mark.src || b.logo))),
      'Identidade publicitária inválida: ' + b.id,
    );
    check(
      b.rotationDeg === undefined || number(b.rotationDeg, -360, 360),
      'Rotação inválida: ' + b.id,
    );
  }
  const slides = (v: unknown, name: string) => {
    if (!Array.isArray(v) || !v.length) {
      errors.push(name + ': informe ao menos um anúncio');
      return;
    }
    for (const s of v) {
      if (!isRecord(s)) {
        errors.push(name + ': anúncio inválido');
        continue;
      }
      if ('companyId' in s) {
        check(
          typeof s.companyId === 'string' && ids.has(s.companyId),
          name + ': empresa não encontrada ' + s.companyId,
        );
        check(
          typeof s.companyId !== 'string' || !publicIds.has(s.companyId),
          name +
            ': serviço de utilidade pública não pode participar de publicidade: ' +
            s.companyId,
        );
      } else
        check(
          string(s.text) &&
            (s.subtitle === undefined || typeof s.subtitle === 'string') &&
            (s.color === undefined || hex(s.color)),
          name + ': texto/cor inválidos',
        );
    }
  };
  const environments = new Map<string, EnvironmentInput>(),
    entityIds = new Set(ids);
  if (c.environments !== undefined && !Array.isArray(c.environments))
    errors.push('environments deve ser uma lista');
  else
    for (const e of environmentInputs(c)) {
      if (!isRecord(e)) {
        errors.push('Ambiente inválido');
        continue;
      }
      check(
        slug(e.id) && !e.id.startsWith('plot-') && !entityIds.has(e.id),
        'ID de ambiente inválido/duplicado: ' + e.id,
      );
      entityIds.add(e.id);
      check(
        cellCode(e.lot) && environmentModels.includes(e.model) && typeof e.enabled === 'boolean',
        'Ambiente inválido: ' + e.id + ' (lote A01–Z04, modelo conhecido e enabled booleano)',
      );
      if (e.enabled && cellCode(e.lot)) {
        check(!environments.has(e.lot), 'Dois ambientes no mesmo lote: ' + e.lot);
        check(!occupied.has(e.lot), 'Ambiente não pode ocupar lote de empresa/serviço: ' + e.lot);
        environments.set(e.lot, e);
      }
    }
  if (c.taxis !== undefined && !Array.isArray(c.taxis)) errors.push('taxis deve ser uma lista');
  else
    for (const t of c.taxis ?? []) {
      if (!isRecord(t)) {
        errors.push('Táxi inválido');
        continue;
      }
      check(
        slug(t.id) && t.id.startsWith('taxi-') && !entityIds.has(t.id),
        'ID de táxi inválido/duplicado (use taxi-): ' + t.id,
      );
      entityIds.add(t.id);
      check(
        string(t.name) &&
          (t.subtitle === undefined || string(t.subtitle)) &&
          (t.description === undefined || string(t.description)) &&
          validWhatsapp(t.whatsapp) &&
          hex(t.color) &&
          typeof t.enabled === 'boolean' &&
          number(t.speed, 2, 10) &&
          number(t.routeOffset, 0, 0.999999),
        'Táxi inválido: ' + t.id + ' (WhatsApp com DDI, cor, speed 2–10, routeOffset 0–0.999999)',
      );
    }
  const rowCount = Math.max(
    c.city?.minRows || 3,
    ...[...lots.keys()].filter(lotCode).map((code) => code.charCodeAt(0) - 64),
    ...[...environments.keys()].map((code) => code.charCodeAt(0) - 64),
  );
  if (!Array.isArray(c.advertising.billboards))
    errors.push('advertising.billboards deve ser uma lista');
  else
    for (const b of c.advertising.billboards) {
      if (!isRecord(b)) {
        errors.push('Outdoor inválido');
        continue;
      }
      check(slug(b.id) && !boards.has(b.id), 'ID de outdoor inválido/duplicado: ' + b.id);
      boards.add(b.id);
      const validRow =
        typeof b.row === 'string' && /^[A-Z]$/.test(b.row) && b.row.charCodeAt(0) - 64 <= rowCount;
      const validColumn =
        b.column === undefined ||
        (typeof b.column === 'string' && /^[1-4]$/.test(b.column)) ||
        (typeof b.column === 'number' && Number.isInteger(b.column) && number(b.column, 1, 4));
      const validOffsetX = b.offsetX === undefined || number(b.offsetX, -16.5, 16.5);
      check(
        typeof b.enabled === 'boolean' &&
          validRow &&
          validColumn &&
          validOffsetX &&
          number(b.offsetZ, -10.5, 10.5) &&
          number(b.rotationDeg, -360, 360) &&
          number(b.intervalSeconds, 1, 300),
        'Outdoor inválido: ' +
          b.id +
          ' (linha existente, coluna 1–4, offsetX entre -16.5 e 16.5 e offsetZ entre -10.5 e 10.5)',
      );
      if (
        validRow &&
        validColumn &&
        validOffsetX &&
        number(b.rotationDeg, -360, 360) &&
        number(b.offsetZ, -10.5, 10.5)
      ) {
        const cell = billboardCell(b),
          foot = billboardFootprint(b);
        check(
          Math.abs(b.offsetZ) + foot.halfZ <= 11.5 + 1e-8 &&
            Math.abs(b.offsetX ?? 0) + foot.halfX <= 16.5 + 1e-8,
          'Outdoor ultrapassa os limites da quadra: ' + b.id,
        );
        if (b.enabled) {
          check(!activeBoardCells.has(cell), 'Já existe outdoor ativo na quadra ' + cell);
          activeBoardCells.add(cell);
          if (occupied.has(cell)) {
            const owner = c.companies.find((x) => x.lot === cell);
            check(
              !isPublicService(owner!),
              'Outdoor não pode ocupar lote de utilidade pública: ' + cell,
            );
            // Occupied commercial plots have a narrow, clear rear strip; never put a support inside a building.
            check(
              b.offsetZ + foot.halfZ <= -9.3 &&
                !(owner?.rotationDeg && Math.abs(owner.rotationDeg % 360) > 0),
              'Outdoor em lote ocupado deve ficar na faixa traseira livre (ex.: offsetZ -10.4, rotação 0), sem interseção com o edifício: ' +
                cell,
            );
          }
          // Retain the fountain and the central sculpture in the landscape corridor.
          const env = environments.get(cell);
          if (env?.model === 'plaza' || env?.model === 'playground')
            check(false, 'Outdoor não pode ocupar o mesmo lote de praça ou parquinho: ' + cell);
        }
      }
      slides(b.slides, b.id);
    }
  const a = c.advertising.airplane;
  check(
    isRecord(a) &&
      typeof a.enabled === 'boolean' &&
      number(a.flightSeconds, 8, 40) &&
      number(a.intervalSeconds, 12, 600) &&
      a.intervalSeconds > a.flightSeconds &&
      number(a.altitude, 24, 45),
    'Avião: intervalo maior que duração, altitude 24–45, duração 8–40 s',
  );
  if (isRecord(a)) slides(a.slides, 'Avião');
  if (errors.length) throw Error('Configuração inválida:\n- ' + errors.join('\n- '));
}
export function compileCity(value: unknown) {
  validateConfig(value);
  const config = value;
  const environments: Environment[] = environmentInputs(config)
    .filter(isActiveEnvironment)
    .map((e) => ({ ...e, position: lotPosition(e.lot) }));
  const taxis = (config.taxis ?? []).filter((t) => t.enabled);
  const rowCount = Math.max(
    config.city.minRows,
    ...config.lots.map((p) => p.code.charCodeAt(0) - 64),
    ...environments.map((e) => e.lot.charCodeAt(0) - 64),
  );
  const rowCenters = Array.from({ length: rowCount }, (_, i) => rowZ(i));
  const avenueZ = (rowCenters[0] + rowCenters[1]) / 2;
  const frontRoad = rowCenters[0] + 20,
    backRoad = rowCenters.at(-1)! - 20;
  const roadZs = [
    backRoad,
    ...rowCenters
      .slice(1)
      .map((z, i) => (z + rowCenters[i]) / 2)
      .reverse(),
    frontRoad,
  ];
  const cityBounds = {
    center: [0, (backRoad + frontRoad) / 2] as [number, number],
    width: 228,
    depth: frontRoad - backRoad + 32,
    roadXs: [-96, -48, 0, 48, 96],
    roadZs,
    avenueZ,
    rowCenters,
    frontRoad,
    backRoad,
    roadLength: 202,
    streetDepth: frontRoad - backRoad + 10,
    halfWidth: 114,
  };
  const companies: Company[] = config.companies.map((c) => ({
    ...c,
    position: lotPosition(c.lot),
    rotation: ((c.rotationDeg ?? 0) * Math.PI) / 180,
    labelHeight: models[c.model],
    initials: c.name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase(),
  }));
  const occupancy = new Map(companies.map((c) => [c.lot, c.id]));
  const open = new Map(config.lots.map((l) => [l.code, l.open]));
  const environmentOccupancy = new Map(environments.map((e) => [e.lot, e.id]));
  const plots: Plot[] = rowCenters.flatMap((_, r) =>
    columns.map((_, i) => {
      const code = String.fromCharCode(65 + r) + String(i + 1).padStart(2, '0');
      return {
        id: 'plot-' + code,
        code,
        name: 'Lote ' + code,
        position: lotPosition(code),
        companyId: occupancy.get(code),
        environmentId: environmentOccupancy.get(code),
        tier: r < 2 ? 'premium' : 'standard',
        open: open.get(code) === true,
      };
    }),
  );
  return {
    config,
    companies,
    taxis,
    environments,
    commercialCompanies: companies.filter(isCommercial),
    publicServices: companies.filter(isPublicService),
    plots,
    vacantPlots: plots.filter((p) => p.open && !p.companyId && !p.environmentId),
    closedPlots: plots.filter((p) => !p.open && !p.environmentId),
    cityBounds,
  };
}
/** Approach sign on the right-hand shoulder of a street entering the avenue. */
export function avenueApproachSign(
  streetX: number,
  avenueZ: number,
  side: 1 | -1,
  distance: number,
) {
  return {
    x: streetX + side * 5,
    z: avenueZ + side * distance,
    rotation: side === 1 ? 0 : Math.PI,
  };
}
/** Continuous rectangular route on the outer road, independent of city depth.
 * offset is the starting fraction of the full lap; speed is world units/second. */
export function taxiPose(
  seconds: number,
  taxi: Pick<Taxi, 'speed' | 'routeOffset'>,
  bounds: { frontRoad: number; backRoad: number },
) {
  // The front leg heads east, then north, west and south, always in the right lane.
  const laneOffset = 1.75,
    left = -96 - laneOffset,
    right = 96 + laneOffset,
    front = bounds.frontRoad + laneOffset,
    back = bounds.backRoad - laneOffset,
    w = right - left,
    d = front - back,
    total = 2 * (w + d);
  let k =
    (((taxi.routeOffset * total + Math.max(0, seconds) * taxi.speed) % total) + total) % total;
  if (k < w) return { x: left + k, z: front, rotation: Math.PI / 2 };
  k -= w;
  if (k < d) return { x: right, z: front - k, rotation: Math.PI };
  k -= d;
  if (k < w) return { x: right - k, z: back, rotation: -Math.PI / 2 };
  return { x: left, z: back + (k - w), rotation: 0 };
}
export function adIndex(elapsedSeconds: number, intervalSeconds: number, count: number) {
  return count > 0 ? Math.floor(Math.max(0, elapsedSeconds) / intervalSeconds) % count : 0;
}
export function flightPhase(elapsedSeconds: number, settings: Airplane) {
  const cycle = Math.floor(Math.max(0, elapsedSeconds) / settings.intervalSeconds);
  const local = Math.max(0, elapsedSeconds) % settings.intervalSeconds;
  return {
    visible: settings.enabled && local < settings.flightSeconds,
    progress: Math.min(1, local / settings.flightSeconds),
    slide: cycle % settings.slides.length,
  };
}

/** One aircraft, one active flight. Manual starts reset the next automatic interval,
 * keep the campaign sequence, and never interrupt a visible flight. */
export class FlightSchedule {
  private startAt = 0;
  private index = 0;
  private manual = false;
  constructor(private settings: Airplane) {}
  phase(seconds: number, reduceMotion = false) {
    const elapsed = Math.max(0, seconds - this.startAt),
      cycles = Math.floor(elapsed / this.settings.intervalSeconds);
    if (cycles > 0) {
      this.startAt += cycles * this.settings.intervalSeconds;
      this.index += cycles;
      this.manual = false;
    }
    const local = Math.max(0, seconds - this.startAt);
    return {
      visible:
        this.settings.enabled &&
        local < this.settings.flightSeconds &&
        (!reduceMotion || this.manual),
      progress: Math.min(1, local / this.settings.flightSeconds),
      slide: this.index % this.settings.slides.length,
      manual: this.manual,
    };
  }
  request(seconds: number, reduceMotion = false): 'started' | 'already-flying' | 'unavailable' {
    if (!this.settings.enabled) return 'unavailable';
    if (this.phase(seconds, reduceMotion).visible) return 'already-flying';
    this.startAt = seconds;
    this.index++;
    this.manual = true;
    return 'started';
  }
}
