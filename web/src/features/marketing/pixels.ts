type Consent = 'granted' | 'denied';

interface MetaPixel {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: MetaPixel;
  loaded: boolean;
  version: string;
}

interface TikTokPixel extends Array<unknown> {
  page: () => void;
  track: (event: string) => void;
  _i?: Record<string, unknown[]>;
  _t?: Record<string, number>;
  _o?: Record<string, unknown>;
}

type PixelWindow = Window & {
  fbq?: MetaPixel;
  _fbq?: MetaPixel;
  ttq?: TikTokPixel;
  TiktokAnalyticsObject?: string;
};

const CONSENT_KEY = 'naseh.ad-consent';
const META_SCRIPT = 'https://connect.facebook.net/en_US/fbevents.js';
const TIKTOK_SCRIPT = 'https://analytics.tiktok.com/i18n/pixel/events.js';

const valid = (id: unknown, pattern: RegExp) =>
  typeof id === 'string' && pattern.test(id) ? id : null;

const META_ID = valid(import.meta.env.VITE_META_PIXEL_ID, /^\d{6,20}$/);
const TIKTOK_ID = valid(import.meta.env.VITE_TIKTOK_PIXEL_ID, /^[A-Z0-9]{10,40}$/);

export const pixelsConfigured = META_ID !== null || TIKTOK_ID !== null;

let loaded = false;

export function adConsent(): Consent | null {
  try {
    const saved = localStorage.getItem(CONSENT_KEY);
    return saved === 'granted' || saved === 'denied' ? saved : null;
  } catch {
    return null;
  }
}

function addScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function loadMeta(id: string) {
  const page = window as PixelWindow;
  if (page.fbq) return;
  const queue: unknown[][] = [];
  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else queue.push(args);
  }) as MetaPixel;
  Object.assign(fbq, { queue, push: fbq, loaded: true, version: '2.0' });
  page.fbq = fbq;
  page._fbq = fbq;
  addScript(META_SCRIPT);
  // Automatic events would read buttons and form fields; only the events below may be sent.
  fbq('set', 'autoConfig', false, id);
  fbq('init', id);
}

function loadTikTok(id: string) {
  const page = window as PixelWindow;
  if (page.ttq) return;
  const calls: unknown[] = [];
  const ttq = Object.assign(calls, {
    page: () => {
      calls.push(['page']);
    },
    track: (event: string) => {
      calls.push(['track', event]);
    },
    _i: { [id]: Object.assign([], { _u: TIKTOK_SCRIPT }) },
    _t: { [id]: Date.now() },
    _o: { [id]: {} },
  }) as TikTokPixel;
  page.TiktokAnalyticsObject = 'ttq';
  page.ttq = ttq;
  addScript(`${TIKTOK_SCRIPT}?sdkid=${id}&lib=ttq`);
}

/** Loads the pixels after consent, then counts this page. Without IDs or consent nothing loads. */
export function trackPageView() {
  if (!pixelsConfigured || adConsent() !== 'granted') return;
  if (!loaded) {
    loaded = true;
    if (META_ID) loadMeta(META_ID);
    if (TIKTOK_ID) loadTikTok(TIKTOK_ID);
  }
  const page = window as PixelWindow;
  page.fbq?.('track', 'PageView');
  page.ttq?.page();
}

/** Reports that someone joined, without their name, number, email or city. */
export function trackWaitlistJoin() {
  if (!loaded || adConsent() !== 'granted') return;
  const page = window as PixelWindow;
  page.fbq?.('track', 'Lead');
  page.ttq?.track('CompleteRegistration');
}

export function saveAdConsent(consent: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    return;
  }
  if (consent === 'granted') trackPageView();
}
