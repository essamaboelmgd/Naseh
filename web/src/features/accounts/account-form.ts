import type { Account, CreateAccount, InstitutionList } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';

type Institution = InstitutionList['institutions'][number];
export type InstitutionCode = Institution['code'];

export interface AccountFormState {
  kind: Account['kind'];
  institution: InstitutionCode | '';
  name: string;
  last4: string;
  currency: string;
  openingBalance: string;
  creditLimit: string;
  excludeFromTotal: boolean;
}

export type AccountFormErrors = Partial<
  Record<'name' | 'last4' | 'openingBalance' | 'creditLimit', string>
>;

export const CURRENCIES = ['EGP', 'USD', 'EUR', 'SAR'] as const;

export function initialAccountState(account?: Account): AccountFormState {
  if (!account) {
    return {
      kind: 'BANK',
      institution: '',
      name: '',
      last4: '',
      currency: 'EGP',
      openingBalance: '',
      creditLimit: '',
      excludeFromTotal: false,
    };
  }
  return {
    kind: account.kind,
    institution: account.institution ?? '',
    name: account.name,
    last4: account.last4 ?? '',
    currency: account.currency,
    openingBalance: account.openingBalance ? toPoundsText(account.openingBalance) : '',
    creditLimit: account.creditLimit === null ? '' : toPoundsText(account.creditLimit),
    excludeFromTotal: account.excludeFromTotal,
  };
}

/** Banks list banks, wallet accounts list wallets; cash and savings pick no institution. */
export function institutionsFor(kind: Account['kind'], all: readonly Institution[]) {
  if (kind === 'BANK' || kind === 'CREDIT_CARD' || kind === 'SAVINGS')
    return all.filter((institution) => institution.kind === 'BANK');
  if (kind === 'WALLET') return all.filter((institution) => institution.kind === 'WALLET');
  return [];
}

/** Opening balance may be zero or negative (a card that already owes money). */
function signedPounds(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '' || trimmed === '0') return 0;
  const negative = trimmed.startsWith('-') || trimmed.startsWith('−');
  const value = parsePounds(negative ? trimmed.slice(1) : trimmed);
  if (value === null) return null;
  return negative ? -value : value;
}

export function validateAccount(state: AccountFormState): AccountFormErrors {
  const errors: AccountFormErrors = {};
  if (state.name.trim().length < 2) errors.name = 'اكتب اسم للحساب.';
  if (state.last4 && !/^\d{4}$/.test(state.last4)) errors.last4 = 'آخر ٤ أرقام بس.';
  if (signedPounds(state.openingBalance) === null) errors.openingBalance = 'اكتب رقم صحيح.';
  if (state.kind === 'CREDIT_CARD' && state.creditLimit && parsePounds(state.creditLimit) === null)
    errors.creditLimit = 'اكتب الحد الائتماني رقم.';
  return errors;
}

export function toAccountBody(state: AccountFormState): CreateAccount {
  return {
    name: state.name.trim(),
    kind: state.kind,
    institution: state.institution || null,
    last4: state.last4 || null,
    currency: state.currency,
    openingBalance: signedPounds(state.openingBalance) ?? 0,
    creditLimit: state.kind === 'CREDIT_CARD' ? parsePounds(state.creditLimit) : null,
    excludeFromTotal: state.excludeFromTotal,
  };
}

export { signedPounds };
