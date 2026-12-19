import { useTranslation } from '@/lib/i18n/useTranslation';
import { Car, CreditCard, HandCoins, Landmark, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AssetTile } from '@/features/holdings/AssetTile';
import type { NetWorth, NetWorthLiability } from '@/lib/api/client';
import { formatCount, formatDayMonth } from '@/lib/format';
import { useBalanceFormatter } from '@/features/settings/preferences';
import { INSTALLMENT_NOUN, countNoun } from '@/lib/plural';

const ICON: Record<NetWorthLiability['kind'], LucideIcon> = {
  CREDIT_CARD: CreditCard,
  OVERDRAFT: Landmark,
  DEBT: HandCoins,
  INSTALLMENT: Car,
};

function liabilitySubtitle(item: NetWorthLiability) {
  const progress =
    item.paidCount !== null && item.totalCount !== null
      ? `${formatCount(item.paidCount)} من ${countNoun(item.totalCount, INSTALLMENT_NOUN)}`
      : null;
  const parts: (string | null)[] = (() => {
    switch (item.kind) {
      case 'INSTALLMENT':
        return [progress ?? 'قسط'];
      case 'DEBT':
        return [item.personName ?? 'دين', progress];
      case 'CREDIT_CARD':
        return [
          item.last4 ? `*** ${item.last4}` : 'كارت ائتمان',
          item.dueDate ? `يستحق ${formatDayMonth(item.dueDate)}` : null,
        ];
      default:
        return ['رصيد بالسالب', item.last4 ? `*** ${item.last4}` : null];
    }
  })();
  return parts.filter(Boolean).join(' · ');
}

const liabilityHref = (item: NetWorthLiability) => {
  if (item.kind === 'DEBT') return `/debts/${item.sourceId}`;
  if (item.kind === 'INSTALLMENT') return `/recurring/${item.sourceId}`;
  return `/accounts/${item.sourceId}`;
};

export function LiabilityRows({
  items,
  currency,
}: {
  items: NetWorth['liabilities']['items'];
  currency: string;
}) {
  const balance = useBalanceFormatter();
  const { currency: currencyLabel } = useTranslation();
  return (
    <>
      {items.map((item) => (
        <Link
          key={`${item.kind}-${item.sourceId}`}
          to={liabilityHref(item)}
          className="flex items-center gap-3 py-3 hover:opacity-80"
        >
          <AssetTile icon={ICON[item.kind]} tone="gray" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-strong">{item.name}</span>
            <span className="truncate text-caption text-ink-600">{liabilitySubtitle(item)}</span>
          </span>
          <span className="tabular text-body-strong whitespace-nowrap text-danger-500">
            − {balance(item.amount)} {currencyLabel(currency)}
          </span>
        </Link>
      ))}
    </>
  );
}

/** "عليك": what is still owed, a row each. */
export function LiabilitiesPanel({
  liabilities,
  currency,
}: {
  liabilities: NetWorth['liabilities'];
  currency: string;
}) {
  const { t: tr, currency: currencyLabel } = useTranslation();
  const balance = useBalanceFormatter();
  return (
    <Card className="flex min-w-0 flex-col px-5 py-2">
      <div className="flex items-center justify-between gap-3 py-3">
        <h2 className="text-h3">{tr('عليك')}</h2>
        <span dir="ltr" className="tabular text-caption-medium text-brand-600">
          {balance(liabilities.total)} {currencyLabel(currency)}
        </span>
      </div>
      {liabilities.items.length === 0 ? (
        <p className="py-8 text-center text-caption text-ink-600">
          {tr('مفيش عليك التزامات. بالهنا.')}
        </p>
      ) : (
        <LiabilityRows items={liabilities.items} currency={currency} />
      )}
    </Card>
  );
}
