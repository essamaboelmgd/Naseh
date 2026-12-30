import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { formatCount } from '@/lib/format';
import { fromDateKey } from '@/lib/date-key';
import type { HabitMonth } from './habits-api';
import { comparisonText, percentText, perfectDaysNote, todayText } from './habit-text';
import { ProgressRing } from './ProgressRing';

export function SummaryCard({ data }: { data: HabitMonth }) {
  const { t: tr, dates } = useTranslation();
  const month = dates.monthName(fromDateKey(`${data.month}-01`).toISOString());
  return (
    <section
      aria-label={tr('ملخص العادات')}
      className="grid min-w-0 grid-cols-[auto_1fr] items-center gap-4 rounded-lg bg-hero p-4 text-white sm:gap-x-7 sm:p-7"
    >
      <ProgressRing
        percent={data.todaySummary.percent}
        className="size-20 sm:row-span-2 sm:size-36"
      >
        <span className="tabular text-body-strong sm:text-number-l" dir="ltr">
          {percentText(data.todaySummary.percent)}
        </span>
      </ProgressRing>
      <p className="text-h3 sm:text-h2">{todayText(data.todaySummary)}</p>
      <dl className="col-span-2 grid grid-cols-2 gap-3 sm:col-span-1">
        <Stat
          label={say(`إنجاز ${month}`, `${month} progress`)}
          value={percentText(data.summary.percent)}
          note={comparisonText(data.summary)}
        />
        <Stat
          label={tr('الأيام الكاملة')}
          value={formatCount(data.summary.perfectDays)}
          note={perfectDaysNote(data.summary.perfectDays)}
        />
      </dl>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-md bg-white/15 p-3 sm:p-4">
      <dt className="text-caption-medium">{label}</dt>
      <dd className="tabular text-h3 sm:text-number-l">
        <span dir="ltr">{value}</span>
      </dd>
      <dd className="text-caption">{note}</dd>
    </div>
  );
}
