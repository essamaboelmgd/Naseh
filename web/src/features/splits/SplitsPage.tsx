import { Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useSplits } from '@/features/debts/hooks';
import { Money } from '@/features/finance/Money';
import { messageFor } from '@/lib/api/client';
import { formatCount, formatDate } from '@/lib/format';

const PAGE_SIZE = 20;

export function SplitsPage() {
  const [page, setPage] = useState(1);
  const splits = useSplits(page);

  const newButton = (
    <Link
      to="/splits/new"
      className="inline-flex h-11 items-center gap-2 rounded-pill bg-ink-900 px-5 text-body-strong text-white hover:bg-ink-900/90"
    >
      <Plus className="size-5" aria-hidden />
      تقسيم جديد
    </Link>
  );

  if (splits.isPending) return <PageSpinner />;
  if (splits.isError) return <ErrorNote message={messageFor(splits.error)} />;
  const { items, meta } = splits.data;
  const pages = Math.max(1, Math.ceil(meta.total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="تقسيم الفواتير"
        description="وزّع الحساب على اللي كان معاك، وتابع مين دفع."
        action={items.length > 0 ? newButton : undefined}
      />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Receipt className="size-6" />}
            title="لسه مقسمتش فاتورة"
            body="اكتب الحساب واختار مين كان معاك، وهنحسب نصيب كل واحد ونسجّله دين عليه."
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
                      {formatDate(split.occurredAt)} · {formatCount(split.participantCount)} أشخاص
                    </span>
                    <span className="text-caption text-ink-600">
                      {formatCount(split.settledCount)} سدّدوا
                      {split.claimedCount > split.settledCount &&
                        ` · ${formatCount(split.claimedCount - split.settledCount)} قالوا إنهم دفعوا`}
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
                السابق
              </Button>
              <span className="text-caption text-ink-600">
                {formatCount(page)} من {formatCount(pages)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                التالي
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
