import { useSyncExternalStore } from 'react';
import type { Locale } from './translations';

const STORAGE_KEY = 'naseh.locale';
const listeners = new Set<() => void>();

function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'ar';
  if (new URLSearchParams(window.location.search).get('lang') === 'en') return 'en';
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

let current = initialLocale();

export const guestLocale = (): Locale => current;

/** Keeps the language a signed-out visitor picked, on this browser. */
export function setGuestLocale(locale: Locale) {
  current = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Storage can be blocked; the choice then lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useGuestLocale = (): Locale =>
  useSyncExternalStore(subscribe, guestLocale, () => 'ar' as const);
