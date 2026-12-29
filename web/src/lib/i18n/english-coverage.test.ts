import { describe, expect, it } from 'vitest';
import { english } from './english';

const sources = import.meta.glob<string>(
  [
    '/src/**/*.{ts,tsx}',
    '!/src/**/*.test.{ts,tsx}',
    '!/src/lib/i18n/**',
    '!/src/lib/api/generated/**',
  ],
  { query: '?raw', import: 'default', eager: true },
);

const TRANSLATED_CALL = /\b(?:t|tr)\(\s*'([^'\n]*[\u0621-\u064A][^'\n]*)'\s*,?\s*\)/g;

describe('English copy', () => {
  it('has a translation for every Arabic text passed to the translator', () => {
    const missing = Object.entries(sources).flatMap(([file, code]) =>
      file.includes('/landing/')
        ? []
        : [...code.matchAll(TRANSLATED_CALL)]
            .map((match) => match[1] ?? '')
            .filter((text) => !Object.hasOwn(english, text))
            .map((text) => `${file}: ${text}`),
    );
    expect(missing).toEqual([]);
  });

  it('leaves no translation empty', () => {
    const empty = Object.entries(english).filter(([, text]) => !text.trim());
    expect(empty).toEqual([]);
  });
});
