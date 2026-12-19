import { formatCount } from './format';

export interface NounForms {
  /** "سهم واحد": said without the number. */
  one: string;
  /** "سهمين". */
  two: string;
  /** 3 to 10: "أسهم". */
  few: string;
  /** 11 and up: "سهم". */
  many: string;
}

const FEW_LIMIT = 10;

/** Arabic counting: one and two are words, 3 to 10 take the plural, above that the singular again. */
export function countNoun(count: number, forms: NounForms) {
  if (count === 1) return forms.one;
  if (count === 2) return forms.two;
  return `${formatCount(count)} ${count <= FEW_LIMIT ? forms.few : forms.many}`;
}

export const ASSET_NOUN: NounForms = { one: 'أصل واحد', two: 'أصلين', few: 'أصول', many: 'أصل' };
export const SHARE_NOUN: NounForms = { one: 'سهم واحد', two: 'سهمين', few: 'أسهم', many: 'سهم' };
export const GRAM_NOUN: NounForms = { one: 'جرام واحد', two: 'جرامين', few: 'جرام', many: 'جرام' };
export const POUND_GOLD_NOUN: NounForms = {
  one: 'جنيه دهب واحد',
  two: 'جنيهين دهب',
  few: 'جنيهات دهب',
  many: 'جنيه دهب',
};
export const CERTIFICATE_NOUN: NounForms = {
  one: 'شهادة واحدة',
  two: 'شهادتين',
  few: 'شهادات',
  many: 'شهادة',
};
export const INSTALLMENT_NOUN: NounForms = {
  one: 'قسط واحد',
  two: 'قسطين',
  few: 'أقساط',
  many: 'قسط',
};
export const ACCOUNT_NOUN: NounForms = {
  one: 'حساب واحد',
  two: 'حسابين',
  few: 'حسابات',
  many: 'حساب',
};
export const DEBT_NOUN: NounForms = { one: 'دين واحد', two: 'دينين', few: 'ديون', many: 'دين' };
export const ALERT_NOUN: NounForms = {
  one: 'تنبيه واحد',
  two: 'تنبيهين',
  few: 'تنبيهات',
  many: 'تنبيه',
};
