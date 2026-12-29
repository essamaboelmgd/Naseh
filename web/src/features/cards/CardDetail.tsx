import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { useCardSummary, useRecurringList, useTransactions } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { dueLabel } from '@/features/recurring/recurring-labels';
import { useRecord } from '@/features/transactions/record-context';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import type { Account } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

function StatementBanner({ account }: { account: Account }) {
  const { t: tr, locale: uiLocale, dates } = useTranslation();
  const record = useRecord();
  const summary = useCardSummary(account.id, true);
  if (!summary.data) return null;
  const card = summary.data;
  const pay = (amount: number) => {
    record({ type: 'TRANSFER', toAccountId: account.id, ...(amount > 0 ? { amount } : {}) });
  };
  return (
    <section
      aria-label={tr('كشف الكارت')}
      className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-md bg-accent-50 p-5"
    >
      <div className="flex min-w-0 basis-full flex-col gap-1">
        <span className="text-caption-medium text-ink-600">
          {tr('آخر ميعاد للسداد ·')} {account.name}
        </span>
        <span className="text-h3 lg:text-h2">
          {card.dueDate ? dates.keyLong(card.dueDate) : tr('لسه متحددش')}
          {card.daysUntilDue !== null && ` · ${dueLabel(card.daysUntilDue, uiLocale)}`}
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-caption-medium text-ink-600">{tr('الكشف')}</span>
        <Money value={card.owed} currency={account.currency} size="l" />
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-caption-medium text-ink-600">{tr('الحد الأدنى')}</span>
        <Money value={card.minimumPayment} currency={account.currency} size="l" />
      </div>
      <div className="flex w-full gap-2.5 lg:w-auto">
        <Button
          icon={<Check />}
          disabled={account.archived || card.owed <= 0}
          onClick={() => {
            pay(card.owed);
          }}
        >
          {tr('سدّد الكشف كله')}
        </Button>
        <Button
          variant="secondary"
          disabled={account.archived || card.minimumPayment <= 0}
          onClick={() => {
            pay(card.minimumPayment);
          }}
        >
          {tr('الحد الأدنى')}
        </Button>
      </div>
    </section>
  );
}

function CardTransactions({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const recent = useTransactions({ accountId: account.id, pageSize: 6 });
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-2 p-6">
      <CardHeader
        title={tr('عمليات البطاقة')}
        action={
          <Link
            to={`/transactions?accountId=${account.id}`}
            className="text-caption-medium text-brand-600 hover:underline"
          >
            {tr('الكل')}
          </Link>
        }
      />
      <div className="-mx-3">
        {recent.data?.items.length === 0 && (
          <p className="px-3 py-6 text-body text-ink-600">
            {tr('مفيش عمليات على البطاقة دي لسه.')}
          </p>
        )}
        {recent.data?.items.map((transaction) => (
          <TransactionRow key={transaction.id} transaction={transaction} accountId={account.id} />
        ))}
      </div>
    </Card>
  );
}

function Installments({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const list = useRecurringList();
  const items = (list.data?.items ?? []).filter(
    (item) => item.account?.id === account.id && item.installment && !item.archived,
  );
  if (items.length === 0) return null;
  return (
    <Card className="flex flex-col gap-4 p-6 xl:w-[380px] xl:shrink-0">
      <CardHeader
        title={tr('أقساط على البطاقة')}
        action={<Badge tone="brand">{formatCount(items.length)}</Badge>}
      />
      <ul className="flex flex-col gap-4">
        {items.map((item) => {
          const progress = item.installment?.progressPercent ?? 0;
          return (
            <li key={item.id}>
              <Link to={`/recurring/${item.id}`} className="flex flex-col gap-2">
                <span className="flex items-center justify-between gap-3 text-body-strong">
                  <span className="truncate">{item.name}</span>
                  <Money value={item.amount} currency={item.currency} size="s" />
                </span>
                <span className="h-1.5 overflow-hidden rounded-pill bg-bg-soft">
                  <span
                    className="block h-full rounded-pill bg-brand-500"
                    style={{ width: `${String(Math.max(2, progress))}%` }}
                  />
                </span>
                <span className="text-caption text-ink-600">
                  {say(
                    `${formatCount(item.installment?.paidCount ?? 0)} من ${formatCount(item.totalInstallments ?? 0)}`,
                    `${formatCount(item.installment?.paidCount ?? 0)} of ${formatCount(item.totalInstallments ?? 0)}`,
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function CardDetail({ account }: { account: Account }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5">
      <StatementBanner account={account} />
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <CardTransactions account={account} />
        <Installments account={account} />
      </div>
    </div>
  );
}
