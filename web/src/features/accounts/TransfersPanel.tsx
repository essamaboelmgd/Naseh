import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowLeftRight } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { useTransactions } from '@/features/finance/hooks';
import { IconBadge } from '@/features/finance/icons';
import type { Transaction } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';

export function TransfersPanel() {
  const { t: tr } = useTranslation();
  const transfers = useTransactions({ type: 'TRANSFER', pageSize: 4 });
  const items = transfers.data?.items ?? [];
  return (
    <Card className="flex min-w-0 flex-col gap-0.5 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{tr('تحويلات بين حساباتك')}</h2>
        <Link to="/transactions" className="text-caption-medium text-brand-600 hover:underline">
          {tr('الكل')}
        </Link>
      </div>
      {transfers.data && items.length === 0 ? (
        <p className="py-6 text-body text-ink-600">{tr('لسه مفيش تحويلات بين حساباتك.')}</p>
      ) : (
        items.map((transfer) => <Row key={transfer.id} transfer={transfer} />)
      )}
    </Card>
  );
}

function Row({ transfer }: { transfer: Transaction }) {
  const { t: tr, dates, currency } = useTranslation();
  const money = (value: number) => `${formatAmount(value)} ${currency(transfer.currency)}`;
  return (
    <div className="flex items-center gap-3 py-2">
      <IconBadge icon={ArrowLeftRight} tone="gray" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body-strong">
          {transfer.title ??
            say(
              `من ${transfer.account.name} إلى ${transfer.toAccount?.name ?? ''}`,
              `From ${transfer.account.name} to ${transfer.toAccount?.name ?? ''}`,
            )}
        </span>
        <span className="truncate text-caption text-ink-600">
          {dates.dayMonth(transfer.occurredAt)} · {tr('رسوم')} {formatAmount(transfer.fee)}
        </span>
      </span>
      <span className="tabular text-body-strong text-ink-600">{money(transfer.amount)}</span>
    </div>
  );
}
