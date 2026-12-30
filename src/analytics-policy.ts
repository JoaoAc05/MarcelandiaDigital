export type Consent = 'granted' | 'denied' | 'unset';
export const consentKey = 'md-analytics-consent-v1';
export function readConsent(value: string | null): Consent {
  return value === 'granted' || value === 'denied' ? value : 'unset';
}
export function analyticsEnabled(id: string, hostname: string, hosts: readonly string[]) {
  return /^G-[A-Z0-9]{5,20}$/.test(id) && hosts.includes(hostname.toLowerCase());
}
export const eventNames = [
  'company_view',
  'company_website_click',
  'sector_filter',
  'lot_view',
  'lead_click',
  'tour_start',
  'city_ready',
  'public_service_view',
  'public_service_website_click',
  'health_action_click',
  'airplane_request',
  'company_whatsapp_click',
  'public_service_whatsapp_click',
  'taxi_view',
  'taxi_whatsapp_click',
] as const;
export const healthActions = [
  'hospital_phone',
  'hospital_whatsapp',
  'hospital_maps',
  'hospital_route',
  'ubs_page',
  'pharmacy_whatsapp',
  'pharmacy_phone',
  'pharmacy_maps',
  'pharmacy_route',
  'pharmacy_details',
  'pharmacy_page',
  'pharmacy_calendar',
  'pharmacy_source',
] as const;
export type HealthAction = (typeof healthActions)[number];
export type AnalyticsEvent = (typeof eventNames)[number];
type EventValue = string | number;
const fields: Record<AnalyticsEvent, readonly string[]> = {
  company_view: ['company_id', 'sector_id', 'selection_source'],
  company_website_click: ['company_id', 'sector_id'],
  company_whatsapp_click: ['company_id', 'sector_id'],
  public_service_whatsapp_click: ['service_id'],
  taxi_view: ['taxi_id', 'selection_source'],
  taxi_whatsapp_click: ['taxi_id'],
  sector_filter: ['sector_id'],
  lot_view: ['lot_code', 'lot_tier', 'selection_source'],
  lead_click: ['lead_source', 'lot_code', 'lot_tier'],
  tour_start: [],
  public_service_view: ['service_id', 'selection_source'],
  public_service_website_click: ['service_id'],
  health_action_click: ['service_id', 'health_action'],
  airplane_request: ['request_result'],
  city_ready: ['renderer', 'load_ms'],
};
/** Only controlled catalog identifiers/categorical values. Never send free text, search terms or contact details. */
export function eventParameters(name: AnalyticsEvent, input: Record<string, EventValue> = {}) {
  const output: Record<string, EventValue> = {};
  for (const k of fields[name]) {
    const v = input[k];
    if (k === 'load_ms' && typeof v === 'number' && Number.isFinite(v))
      output[k] = Math.max(0, Math.round(v));
    else if (k === 'health_action') {
      if (typeof v === 'string' && healthActions.includes(v as HealthAction)) output[k] = v;
    } else if (typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v)) output[k] = v;
  }
  return output;
}
export function sanitizedLocation(url: string) {
  try {
    const u = new URL(url),
      safe = new URL(u.origin + u.pathname);
    for (const key of [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'utm_id',
    ]) {
      const v = u.searchParams.get(key);
      if (v && /^[a-zA-Z0-9_.-]{1,80}$/.test(v) && !/^\d{6,}$/.test(v))
        safe.searchParams.set(key, v);
    }
    return safe.toString();
  } catch {
    return '';
  }
}
