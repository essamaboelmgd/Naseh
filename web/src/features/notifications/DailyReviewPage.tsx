import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check, Flame, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageError } from '@/components/ui/Alert';
import { PageSpinner } from '@/components/ui/Spinner';
import { Money } from '@/features/finance/Money';
import { useRecord } from '@/features/transactions/record-context';
import { messageFor } from '@/lib/api/client';
import { useCompleteReview, useDailyReview } from './notifications-api';

const weekdays = ['ح', 'ن', 'ت', 'ر', 'خ', 'ج', 'س'];
const dayLabel = (date: string, english: boolean) => {
  const day = new Date(`${date}T12:00:00Z`);
  return english
    ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(day)
    : weekdays[day.getUTCDay()];
};

export function DailyReviewPage() {
  const { t: tr, locale, dir } = useTranslation();
  const query = useDailyReview();
  const complete = useCompleteReview();
  const record = useRecord();
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  const review = query.data;
  return (
    <div dir={dir} className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader title={tr('مراجعة النهارده')} />
      <Card className="flex flex-col gap-4 bg-brand-600 p-6 text-white">
        <h2 className="flex items-center gap-2 text-h2">
          <Flame aria-hidden /> {review.streak}{' '}
          {locale === 'en'
            ? review.streak === 1
              ? 'day in a row!'
              : 'days in a row!'
            : tr('يوم ورا بعض!')}
        </h2>
        <div className="grid grid-cols-7 gap-1 sm:gap-3">
          {review.days.map((day) => (
            <div key={day.date} className="flex min-w-0 flex-col items-center gap-1">
              <span
                className={`grid size-8 max-sm:size-7 place-items-center rounded-full sm:size-9 ${day.reviewed ? 'bg-white text-brand-700' : 'bg-white/25'}`}
              >
                {day.reviewed && <Check className="size-5" aria-hidden />}
              </span>
              <span className="max-w-full truncate text-caption">
                {dayLabel(day.date, locale === 'en')}
              </span>
            </div>
          ))}
        </div>
        <p className="text-caption">
          {locale === 'en'
            ? `Review ${review.transactions.length} ${review.transactions.length === 1 ? 'transaction' : 'transactions'}.`
            : `راجع ${review.transactions.length} عمليات وخلّص.`}
        </p>
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="text-h3">{tr('صح ولا محتاج تعديل؟')}</h2>
        <Card className="divide-y divide-line-default px-4">
          {review.transactions.length ? (
            review.transactions.map((item) => (
              <Link
                key={item.id}
                to={`/transactions/${item.id}`}
                className="flex items-center gap-3 py-4"
              >
                <Check className="size-5 text-brand-600" aria-hidden />
                <span className="flex-1">
                  <strong className="block text-body-strong">
                    {item.title ?? item.categoryName ?? tr('عملية')}
                  </strong>
                  <span className="text-caption text-ink-600">
                    {item.categoryName ?? tr('عملية')} · {item.accountName}
                  </span>
                </span>
                <Money value={item.amount} currency={item.currency} />
              </Link>
            ))
          ) : (
            <p className="py-4 text-caption text-ink-600">{tr('مفيش عمليات للمراجعة النهارده.')}</p>
          )}
        </Card>
      </section>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-body-strong">{tr('نسيت حاجة النهارده؟')}</h2>
        <div className="flex flex-wrap gap-2">
          {['قهوة', 'مواصلات', 'سوبر ماركت', 'حاجة تانية'].map((label) => (
            <Button
              key={label}
              variant="secondary"
              onClick={() =>
                record({ type: 'EXPENSE', ...(label === 'حاجة تانية' ? {} : { title: tr(label) }) })
              }
            >
              <Plus className="size-4" aria-hidden /> {tr(label)}
            </Button>
          ))}
        </div>
      </Card>
      <Button
        loading={complete.isPending}
        disabled={review.reviewed}
        onClick={() => complete.mutate()}
      >
        <Check className="size-5" aria-hidden />{' '}
        {tr(review.reviewed ? 'المراجعة خلصت' : 'تمام، خلّصت المراجعة')}
      </Button>
      {complete.isError && <PageError message={messageFor(complete.error)} />}
    </div>
  );
}
