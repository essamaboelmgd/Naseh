import { english } from './english';

export type Locale = 'ar' | 'en';

export function translate(locale: Locale, text: string) {
  return locale === 'en' && Object.hasOwn(english, text) ? (english[text] ?? text) : text;
}
