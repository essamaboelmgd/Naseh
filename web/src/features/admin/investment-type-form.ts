import type { InvestmentType } from '@/lib/api/client';

export type TypeKind = InvestmentType['kind'];
export type PayoutOption = InvestmentType['payoutOptions'][number];

export const KIND_LABELS: Record<TypeKind, string> = {
  GOLD: 'دهب',
  STOCK: 'أسهم',
  CERTIFICATE: 'شهادة أو وديعة بنكية',
  FUND: 'صندوق استثمار',
  YIELD_PRODUCT: 'منتج عائد على المنصة',
  REAL_ESTATE: 'عقار',
  CRYPTO: 'كريبتو',
  OTHER: 'أخرى',
};

export const PAYOUT_LABELS: Record<PayoutOption, string> = {
  DAILY: 'يومي',
  MONTHLY: 'شهري',
  QUARTERLY: 'كل 3 شهور',
  SEMI_ANNUAL: 'كل 6 شهور',
  ANNUAL: 'سنوي',
  AT_MATURITY: 'في الاستحقاق',
};

/** Payout schedules the server accepts for each kind; other kinds earn no fixed rate. */
export function payoutChoices(kind: TypeKind): PayoutOption[] {
  if (kind === 'YIELD_PRODUCT') return ['DAILY', 'MONTHLY'];
  if (kind === 'CERTIFICATE')
    return ['MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'AT_MATURITY'];
  return [];
}

export interface TypeDraft {
  kind: TypeKind;
  nameAr: string;
  nameEn: string;
  rate: string;
  payoutOptions: PayoutOption[];
}

export const emptyDraft: TypeDraft = {
  kind: 'CERTIFICATE',
  nameAr: '',
  nameEn: '',
  rate: '',
  payoutOptions: [],
};

export const draftOf = (type: InvestmentType): TypeDraft => ({
  kind: type.kind,
  nameAr: type.nameAr,
  nameEn: type.nameEn,
  rate: type.defaultAnnualRateBp === null ? '' : String(type.defaultAnnualRateBp / 100),
  payoutOptions: type.payoutOptions,
});

export type DraftResult =
  | { ok: true; rateBp: number | null; payoutOptions: PayoutOption[] }
  | { ok: false; error: 'NAME' | 'RATE' };

/** Validates a form draft; the rate is typed as a percent and sent as basis points. */
export function readDraft(draft: TypeDraft): DraftResult {
  if (!draft.nameAr.trim() || !draft.nameEn.trim()) return { ok: false, error: 'NAME' };
  const typed = draft.rate.trim();
  const percent = typed === '' ? null : Number(typed);
  if (percent !== null && (!Number.isFinite(percent) || percent <= 0 || percent > 100)) {
    return { ok: false, error: 'RATE' };
  }
  const allowed = payoutChoices(draft.kind);
  return {
    ok: true,
    rateBp: percent === null ? null : Math.round(percent * 100),
    payoutOptions: draft.payoutOptions.filter((option) => allowed.includes(option)),
  };
}
