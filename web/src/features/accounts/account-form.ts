import type { Account, CreateAccount, InstitutionList } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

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
  statementDay: string;
  dueDay: string;
  minPaymentPercent: string;
  excludeFromTotal: boolean;
}

export type AccountFormErrors = Partial<
  Record<
    | 'name'
    | 'last4'
    | 'openingBalance'
    | 'creditLimit'
    | 'statementDay'
    | 'dueDay'
    | 'minPaymentPercent',
    string
  >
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
      statementDay: '',
      dueDay: '',
      minPaymentPercent: '',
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
    statementDay: account.statementDay === null ? '' : String(account.statementDay),
    dueDay: account.dueDay === null ? '' : String(account.dueDay),
    minPaymentPercent: account.minPaymentPercent === null ? '' : String(account.minPaymentPercent),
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

export const MAX_CARD_DAY = 28;

/** An optional whole number between min and max; null when blank or out of range. */
function boundedInt(text: string, min: number, max: number): number | null {
  const normalized = text.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!/^\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return value >= min && value <= max ? value : null;
}

export function validateAccount(state: AccountFormState): AccountFormErrors {
  const errors: AccountFormErrors = {};
  if (state.name.trim().length < 2) errors.name = say('اكتب اسم للحساب.', 'Enter an account name.');
  if (state.last4 && !/^\d{4}$/.test(state.last4))
    errors.last4 = say('آخر 4 أرقام بس.', 'Enter the last 4 digits only.');
  if (signedPounds(state.openingBalance) === null)
    errors.openingBalance = say('اكتب رقم صحيح.', 'Enter a valid number.');
  if (state.kind === 'CREDIT_CARD' && state.creditLimit && parsePounds(state.creditLimit) === null)
    errors.creditLimit = say('اكتب الحد الائتماني رقم.', 'Enter a valid credit limit.');
  if (state.kind === 'CREDIT_CARD') {
    const blankOrBad = (text: string, max: number) =>
      text.trim() !== '' && boundedInt(text, 1, max) === null;
    if (blankOrBad(state.statementDay, MAX_CARD_DAY))
      errors.statementDay = say('يوم من 1 لـ 28.', 'Enter a day from 1 to 28.');
    if (blankOrBad(state.dueDay, MAX_CARD_DAY))
      errors.dueDay = say('يوم من 1 لـ 28.', 'Enter a day from 1 to 28.');
    if (blankOrBad(state.minPaymentPercent, 100))
      errors.minPaymentPercent = say('نسبة من 1 لـ 100.', 'Enter a percentage from 1 to 100.');
  }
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
    ...(state.kind === 'CREDIT_CARD'
      ? {
          statementDay: boundedInt(state.statementDay, 1, MAX_CARD_DAY),
          dueDay: boundedInt(state.dueDay, 1, MAX_CARD_DAY),
          minPaymentPercent: boundedInt(state.minPaymentPercent, 1, 100),
        }
      : {}),
  };
}

export { signedPounds };
