import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import type { Dashboard } from '@/lib/api/client';
import { SectionHeader } from './SectionHeader';

const SHOWN = 4;

export function RecentCard({ transactions }: { transactions: Dashboard['recent'] }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col gap-0.5 px-5 pt-4 pb-2">
      <SectionHeader
        title={tr('آخر العمليات')}
        action={<Link to="/transactions">{tr('كل العمليات')}</Link>}
      />
      {transactions.length === 0 ? (
        <p className="py-6 text-body text-ink-600">{tr('لسه مسجلتش عمليات الشهر ده.')}</p>
      ) : (
        transactions
          .slice(0, SHOWN)
          .map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} when="relative" />
          ))
      )}
    </Card>
  );
}
