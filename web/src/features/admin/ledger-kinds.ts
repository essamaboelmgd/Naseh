import type { LedgerEntry } from '@/lib/api/client';

export type LedgerKind = LedgerEntry['kind'];

export const LEDGER_KIND = {
  EXPENSE: { label: 'مصروف', plural: 'مصاريف', add: 'سجّل مصروف' },
  AD_SPEND: { label: 'إعلان', plural: 'إعلانات', add: 'سجّل صرف إعلان' },
  DISTRIBUTION: { label: 'توزيع أرباح', plural: 'توزيع أرباح', add: 'سجّل توزيع' },
} as const satisfies Record<LedgerKind, { label: string; plural: string; add: string }>;

export const LEDGER_KINDS = Object.keys(LEDGER_KIND) as LedgerKind[];

/** What the row is about, in the words the admin typed. */
export const ledgerTitle = (entry: LedgerEntry): string | null =>
  entry.kind === 'AD_SPEND'
    ? [entry.utmSource, entry.utmCampaign].filter(Boolean).join(' · ') || null
    : (entry.partner ?? entry.category);
