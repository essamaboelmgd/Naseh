import type { Account, Transaction } from '@/lib/api/client';
import { debtMovementTitle } from '@/features/debts/debt-labels';
import { formatAmount } from '@/lib/format';
import { translate, type Locale } from '@/lib/i18n/translations';
import { say, uiLocale } from '@/lib/i18n/ui-text';

export const ACCOUNT_KIND_LABEL: Record<Account['kind'], string> = {
  BANK: 'حساب بنكي',
  WALLET: 'محفظة إلكترونية',
  CASH: 'كاش',
  CREDIT_CARD: 'كارت ائتمان',
  SAVINGS: 'توفير وشهادات',
};

export const ACCOUNT_GROUP_LABEL: Record<Account['kind'], string> = {
  BANK: 'بنوك',
  WALLET: 'محافظ إلكترونية',
  CASH: 'كاش',
  CREDIT_CARD: 'ائتمان',
  SAVINGS: 'توفير',
};

export const ACCOUNT_KINDS = Object.keys(ACCOUNT_KIND_LABEL) as Account['kind'][];

export const TYPE_LABEL: Record<Transaction['type'], string> = {
  EXPENSE: 'مصروف',
  INCOME: 'دخل',
  TRANSFER: 'تحويل',
  REFUND: 'استرجاع',
  ADJUSTMENT: 'تعديل رصيد',
  DEBT_OUT: 'دين',
  DEBT_IN: 'دين',
};

type TransactionTitleInput = Pick<Transaction, 'type' | 'title'> &
  Partial<Pick<Transaction, 'category' | 'debt'>> & {
    toAccount?: { name: string } | null;
    categoryName?: string | null;
  };

const CURRENCY_LABEL: Record<string, string> = { EGP: 'ج.م', USD: '$', EUR: '€', SAR: 'ر.س' };
const ARABIC_ONLY = new Set(['EGP', 'SAR']);
export const currencyLabel = (code: string) =>
  ARABIC_ONLY.has(code) && uiLocale() === 'en' ? code : (CURRENCY_LABEL[code] ?? code);

const DEFAULT_CATEGORY_NAMES = new Set([
  'أكل وطلبات',
  'سوبرماركت',
  'مواصلات',
  'فواتير',
  'البيت',
  'تسوق',
  'صحة',
  'ترفيه',
  'تعليم',
  'موبايل ونت',
  'هدايا ومناسبات',
  'اشتراكات',
  'رسوم',
  'أخرى',
  'مرتب',
  'شغل حر',
  'هدية',
  'استثمار',
]);

export const categoryLabel = (category: { key: string | null; name: string }, locale: Locale) =>
  category.key && DEFAULT_CATEGORY_NAMES.has(category.name)
    ? translate(locale, category.name)
    : category.name;

export const categoryName = (category: { key: string | null; name: string }) =>
  categoryLabel(category, uiLocale());

export const maskedNumber = (last4: string | null) => (last4 ? `*** ${last4}` : null);

export function transactionTitle(transaction: TransactionTitleInput) {
  if ((transaction.type === 'DEBT_OUT' || transaction.type === 'DEBT_IN') && transaction.debt) {
    return debtMovementTitle(transaction.type, transaction.debt);
  }
  if (transaction.title) return transaction.title;
  if (transaction.type === 'TRANSFER' && transaction.toAccount)
    return say(
      `تحويل لـ${transaction.toAccount.name}`,
      `Transfer to ${transaction.toAccount.name}`,
    );
  if (transaction.type === 'TRANSFER') return translate(uiLocale(), TYPE_LABEL.TRANSFER);
  if (transaction.type === 'ADJUSTMENT') return say('تعديل الرصيد', 'Balance adjustment');
  return transaction.category
    ? categoryName(transaction.category)
    : transaction.categoryName
      ? translate(uiLocale(), transaction.categoryName)
      : translate(uiLocale(), TYPE_LABEL[transaction.type]);
}

/** Money in is positive, money out is negative, from the user's point of view. */
export function signedAmount(transaction: Transaction, accountId?: string) {
  switch (transaction.type) {
    case 'EXPENSE':
    case 'DEBT_OUT':
      return -transaction.amount;
    case 'TRANSFER':
      return accountId && transaction.toAccount?.id === accountId
        ? (transaction.toAmount ?? transaction.amount)
        : -(transaction.amount + transaction.fee);
    default:
      return transaction.amount;
  }
}

export function formatSigned(value: number) {
  if (value === 0) return formatAmount(0);
  return `${value > 0 ? '+' : '−'} ${formatAmount(Math.abs(value))}`;
}
