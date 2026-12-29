import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setGuestLocale, useGuestLocale } from './guest-locale';

describe('guest locale', () => {
  afterEach(() => {
    act(() => setGuestLocale('ar'));
    localStorage.clear();
  });

  it('starts in Arabic, then follows and remembers what the visitor picks', () => {
    const { result } = renderHook(() => useGuestLocale());
    expect(result.current).toBe('ar');

    act(() => setGuestLocale('en'));

    expect(result.current).toBe('en');
    expect(localStorage.getItem('naseh.locale')).toBe('en');
  });
});
