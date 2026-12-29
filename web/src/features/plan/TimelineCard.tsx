import { useTranslation } from '@/lib/i18n/useTranslation';
import { createElement } from 'react';
import {
  Calendar,
  House,
  Shield,
  Users,
  Wallet,
  Zap,
  ArrowDownLeft,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { cairoDateKey } from '@/lib/date-key';
import type { FinancialPlan } from '@/lib/api/client';
import type { Timeline } from './plan-text';

const DEFAULT_TITLE: Record<Timeline['type'], string> = {
  INCOME: 'دخل اتسجل',
  GOALS: 'مخصص للأهداف',
  OBLIGATION: 'التزام',
  LEFTOVER: 'فاضل للصرف',
};

const ICON: Record<Timeline['type'], LucideIcon> = {
  INCOME: ArrowDownLeft,
  GOALS: Shield,
  OBLIGATION: House,
  LEFTOVER: Wallet,
};

const KIND_ICON: Record<NonNullable<Timeline['kind']>, LucideIcon> = {
  BILL: Zap,
  SUBSCRIPTION: Users,
  INSTALLMENT: Calendar,
};

function iconOf(item: Timeline) {
  return (item.kind && KIND_ICON[item.kind]) || ICON[item.type];
}

function Dot({ item }: { item: Timeline }) {
  const tone =
    item.type === 'LEFTOVER'
      ? 'bg-brand-50 text-brand-600'
      : item.status === 'DONE'
        ? 'bg-brand-50 text-brand-600'
        : item.status === 'OVERDUE'
          ? 'bg-danger-50 text-danger-600'
          : 'bg-bg-soft text-ink-900';
  return (
    <span className={cn('grid size-10 place-items-center rounded-full', tone)}>
      {createElement(iconOf(item), { className: 'size-[18px]', 'aria-hidden': true })}
    </span>
  );
}

/** The period ends at the midnight that starts the next one, so its last day is just before. */
const lastDayKey = (end: string) =>
  cairoDateKey(new Date(new Date(end).getTime() - 1).toISOString());

export function TimelineCard({ plan }: { plan: FinancialPlan }) {
  const { t: tr, dates, locale } = useTranslation();
  const items = plan.timeline;
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{tr('شهرك من يوم القبض')}</h2>
        <span dir={locale === 'en' ? 'ltr' : 'rtl'} className="text-caption-medium text-brand-600">
          {dates.key(cairoDateKey(plan.period.start))} {locale === 'en' ? '→' : '←'}{' '}
          {dates.key(lastDayKey(plan.period.end))}
        </span>
      </div>
      <ol className="flex gap-0 overflow-x-auto pb-1">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          const done = item.status === 'DONE';
          return (
            <li
              key={`${item.type}-${item.recurringId ?? index}`}
              className="flex min-w-[120px] flex-1 flex-col gap-2"
            >
              <div className="flex items-center">
                <Dot item={item} />
                {!last && (
                  <span
                    aria-hidden
                    className={cn('h-0.5 flex-1', done ? 'bg-brand-500' : 'bg-line-default')}
                  />
                )}
              </div>
              <span className="text-caption text-ink-600">
                {item.date ? dates.dayMonth(item.date) : ''}
              </span>
              <span className="text-body-strong">
                {item.type === 'INCOME' && item.status === 'EXPECTED'
                  ? tr('دخل متوقع لسه ما اتقبضش')
                  : (item.title ?? tr(DEFAULT_TITLE[item.type]))}
              </span>
              <span
                dir="ltr"
                className={cn(
                  'tabular self-start text-caption-medium',
                  item.amount > 0 ? 'text-brand-600' : 'text-ink-600',
                )}
              >
                {item.amount > 0 ? '+ ' : item.amount < 0 ? '− ' : ''}
                {formatAmount(Math.abs(item.amount))} {tr('ج.م')}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
