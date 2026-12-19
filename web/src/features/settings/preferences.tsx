import { useSyncExternalStore } from 'react';
import { formatSigned } from '@/features/finance/labels';
import { formatAmount } from '@/lib/format';
import type { Theme } from './settings-api';

const THEME_KEY = 'naseh.web.theme';
const BALANCES_KEY = 'naseh.web.hide-balances';
const listeners = new Set<() => void>();
let theme: Theme = 'system';
let hidden = false;

try {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system')
    theme = savedTheme;
  hidden = localStorage.getItem(BALANCES_KEY) === 'true';
} catch {
  // Storage may be unavailable in private browsing.
}

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Keep the preference for this tab.
  }
}

export function setLocalTheme(value: Theme) {
  theme = value;
  persist(THEME_KEY, value);
  notify();
}

export function setBalancesHidden(value: boolean) {
  hidden = value;
  persist(BALANCES_KEY, String(value));
  notify();
}

export const useLocalTheme = () => useSyncExternalStore(subscribe, () => theme);
export const useBalancesHidden = () => useSyncExternalStore(subscribe, () => hidden);

export function useBalanceFormatter() {
  const hide = useBalancesHidden();
  return (value: number, signed = false) =>
    hide ? '••••' : signed ? formatSigned(value) : formatAmount(value);
}
