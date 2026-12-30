import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useCardSummary } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { dueLabel } from '@/features/recurring/recurring-labels';
import type { Account } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { useBalancesHidden } from '@/features/settings/preferences';
import { say } from '@/lib/i18n/ui-text';

interface CardPanelProps {
  account: Account;
  onPay: (owed: number) => void;
}

export function CardPanel({ account, onPay }: CardPanelProps) {
  const { t: tr, locale: uiLocale, dates } = useTranslation();
  const hidden = useBalancesHidden();
  const summary = useCardSummary(account.id, true);
  if (!summary.data) return null;
  const card = summary.data;
  const utilization = card.utilizationPercent;

  return (
    <Card className="flex flex-col gap-5 p-6" aria-label={tr('ملخص الكارت')}>
      <CardHeader title={tr('ملخص الكارت')} />
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-caption text-ink-600">{tr('عليك')}</span>
          <Money value={card.owed} currency={account.currency} size="m" privateBalance />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-caption text-ink-600">{tr('المتاح')}</span>
          {card.available === null ? (
            <span className="text-body text-ink-400">{tr('من غير حد')}</span>
          ) : (
            <Money value={card.available} currency={account.currency} size="m" privateBalance />
          )}
        </div>
      </div>
      {utilization !== null && !hidden && (
        <div className="flex flex-col gap-2">
          <div
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, utilization)}
            aria-label={tr('استخدام الحد')}
            className="h-2 overflow-hidden rounded-pill bg-bg-soft"
          >
            <div
              className={`h-full rounded-pill ${utilization >= 80 ? 'bg-danger-500' : utilization >= 50 ? 'bg-warning-500' : 'bg-brand-500'}`}
              style={{ width: `${Math.min(100, Math.max(2, utilization))}%` }}
            />
          </div>
          <span className="text-caption text-ink-600">
            {say(
              `مستخدم ${formatCount(utilization)}% من الحد`,
              `Used ${formatCount(utilization)}% of the limit`,
            )}
          </span>
        </div>
      )}
      <dl className="flex flex-col gap-3 text-body">
        <Row label={tr('كشف الحساب الجاي')}>
          {card.statementDate ? dates.keyLong(card.statementDate) : tr('لسه متحددش')}
        </Row>
        <Row label={tr('ميعاد السداد')}>
          {card.dueDate ? (
            <>
              {dates.keyLong(card.dueDate)}
              {card.daysUntilDue !== null && (
                <span className="text-ink-600"> · {dueLabel(card.daysUntilDue, uiLocale)}</span>
              )}
            </>
          ) : (
            tr('لسه متحددش')
          )}
        </Row>
        <Row label={tr('الحد الأدنى للسداد')}>
          <Money value={card.minimumPayment} currency={account.currency} privateBalance />
        </Row>
      </dl>
      <Button
        disabled={account.archived}
        onClick={() => {
          onPay(card.owed);
        }}
      >
        {tr('ادفع الكارت')}
      </Button>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className="text-ink-600">{label}</dt>
      <dd className="text-body-strong">{children}</dd>
    </div>
  );
}
