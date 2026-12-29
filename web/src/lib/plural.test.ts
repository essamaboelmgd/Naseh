import { describe, expect, it } from 'vitest';
import { setUiLocale } from './i18n/ui-text';
import {
  ASSET_NOUN,
  CERTIFICATE_NOUN,
  DEBT_NOUN,
  GRAM_NOUN,
  MEMBER_NOUN,
  MONTH_NOUN,
  PERSON_NOUN,
  SHARE_NOUN,
  SUBSCRIPTION_NOUN,
  countNoun,
} from './plural';

describe('countNoun', () => {
  it('formats Arabic singular, dual, few and many forms, including zero', () => {
    setUiLocale('ar');
    expect(countNoun(0, MEMBER_NOUN)).toBe('0 أعضاء');
    expect(countNoun(1, MEMBER_NOUN)).toBe('عضو واحد');
    expect(countNoun(2, MEMBER_NOUN)).toBe('عضوين');
    expect(countNoun(3, MEMBER_NOUN)).toBe('3 أعضاء');
    expect(countNoun(11, MEMBER_NOUN)).toBe('11 عضو');
    expect(countNoun(1, ASSET_NOUN)).toBe('أصل واحد');
    expect(countNoun(0, DEBT_NOUN)).toBe('0 ديون');
    expect(countNoun(1, PERSON_NOUN)).toBe('شخص واحد');
    expect(countNoun(3, PERSON_NOUN)).toBe('3 أشخاص');
  });

  it('uses singular English nouns for one and plural nouns for other counts', () => {
    setUiLocale('en');
    expect(countNoun(0, SUBSCRIPTION_NOUN)).toBe('0 subscriptions');
    expect(countNoun(1, SUBSCRIPTION_NOUN)).toBe('1 subscription');
    expect(countNoun(2, SUBSCRIPTION_NOUN)).toBe('2 subscriptions');
    expect(countNoun(1, PERSON_NOUN)).toBe('1 person');
    expect(countNoun(3, PERSON_NOUN)).toBe('3 people');
    expect(countNoun(0, ASSET_NOUN)).toBe('0 assets');
    expect(countNoun(1, ASSET_NOUN)).toBe('1 asset');
    expect(countNoun(0, DEBT_NOUN)).toBe('0 debts');
    expect(countNoun(1, MEMBER_NOUN)).toBe('1 member');
    expect(countNoun(11, MONTH_NOUN)).toBe('11 months');
    setUiLocale('ar');
  });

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
