export interface Campaign {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
}

const STORAGE_KEY = 'naseh.campaign';
const VISIT_KEY = 'naseh.visit-counted';
const KEEP_FOR_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_TAG_LENGTH = 100;
const TAGS = {
  utmSource: 'utm_source',
  utmMedium: 'utm_medium',
  utmCampaign: 'utm_campaign',
  utmContent: 'utm_content',
} as const;

/** In-app browsers may block storage, so the tags of this page load are also kept in memory. */
let inMemory: Campaign | null = null;
let visitCounted = false;

function readTags(search: string): Campaign | null {
  const params = new URLSearchParams(search);
  const tags = Object.entries(TAGS).flatMap(([key, param]) => {
    const value = params.get(param)?.trim().slice(0, MAX_TAG_LENGTH);
    return value ? [[key, value] as const] : [];
  });
  return tags.length > 0 ? Object.fromEntries(tags) : null;
}

/** Remembers where the visitor came from; the latest tagged link wins. */
export function captureCampaign(search: string) {
  const campaign = readTags(search);
  if (!campaign) return;
  inMemory = campaign;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaign, at: Date.now() }));
  } catch {
    return;
  }
}

function storedCampaign(): Campaign | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return null;
    const { campaign, at } = saved as { campaign?: unknown; at?: unknown };
    if (typeof at !== 'number' || Date.now() - at > KEEP_FOR_MS) return null;
    if (typeof campaign !== 'object' || campaign === null) return null;
    const known = Object.entries(campaign).filter(
      ([key, value]) => key in TAGS && typeof value === 'string',
    );
    return Object.fromEntries(known);
  } catch {
    return null;
  }
}

export const currentCampaign = (): Campaign => inMemory ?? storedCampaign() ?? {};

function outsideReferrer(): string | undefined {
  try {
    const { host } = new URL(document.referrer);
    return host === window.location.host ? undefined : host;
  } catch {
    return undefined;
  }
}

/** Sent once, with the request that creates the account; the server ignores it for existing people. */
export function signupAttribution() {
  const referrer = outsideReferrer();
  return { ...currentCampaign(), ...(referrer ? { referrer } : {}), client: 'web' as const };
}

function alreadyCounted() {
  if (visitCounted) return true;
  try {
    return sessionStorage.getItem(VISIT_KEY) !== null;
  } catch {
    return false;
  }
}

/** Counts one visit per browser tab. It sends campaign tags only, nothing about the visitor. */
export async function countVisit() {
  if (alreadyCounted()) return;
  visitCounted = true;
  try {
    sessionStorage.setItem(VISIT_KEY, '1');
  } catch {
    // The in-memory flag above still stops repeats in this page load.
  }
  const { utmSource, utmCampaign } = currentCampaign();
  const { postPublicVisit } = await import('@/lib/api/client');
  await postPublicVisit({
    body: { ...(utmSource ? { utmSource } : {}), ...(utmCampaign ? { utmCampaign } : {}) },
  });
}

/** Test seam: forgets the page-load memory. */
export function resetCampaignMemory() {
  inMemory = null;
  visitCounted = false;
}
