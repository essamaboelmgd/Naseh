import { describe, expect, it } from 'vitest';
import { ASSET_NOUN, CERTIFICATE_NOUN, GRAM_NOUN, SHARE_NOUN, countNoun } from './plural';

describe('countNoun', () => {
  it('says one and two as words', () => {
    expect(countNoun(1, SHARE_NOUN)).toBe('سهم واحد');
    expect(countNoun(2, SHARE_NOUN)).toBe('سهمين');
    expect(countNoun(1, CERTIFICATE_NOUN)).toBe('شهادة واحدة');
  });

  it('uses the plural from 3 to 10', () => {
    expect(countNoun(3, SHARE_NOUN)).toBe('3 أسهم');
    expect(countNoun(10, ASSET_NOUN)).toBe('10 أصول');
  });

  it('goes back to the singular from 11, with grouped western digits', () => {
    expect(countNoun(11, SHARE_NOUN)).toBe('11 سهم');
    expect(countNoun(1500, SHARE_NOUN)).toBe('1,500 سهم');
  });

  it('keeps grams singular after a number', () => {
    expect(countNoun(42, GRAM_NOUN)).toBe('42 جرام');
    expect(countNoun(5, GRAM_NOUN)).toBe('5 جرام');
  });
});
