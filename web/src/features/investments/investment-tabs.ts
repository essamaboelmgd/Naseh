import type { Holding } from '@/lib/api/client';

export type InvestmentTab = 'all' | 'stocks' | 'certificates' | 'crypto' | 'other';

export const TABS: readonly { value: InvestmentTab; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'stocks', label: 'أسهم' },
  { value: 'certificates', label: 'شهادات' },
  { value: 'crypto', label: 'كريبتو' },
  { value: 'other', label: 'عقارات وغيرها' },
];

const KINDS: Record<InvestmentTab, readonly Holding['kind'][]> = {
  all: ['STOCK', 'CERTIFICATE', 'CRYPTO', 'FUND'],
  stocks: ['STOCK'],
  certificates: ['CERTIFICATE'],
  crypto: ['CRYPTO'],
  other: ['REAL_ESTATE', 'OTHER', 'FUND'],
};

export const parseTab = (value: string | null): InvestmentTab =>
  TABS.find((tab) => tab.value === value)?.value ?? 'all';

export const inTab = (holding: Holding, tab: InvestmentTab) => KINDS[tab].includes(holding.kind);

/** The comma list the holdings endpoint takes for a tab. */
export const kindsFor = (tab: InvestmentTab) => KINDS[tab].join(',');

export const EMPTY_TEXT: Record<InvestmentTab, string> = {
  all: 'ضيف أسهم أو شهادة أو عملة رقمية وهتشوف قيمتها وربحها هنا.',
  stocks: 'مفيش أسهم لسه.',
  certificates: 'مفيش شهادات لسه.',
  crypto: 'مفيش عملات رقمية لسه.',
  other: 'العقارات وأي أصل بتقدّر قيمته بنفسك هتظهر هنا.',
};
