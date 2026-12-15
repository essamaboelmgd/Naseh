import {
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { signedPounds, type InstitutionCode } from '@/features/accounts/account-form';
import type { Tone } from '@/features/finance/tones';
import type { Account, CreateAccount } from '@/lib/api/client';

export interface AccountChoice {
  key: string;
  label: string;
  kind: Account['kind'];
  institution: InstitutionCode | null;
  icon: LucideIcon;
  tone: Tone;
  /** The tile stands for an account the person names themselves. */
  custom?: boolean;
}

export const ACCOUNT_CHOICES: readonly AccountChoice[] = [
  { key: 'cib', label: 'CIB', kind: 'BANK', institution: 'cib', icon: Landmark, tone: 'blue' },
  {
    key: 'instapay',
    label: 'إنستاباي',
    kind: 'WALLET',
    institution: 'instapay',
    icon: Wallet,
    tone: 'green',
  },
  {
    key: 'vodafone',
    label: 'فودافون كاش',
    kind: 'WALLET',
    institution: 'vodafone_cash',
    icon: Smartphone,
    tone: 'red',
  },
  { key: 'cash', label: 'نقدي', kind: 'CASH', institution: null, icon: Banknote, tone: 'gray' },
  {
    key: 'nbe',
    label: 'البنك الأهلي',
    kind: 'BANK',
    institution: 'nbe',
    icon: Landmark,
    tone: 'blue',
  },
  {
    key: 'misr',
    label: 'بنك مصر',
    kind: 'BANK',
    institution: 'banque_misr',
    icon: Landmark,
    tone: 'blue',
  },
  {
    key: 'card',
    label: 'بطاقة ائتمان',
    kind: 'CREDIT_CARD',
    institution: null,
    icon: CreditCard,
    tone: 'violet',
  },
  {
    key: 'other',
    label: '+ حساب تاني',
    kind: 'BANK',
    institution: null,
    icon: Plus,
    tone: 'gray',
    custom: true,
  },
];

export interface AccountDraft {
  selected: boolean;
  balance: string;
  name: string;
}

export type Drafts = Readonly<Record<string, AccountDraft>>;

export const EMPTY_DRAFT: AccountDraft = { selected: false, balance: '', name: '' };

export const draftOf = (drafts: Drafts, key: string) => drafts[key] ?? EMPTY_DRAFT;

export const selectedChoices = (drafts: Drafts) =>
  ACCOUNT_CHOICES.filter((choice) => draftOf(drafts, choice.key).selected);

/** A card balance is money owed, however it was typed. */
function openingBalance(choice: AccountChoice, draft: AccountDraft) {
  const value = signedPounds(draft.balance);
  if (value === null) return null;
  return choice.kind === 'CREDIT_CARD' ? -Math.abs(value) : value;
}

export function draftError(choice: AccountChoice, draft: AccountDraft) {
  if (choice.custom && draft.name.trim().length < 2) return 'اكتب اسم للحساب.';
  if (openingBalance(choice, draft) === null) return 'اكتب رصيد صحيح.';
  return null;
}

/** Echoes what was typed so far; what a card owes is not part of «فلوسك». */
export const typedTotal = (drafts: Drafts) =>
  selectedChoices(drafts)
    .filter((choice) => choice.kind !== 'CREDIT_CARD')
    .reduce((sum, choice) => sum + (signedPounds(draftOf(drafts, choice.key).balance) ?? 0), 0);

export function toNewAccount(
  choice: AccountChoice,
  draft: AccountDraft,
  currency: string,
): CreateAccount {
  return {
    name: choice.custom ? draft.name.trim() : choice.label,
    kind: choice.kind,
    institution: choice.institution,
    currency,
    openingBalance: openingBalance(choice, draft) ?? 0,
  };
}
