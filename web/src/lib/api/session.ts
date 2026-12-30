import { clearFinancialKeys, setFinancialOwner } from './financial-key';
import type { AuthSession } from './generated';
import { clearAllDrafts, DRAFT_LOGOUT_KEY } from '@/features/offline/draft-store';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  expired?: boolean;
  suspended?: boolean;
}

type Listener = () => void;

const PAGE_ORIGIN = typeof window === 'undefined' ? '' : window.location.origin;
const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || PAGE_ORIGIN;

let state: SessionState = { status: 'unknown', accessToken: null };
const listeners = new Set<Listener>();
const ACTIVE_SESSION = 'naseh.session.active';

function rememberSession(active?: boolean) {
  try {
    if (active === true) sessionStorage.setItem(ACTIVE_SESSION, '1');
    if (active === false) sessionStorage.removeItem(ACTIVE_SESSION);
    return sessionStorage.getItem(ACTIVE_SESSION) === '1';
  } catch {
    return false;
  }
}
let refreshing: Promise<boolean> | null = null;
let accessExpiresAt = 0;
let refreshWindowMs = 0;
let ownerId: string | null = null;
let currencyRevision: number | null = null;
let generation = 0;

const configuredEarlySeconds = Number(import.meta.env.VITE_REFRESH_EARLY_SECONDS ?? 30);
const earlyMs = Number.isFinite(configuredEarlySeconds)
  ? Math.min(300, Math.max(0, configuredEarlySeconds)) * 1000
  : 30_000;

function set(next: SessionState) {
  state = next;
  listeners.forEach((listener) => {
    listener();
  });
}

export async function isSuspended(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  const body = (await response
    .clone()
    .json()
    .catch(() => null)) as { error?: { code?: string } } | null;
  return body?.error?.code === 'ACCOUNT_SUSPENDED';
}

async function refreshCookie(): Promise<boolean> {
  const started = generation;
  try {
    const response = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client': 'web' },
      body: '{}',
    });
    if (started !== generation) return false;
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        const expired = state.status === 'signed-in' || rememberSession();
        if (state.status === 'signed-in') await clearAllDrafts().catch(() => undefined);
        const suspended = await isSuspended(response);
        if (started === generation) session.clear(expired, suspended);
      } else if (state.status !== 'signed-in') session.clear();
      return false;
    }
    const auth = (await response.json()) as AuthSession;
    if (started !== generation) return false;
    if (ownerId && ownerId !== auth.user.id) {
      await clearAllDrafts().catch(() => undefined);
      if (started === generation) session.clear();
      return false;
    }
    session.signIn(auth);
    return true;
  } catch {
    // Keep an active in-memory session for local drafts during a network outage.
    if (started === generation && state.status !== 'signed-in') session.clear();
    return false;
  }
}

function refreshAcrossTabs(): Promise<boolean> {
  const locks = (navigator as { locks?: LockManager }).locks;
  if (!locks) return refreshCookie();
  return locks.request(`naseh-refresh:${API_URL}`, refreshCookie).catch(() => refreshCookie());
}

export const session = {
  apiUrl: API_URL,
  getSnapshot: () => state,
  subscribe: (listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  accessToken: () => state.accessToken,
  currencyRevision: () => currencyRevision,
  adoptCurrencyRevision: (revision: number) => {
    currencyRevision = revision;
  },
  shouldRefresh: () =>
    state.status === 'signed-in' &&
    refreshWindowMs > 0 &&
    Date.now() >= accessExpiresAt - refreshWindowMs,
  signIn: (
    auth: Pick<AuthSession, 'accessToken' | 'accessTokenExpiresIn'> & {
      user?: { id: string; currencyRevision?: number };
    },
  ) => {
    generation++;
    if (auth.user?.id && ownerId && auth.user.id !== ownerId) clearFinancialKeys();
    if (!ownerId || ownerId !== auth.user?.id)
      currencyRevision = auth.user?.currencyRevision ?? null;
    ownerId = auth.user?.id ?? ownerId;
    rememberSession(true);
    setFinancialOwner(ownerId);
    const lifetimeMs = auth.accessTokenExpiresIn * 1000;
    accessExpiresAt = Number.isFinite(lifetimeMs) && lifetimeMs > 0 ? Date.now() + lifetimeMs : 0;
    refreshWindowMs = Math.min(earlyMs, Math.max(0, lifetimeMs / 2)) || 0;
    set({ status: 'signed-in', accessToken: auth.accessToken });
  },
  clear: (expired = false, suspended = false) => {
    generation++;
    clearFinancialKeys();
    ownerId = null;
    currencyRevision = null;
    accessExpiresAt = 0;
    refreshWindowMs = 0;
    rememberSession(false);
    set({ status: 'signed-out', accessToken: null, expired, suspended });
  },
  endSuspended: async () => {
    const started = generation;
    await clearAllDrafts().catch(() => undefined);
    if (started === generation) session.clear(true, true);
  },
  refresh: (): Promise<boolean> => {
    refreshing ??= refreshAcrossTabs().finally(() => {
      refreshing = null;
    });
    return refreshing;
  },
};

// The public pages are also rendered to HTML at build time, where there is no window.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === DRAFT_LOGOUT_KEY && event.newValue) session.clear();
  });
