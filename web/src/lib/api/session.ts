import type { AuthSession } from './generated';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
}

type Listener = () => void;

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || window.location.origin;

let state: SessionState = { status: 'unknown', accessToken: null };
const listeners = new Set<Listener>();
let refreshing: Promise<boolean> | null = null;
let accessExpiresAt = 0;
let refreshWindowMs = 0;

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

async function refreshCookie(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client': 'web' },
      body: '{}',
    });
    if (!response.ok) {
      session.clear();
      return false;
    }
    session.signIn((await response.json()) as AuthSession);
    return true;
  } catch {
    session.clear();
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
  shouldRefresh: () =>
    state.status === 'signed-in' && refreshWindowMs > 0 && Date.now() >= accessExpiresAt - refreshWindowMs,
  signIn: (auth: Pick<AuthSession, 'accessToken' | 'accessTokenExpiresIn'>) => {
    const lifetimeMs = Number(auth.accessTokenExpiresIn) * 1000;
    accessExpiresAt = Number.isFinite(lifetimeMs) && lifetimeMs > 0 ? Date.now() + lifetimeMs : 0;
    refreshWindowMs = Math.min(earlyMs, Math.max(0, lifetimeMs / 2)) || 0;
    set({ status: 'signed-in', accessToken: auth.accessToken });
  },
  clear: () => {
    accessExpiresAt = 0;
    refreshWindowMs = 0;
    set({ status: 'signed-out', accessToken: null });
  },
  refresh: (): Promise<boolean> => {
    refreshing ??= refreshAcrossTabs().finally(() => {
      refreshing = null;
    });
    return refreshing;
  },
};
