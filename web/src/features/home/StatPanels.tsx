import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { previousMonthName } from './period';

export function StatPanels({ dashboard }: { dashboard: Dashboard }) {
  const { income, spending, currency, period } = dashboard;
  const previous = previousMonthName(period.start);
  return (
    <div className="grid grid-cols-2 gap-4">
      <Panel label="الدخل" figures={income} currency={currency} previous={previous} rising="good" />
      <Panel
        label="الصرف"
        figures={spending}
        currency={currency}
        previous={previous}
        rising="bad"
      />
    </div>
  );
}

function Panel({
  label,
  figures,
  currency,
  previous,
  rising,
}: {
  label: string;
  figures: Dashboard['income'];
  currency: string;
  previous: string;
  rising: 'good' | 'bad';
}) {
  const percent = figures.changePercent;
  const up = percent !== null && percent > 0;
  const Icon = up ? ArrowUpRight : ArrowDownLeft;
  return (
    <Card className="flex min-w-0 flex-col items-start gap-2 p-[18px]">
      <p className="text-caption-medium text-ink-600">{label}</p>
      <Money value={figures.total} currency={currency} size="l" className="gap-1.5" />
      {percent === 0 && <Badge>زي {previous}</Badge>}
      {percent !== null && percent !== 0 && (
        <Badge tone={up === (rising === 'good') ? 'brand' : 'warning'}>
          <Icon aria-hidden />
          {formatCount(Math.abs(percent))}% {up ? 'أكتر' : 'أقل'}
        </Badge>
      )}
    </Card>
  );
}
