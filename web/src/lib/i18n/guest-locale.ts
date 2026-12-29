import { useSyncExternalStore } from 'react';
import type { Locale } from './translations';

const STORAGE_KEY = 'naseh.locale';
const listeners = new Set<() => void>();

function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'ar';
  const linked = new URLSearchParams(window.location.search).get('lang');
  try {
    // A shared link's language must outlive the page it opened.
    if (linked === 'en' || linked === 'ar') localStorage.setItem(STORAGE_KEY, linked);
  } catch {
    // Storage can be blocked; the link then sets the language of this page only.
  }
  if (linked === 'en' || linked === 'ar') return linked;
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

let current = initialLocale();

export const guestLocale = (): Locale => current;

/** Reloading must not bring back the language of the link that was opened. */
function dropLinkedLocale() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('lang')) return;
  url.searchParams.delete('lang');
  window.history.replaceState(window.history.state, '', url);
}

/** Keeps the language a signed-out visitor picked, on this browser. */
export function setGuestLocale(locale: Locale) {
  current = locale;
  dropLinkedLocale();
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
