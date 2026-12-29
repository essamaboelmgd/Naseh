import { afterEach, describe, expect, it } from 'vitest';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { transactionTitle } from './labels';

afterEach(() => setUiLocale('ar'));

describe('transactionTitle', () => {
  it('gives a transfer without a saved title the same localized fallback everywhere', () => {
    setUiLocale('en');
    expect(transactionTitle({ type: 'TRANSFER', title: null, categoryName: null })).toBe(
      'Transfer',
    );
  });
});
