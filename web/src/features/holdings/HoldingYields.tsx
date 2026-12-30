import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { currencyLabel } from '@/features/finance/labels';
import type { HoldingDetail } from '@/lib/api/client';
import { formatAmount, formatDate } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { DistributionDialog, type DistributionTask } from './DistributionDialog';

export function HoldingYields({ detail }: { detail: HoldingDetail }) {
  const { t: tr } = useTranslation();
  const [task, setTask] = useState<DistributionTask | null>(null);
  const { holding, yields } = detail;
  const supported =
    holding.kind === 'STOCK' || holding.kind === 'FUND' || holding.kind === 'CERTIFICATE';
  if (!yields || !supported) return null;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <CardHeader title={tr('العوائد المسجلة')} />
      {holding.redemption && (
        <p className="text-caption text-ink-600">
          {say(
            `اتسترد أصل الشهادة: ${formatAmount(holding.redemption.amount)} ج.م`,
            `Principal redeemed: ${formatAmount(holding.redemption.amount)} EGP`,
          )}
        </p>
      )}
      {(!holding.closed || holding.redemption) && (
        <Button variant="secondary" onClick={() => setTask({ action: 'record' })}>
          {tr('تسجيل عائد فعلي')}
        </Button>
      )}
      {holding.kind === 'CERTIFICATE' && !holding.closed && (
        <Button variant="secondary" onClick={() => setTask({ action: 'redeem' })}>
          {tr('استرداد أصل الشهادة')}
        </Button>
      )}
      {yields.length === 0 ? (
        <p className="text-body text-ink-600">{tr('لسه مفيش عوائد متسجلة.')}</p>
      ) : (
        <ul className="divide-y divide-line-default">
          {yields.map((distribution) => {
            const money = `${formatAmount(distribution.amount)} ${currencyLabel('EGP')}`;
            const date = formatDate(distribution.occurredAt);
            return (
              <li key={distribution.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="tabular text-body-strong">{money}</p>
                  <p className="text-caption text-ink-600">
                    {distribution.disposition === 'REINVESTED'
                      ? tr('إعادة الاستثمار')
                      : tr('عائد نقدي')}{' '}
                    · {date}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={say(`تعديل عائد ${date}`, `Correct distribution of ${date}`)}
                  onClick={() => setTask({ action: 'correct', distribution })}
                >
                  <Pencil aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-danger-600"
                  aria-label={say(`مسح عائد ${date}`, `Void distribution of ${date}`)}
                  onClick={() => setTask({ action: 'void', distribution })}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {task && <DistributionDialog holding={holding} task={task} onClose={() => setTask(null)} />}
    </Card>
  );
}
