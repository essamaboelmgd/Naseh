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
const dayLabel = (date: string) => weekdays[new Date(`${date}T12:00:00Z`).getUTCDay()];

export function DailyReviewPage() {
  const query = useDailyReview();
  const complete = useCompleteReview();
  const record = useRecord();
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  const review = query.data;
  return (
    <div dir="rtl" className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader title="مراجعة النهارده" />
      <Card className="flex flex-col gap-4 bg-brand-600 p-6 text-white">
        <h2 className="flex items-center gap-2 text-h2">
          <Flame aria-hidden /> {review.streak} يوم ورا بعض!
        </h2>
        <div className="flex gap-3">
          {review.days.map((day) => (
            <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`grid size-9 place-items-center rounded-full ${day.reviewed ? 'bg-white text-brand-700' : 'bg-white/25'}`}
              >
                {day.reviewed && <Check className="size-5" aria-hidden />}
              </span>
              <span className="text-caption">{dayLabel(day.date)}</span>
            </div>
          ))}
        </div>
        <p className="text-caption">راجع {review.transactions.length} عمليات وخلّص.</p>
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="text-h3">صح ولا محتاج تعديل؟</h2>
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
                    {item.title ?? item.categoryName ?? 'عملية'}
                  </strong>
                  <span className="text-caption text-ink-600">
                    {item.categoryName ?? 'عملية'} · {item.accountName}
                  </span>
                </span>
                <Money value={item.amount} currency={item.currency} />
              </Link>
            ))
          ) : (
            <p className="py-4 text-caption text-ink-600">مفيش عمليات للمراجعة النهارده.</p>
          )}
        </Card>
      </section>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-body-strong">نسيت حاجة النهارده؟</h2>
        <div className="flex flex-wrap gap-2">
          {['قهوة', 'مواصلات', 'سوبر ماركت', 'حاجة تانية'].map((label) => (
            <Button
              key={label}
              variant="secondary"
              onClick={() =>
                record({ type: 'EXPENSE', ...(label === 'حاجة تانية' ? {} : { title: label }) })
              }
            >
              <Plus className="size-4" aria-hidden /> {label}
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
        {review.reviewed ? 'المراجعة خلصت' : 'تمام، خلّصت المراجعة'}
      </Button>
      {complete.isError && <PageError message={messageFor(complete.error)} />}
    </div>
  );
}
