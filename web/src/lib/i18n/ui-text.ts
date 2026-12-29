import type { Locale } from './translations';

let current: Locale = 'ar';

/** Set by the app root, which remounts the pages when the language changes. */
export function setUiLocale(locale: Locale) {
  current = locale;
}

export const uiLocale = (): Locale => current;

/** For text built around a value or outside a component, which the dictionary cannot match. */
export const say = (arabic: string, english: string): string =>
  current === 'en' ? english : arabic;
