import { useTranslation } from '@/lib/i18n/useTranslation';
import { Plus, Receipt } from 'lucide-react';
import { buttonClass } from '@/components/ui/button-style';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useSplits } from '@/features/debts/hooks';
import { Money } from '@/features/finance/Money';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { PERSON_NOUN, countNoun } from '@/lib/plural';
import { say } from '@/lib/i18n/ui-text';

const PAGE_SIZE = 20;

export function SplitsPage() {
  const { t: tr, dates } = useTranslation();
  const [page, setPage] = useState(1);
  const splits = useSplits(page);

  const newButton = (
    <Link to="/splits/new" data-tour="splits" className={buttonClass({})}>
      <Plus className="size-5" aria-hidden />
      {tr('تقسيم جديد')}
    </Link>
  );

  if (splits.isPending) return <PageSpinner />;
  if (splits.isError) return <PageError message={messageFor(splits.error)} />;
  const { items, meta } = splits.data;
  const pages = Math.max(1, Math.ceil(meta.total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title={tr('تقسيم الفواتير')}
        description={tr('وزّع الحساب على اللي كان معاك، وتابع مين دفع.')}
        action={items.length > 0 ? newButton : undefined}
      />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Receipt className="size-6" />}
            title={tr('لسه مقسمتش فاتورة')}
            body={tr('اكتب الحساب واختار مين كان معاك، وهنحسب نصيب كل واحد ونسجّله دين عليه.')}
            action={newButton}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-3">
            {items.map((split) => (
              <li key={split.id}>
                <Link
                  to={`/splits/${split.id}`}
                  className="flex items-center gap-4 rounded-md border border-line-default bg-bg-surface p-4 hover:bg-bg-soft"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-info-50 text-info-500">
                    <Receipt className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-body-strong">{split.title}</span>
                    <span className="truncate text-caption text-ink-600">
                      {dates.date(split.occurredAt)} ·{' '}
                      {countNoun(split.participantCount, PERSON_NOUN)}
                    </span>
                    <span className="text-caption text-ink-600">
                      {say(
                        `${countNoun(split.settledCount, PERSON_NOUN)} ${split.settledCount === 1 ? 'سدّد' : 'سدّدوا'}`,
                        `${countNoun(split.settledCount, PERSON_NOUN)} settled`,
                      )}
                      {split.claimedCount > split.settledCount &&
                        ` · ${say(
                          `${countNoun(split.claimedCount - split.settledCount, PERSON_NOUN)} ${split.claimedCount - split.settledCount === 1 ? 'قال إنه دفع' : 'قالوا إنهم دفعوا'}`,
                          `${countNoun(split.claimedCount - split.settledCount, PERSON_NOUN)} said they paid`,
                        )}`}
                    </span>
                  </span>
                  <Money value={split.total} currency={split.currency} />
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                {tr('السابق')}
              </Button>
              <span className="text-caption text-ink-600">
                {say(
                  `${formatCount(page)} من ${formatCount(pages)}`,
                  `${formatCount(page)} of ${formatCount(pages)}`,
                )}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                {tr('التالي')}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
