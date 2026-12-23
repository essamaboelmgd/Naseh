import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChartSpline } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

/** The six-month balance chart needs monthly history the API does not serve yet. */
export function BalanceHistorySoon() {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col p-5">
      <h2 className="text-h3">{tr('رصيدك في آخر 6 شهور')}</h2>
      <div className="grid flex-1 place-items-center">
        <EmptyState
          icon={<ChartSpline className="size-6" />}
          title={tr('قريبًا')}
          body={tr('هتشوف هنا رصيدك كان بيطلع وينزل إزاي شهر بشهر.')}
        />
      </div>
    </Card>
  );
}
