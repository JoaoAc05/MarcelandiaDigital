import settings from '../config/analytics.json';
import {
  analyticsEnabled,
  consentKey,
  readConsent,
  eventParameters,
  sanitizedLocation,
  type Consent,
  type AnalyticsEvent,
} from './analytics-policy';
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}
const id = (import.meta.env.VITE_GA_MEASUREMENT_ID || settings.measurementId || '')
  .trim()
  .toUpperCase();
export const analyticsAvailable = analyticsEnabled(
  id,
  window.location.hostname,
  settings.allowedHostnames,
);
// Explicit opt-in for administrator tests. Regular visitors are not placed in debug mode.
const debugMode = new URLSearchParams(window.location.search).get('analytics_debug') === '1';
const debugParameters = debugMode ? { debug_mode: true } : {};
let current: Consent = 'unset';
let initialized = false;
try {
  current = readConsent(localStorage.getItem(consentKey));
} catch {}
export const getConsent = () => current;
const disabledKey = 'ga-disable-' + id;
const setDisabled = (value: boolean) => {
  (window as unknown as Record<string, unknown>)[disabledKey] = value;
};
function start() {
  if (!analyticsAvailable || current !== 'granted' || initialized) return;
  initialized = true;
  setDisabled(false);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer!.push(arguments);
  };
  // Basic consent mode: the script and all Google requests are blocked until consent.
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('js', new Date());
  const location = sanitizedLocation(window.location.href),
    referrer = document.referrer ? sanitizedLocation(document.referrer) : '';
  window.gtag('config', id, {
    ...debugParameters,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location,
    page_referrer: referrer,
  });
  window.gtag('event', 'page_view', {
    ...debugParameters,
    send_to: id,
    page_location: location,
    page_referrer: referrer,
    page_title: document.title || 'Marcelândia Digital',
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  script.id = 'md-ga4-tag';
  document.head.appendChild(script);
}
export function setConsent(choice: 'granted' | 'denied') {
  const wasInitialized = initialized;
  current = choice;
  try {
    localStorage.setItem(consentKey, choice);
  } catch {}
  if (choice === 'granted') {
    start();
    return;
  }
  setDisabled(true);
  // On revocation, reload without any previously loaded analytics code.
  if (wasInitialized) window.location.reload();
}
export function initAnalytics() {
  if (current === 'granted') start();
  else if (analyticsAvailable) setDisabled(true);
}
export function track(name: AnalyticsEvent, params: Record<string, string | number> = {}) {
  if (!analyticsAvailable || current !== 'granted' || !initialized || !window.gtag) return;
  window.gtag('event', name, {
    ...eventParameters(name, params),
    ...debugParameters,
    send_to: id,
  });
}
