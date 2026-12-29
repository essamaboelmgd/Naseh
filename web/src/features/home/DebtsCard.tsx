import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

export function DebtsCard({ debts, currency }: { debts: Dashboard['debts']; currency: string }) {
  const { t: tr } = useTranslation();
  const empty = debts.lent === 0 && debts.borrowed === 0;
  return (
    <Card className="p-5">
      <CardHeader
        title={tr('الديون')}
        action={
          <Link to="/debts" className="text-caption-medium text-brand-600 hover:underline">
            {tr(empty ? 'سجّل دين' : 'شوف الكل')}
          </Link>
        }
      />
      {empty ? (
        <p className="mt-4 text-body text-ink-600">{tr('مفيش ديون ليك ولا عليك دلوقتي.')}</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-caption text-ink-600">{tr('ليك')}</span>
              <Money value={debts.lent} currency={currency} size="m" className="text-brand-600" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-caption text-ink-600">{tr('عليك')}</span>
              <Money
                value={debts.borrowed}
                currency={currency}
                size="m"
                className="text-danger-600"
              />
            </div>
          </div>
          {debts.overdueCount > 0 && (
            <p className="mt-4 text-caption-medium text-danger-600">
              {say(
                `ديون متأخرة: ${formatCount(debts.overdueCount)}`,
                `Overdue debts: ${formatCount(debts.overdueCount)}`,
              )}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
