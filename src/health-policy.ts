import { validWhatsapp } from './city-config.ts';

export type ContactDetails = {
  address?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  mapsUrl?: string | null;
  routeUrl?: string | null;
};

export type Pharmacy = ContactDetails & {
  id: string;
  name: string;
  detailsUrl?: string | null;
};

export type PharmacyShift = {
  pharmacyId: string;
  startsAt: string;
  endsAt: string;
};

export type HealthConfig = {
  hospital: ContactDetails;
  ubs: { pageUrl?: string | null };
  pharmacy: {
    calendarUrl?: string | null;
    source?: string | null;
    sourceUrl?: string | null;
    updatedAt?: string | null;
    pharmacies: Pharmacy[];
    shifts: PharmacyShift[];
  };
};

const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const optional = (v: unknown, test: (value: unknown) => boolean) =>
  v === null || v === undefined || test(v);
const slug = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]+$/.test(v);
const validPhone = (v: unknown) => typeof v === 'string' && /^\+[1-9]\d{9,14}$/.test(v);

/** Links may be HTTPS or explicit local paths, never executable or protocol-relative URLs. */
export function validHealthUrl(v: unknown): v is string {
  if (!text(v) || v !== v.trim() || /[\\\s]/.test(v)) return false;
  if (/^https:\/\//i.test(v)) {
    try {
      const url = new URL(v);
      return !!url.hostname && !url.username && !url.password;
    } catch {
      return false;
    }
  }
  return (
    /^(\/|\.\/)[a-zA-Z0-9][a-zA-Z0-9_./-]*(?:[?#][^\s]*)?$/.test(v) &&
    !v.includes('..') &&
    !v.includes('//')
  );
}

/** Require a real ISO date and explicit offset; never interpret times in the visitor's timezone. */
export function healthTimestamp(v: unknown): number {
  if (typeof v !== 'string') return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if (!m) return NaN;
  const [, year, month, day, hh, mm, ss = '00'] = m;
  const d = new Date(Date.UTC(+year, +month - 1, +day));
  if (
    d.getUTCFullYear() !== +year ||
    d.getUTCMonth() !== +month - 1 ||
    d.getUTCDate() !== +day ||
    +hh > 23 ||
    +mm > 59 ||
    +ss > 59
  )
    return NaN;
  return Date.parse(v);
}

function validContact(v: unknown): boolean {
  return (
    object(v) &&
    optional(v.address, text) &&
    optional(v.phone, validPhone) &&
    optional(v.whatsapp, validWhatsapp) &&
    optional(v.mapsUrl, validHealthUrl) &&
    optional(v.routeUrl, validHealthUrl)
  );
}

export function validateHealthConfig(data: unknown): asserts data is HealthConfig {
  if (
    !object(data) ||
    !validContact(data.hospital) ||
    !object(data.ubs) ||
    !optional(data.ubs.pageUrl, validHealthUrl) ||
    !object(data.pharmacy)
  )
    throw Error('Central de saúde: revise os dados de hospital, UBS e farmácias.');
  const p = data.pharmacy;
  if (
    !optional(p.calendarUrl, validHealthUrl) ||
    !optional(p.sourceUrl, validHealthUrl) ||
    !optional(p.source, text) ||
    !optional(p.updatedAt, (v) => Number.isFinite(healthTimestamp(v))) ||
    !Array.isArray(p.pharmacies) ||
    !Array.isArray(p.shifts)
  )
    throw Error('Central de saúde: revise os links, a fonte, a atualização e a escala.');

  const ids = new Set<string>();
  for (const item of p.pharmacies) {
    if (
      !object(item) ||
      !slug(item.id) ||
      !text(item.name) ||
      !optional(item.detailsUrl, validHealthUrl) ||
      !validContact(item)
    )
      throw Error('Central de saúde: cadastro de farmácia inválido.');
    if (ids.has(item.id)) throw Error('Central de saúde: ID de farmácia duplicado.');
    ids.add(item.id);
  }
  if (p.shifts.length && (!text(p.source) || !Number.isFinite(healthTimestamp(p.updatedAt))))
    throw Error('Central de saúde: informe a fonte e a data de atualização da escala de plantões.');
  const periods: { start: number; end: number }[] = [];
  for (const item of p.shifts) {
    if (!object(item) || typeof item.pharmacyId !== 'string' || !ids.has(item.pharmacyId))
      throw Error('Central de saúde: plantão vinculado a farmácia inexistente.');
    const start = healthTimestamp(item.startsAt);
    const end = healthTimestamp(item.endsAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      throw Error('Central de saúde: plantão com datas inválidas ou sem fuso horário.');
    periods.push({ start, end });
  }
  periods.sort((a, b) => a.start - b.start);
  for (let i = 1; i < periods.length; i++)
    if (periods[i].start < periods[i - 1].end)
      throw Error('Central de saúde: existem plantões sobrepostos. Confira a escala.');
}

/** End-exclusive. A future, expired or ambiguous shift cannot expose a contact as current. */
export function activePharmacy(p: HealthConfig['pharmacy'], now: number) {
  const matches = p.shifts.filter(
    (shift) => healthTimestamp(shift.startsAt) <= now && now < healthTimestamp(shift.endsAt),
  );
  if (matches.length !== 1) return null;
  const shift = matches[0];
  const pharmacy = p.pharmacies.find((item) => item.id === shift.pharmacyId);
  return pharmacy ? { shift, pharmacy } : null;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Cuiaba',
  dateStyle: 'short',
  timeStyle: 'short',
});
export const formatHealthTime = (date: string) => dateFormat.format(healthTimestamp(date));
