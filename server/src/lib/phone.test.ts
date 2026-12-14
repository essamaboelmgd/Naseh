import { describe, expect, it } from 'vitest';
import { normalizeMobile } from './phone.js';

describe('normalizeMobile', () => {
  it.each([
    ['01012345678', '+201012345678'],
    ['+201012345678', '+201012345678'],
    ['00201112345678', '+201112345678'],
    ['0155 123 4567', '+201551234567'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeMobile(input)).toBe(expected);
  });

  it.each(['0223456789', '12345', 'not a number', '0101234567'])('rejects %s', (input) => {
    expect(normalizeMobile(input)).toBeNull();
  });
});
