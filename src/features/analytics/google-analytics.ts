const GOOGLE_TAG_SCRIPT_ID = 'madggardens-google-analytics';

type GtagCommand = [command: string, ...args: unknown[]];

declare global {
  interface Window {
    dataLayer?: GtagCommand[];
    gtag?: (...args: GtagCommand) => void;
  }
}

let loadedMeasurementId: string | null = null;
let lastTrackedUrl: string | null = null;

const deniedConsent = {
  ad_personalization: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  analytics_storage: 'denied',
} as const;

export function isGoogleAnalyticsMeasurementId(value: string) {
  return /^G-[A-Z0-9]+$/i.test(value);
}

function ensureGtag() {
  window.dataLayer ??= [];
  window.gtag ??= function gtag() {
    // gtag.js expects the Arguments object used by Google's official snippet.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments as unknown as GtagCommand);
  };
  return window.gtag;
}

export function enableGoogleAnalytics(measurementId: string) {
  if (!isGoogleAnalyticsMeasurementId(measurementId)) return false;
  if (loadedMeasurementId === measurementId) {
    ensureGtag()('consent', 'update', {
      ...deniedConsent,
      analytics_storage: 'granted',
    });
    return true;
  }

  const gtag = ensureGtag();
  gtag('consent', 'default', deniedConsent);
  gtag('consent', 'update', {
    ...deniedConsent,
    analytics_storage: 'granted',
  });
  gtag('js', new Date());
  gtag('config', measurementId, {
    allow_ad_personalization_signals: false,
    allow_google_signals: false,
    send_page_view: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.id = GOOGLE_TAG_SCRIPT_ID;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.append(script);
  loadedMeasurementId = measurementId;
  return true;
}

export function trackGoogleAnalyticsPageView(measurementId: string, pagePath: string) {
  if (loadedMeasurementId !== measurementId || lastTrackedUrl === pagePath) return;

  ensureGtag()('event', 'page_view', {
    page_location: window.location.href,
    page_path: pagePath,
    page_title: document.title,
  });
  lastTrackedUrl = pagePath;
}

function expireCookie(name: string, domain?: string) {
  const domainAttribute = domain ? `; Domain=${domain}` : '';
  document.cookie = `${name}=; Max-Age=0; Path=/${domainAttribute}; SameSite=Lax`;
}

export function disableGoogleAnalytics() {
  if (window.gtag) window.gtag('consent', 'update', deniedConsent);

  for (const cookie of document.cookie.split(';')) {
    const name = cookie.trim().split('=')[0];
    if (name !== '_ga' && !name.startsWith('_ga_')) continue;

    expireCookie(name);
    const hostnameParts = window.location.hostname.split('.');
    for (let index = 0; index < hostnameParts.length - 1; index += 1) {
      expireCookie(name, `.${hostnameParts.slice(index).join('.')}`);
    }
  }

  lastTrackedUrl = null;
}

export function resetGoogleAnalyticsForTests() {
  loadedMeasurementId = null;
  lastTrackedUrl = null;
}
