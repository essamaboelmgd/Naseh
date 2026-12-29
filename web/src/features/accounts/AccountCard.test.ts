import { afterEach, describe, expect, it } from 'vitest';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { creditUsedText } from './credit-used-text';

afterEach(() => setUiLocale('ar'));

describe('credit card usage copy', () => {
  it('uses the credit amount and limit in an English sentence', () => {
    setUiLocale('en');
    const balance = (value: number) => value.toLocaleString('en-US');
    expect(creditUsedText(1680, 30000, balance)).toBe('Used 1,680 of 30,000');
    expect(creditUsedText(1680, null, balance)).toBe('Used 1,680');
  });
});
