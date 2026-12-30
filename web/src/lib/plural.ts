import { formatCount } from './format';
import { say } from './i18n/ui-text';

export interface NounForms {
  /** "سهم واحد": said without the number. */
  one: () => string;
  /** "سهمين". */
  two: () => string;
  /** 3 to 10: "أسهم". */
  few: () => string;
  /** 11 and up: "سهم". */
  many: () => string;
}

const FEW_LIMIT = 10;

/** Arabic counting: one and two are words, 3 to 10 take the plural, above that the singular again. */
export function countNoun(count: number, forms: NounForms) {
  if (count === 1) return forms.one();
  if (count === 2) return forms.two();
  return `${formatCount(count)} ${count <= FEW_LIMIT ? forms.few() : forms.many()}`;
}

export const ASSET_NOUN: NounForms = {
  one: () => say('أصل واحد', '1 asset'),
  two: () => say('أصلين', '2 assets'),
  few: () => say('أصول', 'assets'),
  many: () => say('أصل', 'assets'),
};
export const SHARE_NOUN: NounForms = {
  one: () => say('سهم واحد', '1 share'),
  two: () => say('سهمين', '2 shares'),
  few: () => say('أسهم', 'shares'),
  many: () => say('سهم', 'shares'),
};
export const GRAM_NOUN: NounForms = {
  one: () => say('جرام واحد', '1 gram'),
  two: () => say('جرامين', '2 grams'),
  few: () => say('جرام', 'grams'),
  many: () => say('جرام', 'grams'),
};
export const POUND_GOLD_NOUN: NounForms = {
  one: () => say('جنيه دهب واحد', '1 gold pound'),
  two: () => say('جنيهين دهب', '2 gold pounds'),
  few: () => say('جنيهات دهب', 'gold pounds'),
  many: () => say('جنيه دهب', 'gold pounds'),
};
export const CERTIFICATE_NOUN: NounForms = {
  one: () => say('شهادة واحدة', '1 certificate'),
  two: () => say('شهادتين', '2 certificates'),
  few: () => say('شهادات', 'certificates'),
  many: () => say('شهادة', 'certificates'),
};
export const INSTALLMENT_NOUN: NounForms = {
  one: () => say('قسط واحد', '1 installment'),
  two: () => say('قسطين', '2 installments'),
  few: () => say('أقساط', 'installments'),
  many: () => say('قسط', 'installments'),
};
export const ACCOUNT_NOUN: NounForms = {
  one: () => say('حساب واحد', '1 account'),
  two: () => say('حسابين', '2 accounts'),
  few: () => say('حسابات', 'accounts'),
  many: () => say('حساب', 'accounts'),
};
export const DEBT_NOUN: NounForms = {
  one: () => say('دين واحد', '1 debt'),
  two: () => say('دينين', '2 debts'),
  few: () => say('ديون', 'debts'),
  many: () => say('دين', 'debts'),
};
export const ALERT_NOUN: NounForms = {
  one: () => say('تنبيه واحد', '1 alert'),
  two: () => say('تنبيهين', '2 alerts'),
  few: () => say('تنبيهات', 'alerts'),
  many: () => say('تنبيه', 'alerts'),
};

export const CATEGORY_NOUN: NounForms = {
  one: () => say('فئة واحدة', '1 category'),
  two: () => say('فئتين', '2 categories'),
  few: () => say('فئات', 'categories'),
  many: () => say('فئة', 'categories'),
};

export const DUE_SOON_NOUN: NounForms = {
  one: () => say('ميعاد قرب', '1 due soon'),
  two: () => say('ميعادين قربوا', '2 due soon'),
  few: () => say('مواعيد قربت', 'due soon'),
  many: () => say('ميعاد قرب', 'due soon'),
};

export const MEMBER_NOUN: NounForms = {
  one: () => say('عضو واحد', '1 member'),
  two: () => say('عضوين', '2 members'),
  few: () => say('أعضاء', 'members'),
  many: () => say('عضو', 'members'),
};

export const MONTH_NOUN: NounForms = {
  one: () => say('شهر', '1 month'),
  two: () => say('شهرين', '2 months'),
  few: () => say('شهور', 'months'),
  many: () => say('شهر', 'months'),
};

export const PERSON_NOUN: NounForms = {
  one: () => say('شخص واحد', '1 person'),
  two: () => say('شخصين', '2 people'),
  few: () => say('أشخاص', 'people'),
  many: () => say('شخص', 'people'),
};

export const SUBSCRIPTION_NOUN: NounForms = {
  one: () => say('اشتراك واحد', '1 subscription'),
  two: () => say('اشتراكين', '2 subscriptions'),
  few: () => say('اشتراكات', 'subscriptions'),
  many: () => say('اشتراك', 'subscriptions'),
};

export const TRANSACTION_NOUN: NounForms = {
  one: () => say('عملية واحدة', '1 transaction'),
  two: () => say('عمليتين', '2 transactions'),
  few: () => say('عمليات', 'transactions'),
  many: () => say('عملية', 'transactions'),
};

export const PAYMENT_NOUN: NounForms = {
  one: () => say('دفعة واحدة', '1 payment'),
  two: () => say('دفعتين', '2 payments'),
  few: () => say('دفعات', 'payments'),
  many: () => say('دفعة', 'payments'),
};

export const SIGNUP_NOUN: NounForms = {
  one: () => say('تسجيل واحد', '1 signup'),
  two: () => say('تسجيلين', '2 signups'),
  few: () => say('تسجيلات', 'signups'),
  many: () => say('تسجيل', 'signups'),
};

export const USER_NOUN: NounForms = {
  one: () => say('مستخدم واحد', '1 user'),
  two: () => say('مستخدمين', '2 users'),
  few: () => say('مستخدمين', 'users'),
  many: () => say('مستخدم', 'users'),
};

export const ORDER_NOUN: NounForms = {
  one: () => say('طلب اشتراك واحد', '1 subscription request'),
  two: () => say('طلبين اشتراك', '2 subscription requests'),
  few: () => say('طلبات اشتراك', 'subscription requests'),
  many: () => say('طلب اشتراك', 'subscription requests'),
};
