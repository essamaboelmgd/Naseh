import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check, Clock } from 'lucide-react';
import { useParams } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Logo } from '@/components/ui/Logo';
import { PageSpinner } from '@/components/ui/Spinner';
import { useClaimShare, usePublicSplit } from '@/features/debts/hooks';
import { Money } from '@/features/finance/Money';
import { ApiError, messageFor, type PublicSplit } from '@/lib/api/client';
import { formatAmount, formatCount, formatDate } from '@/lib/format';
import { ME_NAME } from './split-form';

type Participant = PublicSplit['participants'][number];

function ShareStatus({ participant }: { participant: Participant }) {
  const { t: tr } = useTranslation();
  if (participant.settled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-caption-medium text-brand-600">
        <Check className="size-4" aria-hidden />
        {tr('اتسدد')}
      </span>
    );
  }
  if (participant.claimedPaid) {
    return (
      <span className="inline-flex items-center gap-1.5 text-caption-medium text-info-500">
        <Clock className="size-4" aria-hidden />
        قلت إنك حوّلت، مستني التأكيد
      </span>
    );
  }
  return null;
}

/** The page a friend opens from a shared link: no account, no sign-in. */
export function PublicSplitPage() {
  usePrivatePage('تقسيم فاتورة');
  const { token = '' } = useParams();
  const split = usePublicSplit(token);
  const claim = useClaimShare(token);

  return (
    <div className="min-h-dvh bg-bg-canvas">
      <header className="border-b border-line-default bg-bg-surface">
        <div className="mx-auto flex max-w-xl items-center justify-between px-5 py-4">
          <Logo />
          <span className="text-caption text-ink-600">تقسيم فاتورة</span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-8">
        {split.isPending ? (
          <PageSpinner />
        ) : split.isError ? (
          <Card className="flex flex-col gap-2 p-6 text-center">
            <h1 className="text-h2">اللينك ده مش شغال</h1>
            <p className="text-body text-ink-600">
              {split.error instanceof ApiError && split.error.status === 404
                ? 'يمكن صاحب الحساب مسحه أو عمل لينك جديد. اطلب منه اللينك الجديد.'
                : messageFor(split.error)}
            </p>
          </Card>
        ) : (
          <SplitBody
            split={split.data}
            claiming={claim.isPending}
            onClaim={claim.mutate}
            error={claim.error}
          />
        )}
      </main>
    </div>
  );
}

interface SplitBodyProps {
  split: PublicSplit;
  claiming: boolean;
  error: unknown;
  onClaim: (participantId: string) => void;
}

function SplitBody({ split, claiming, error, onClaim }: SplitBodyProps) {
  const { t: tr } = useTranslation();
  const names = new Map(split.participants.map((entry) => [entry.id, entry.name]));
  return (
    <>
      <Card className="flex flex-col gap-3 p-6">
        <p className="text-caption text-ink-600">
          {split.ownerName}
          {tr('قسّم الحساب ده')}
        </p>
        <h1 className="text-h1">{split.title}</h1>
        <p className="text-caption text-ink-600">{formatDate(split.occurredAt)}</p>
        <Money value={split.total} currency={split.currency} size="xl" />
        {(split.taxPercent > 0 || split.servicePercent > 0) && (
          <p className="text-caption text-ink-600">
            {split.taxPercent > 0 && `شامل ضريبة ${formatCount(split.taxPercent)}%`}
            {split.taxPercent > 0 && split.servicePercent > 0 && ' و'}
            {split.servicePercent > 0 && `خدمة ${formatCount(split.servicePercent)}%`}
          </p>
        )}
      </Card>

      {split.items.length > 0 && (
        <Card className="p-6">
          <h2 className="text-h3">{tr('الأصناف')}</h2>
          <ul className="mt-3 flex flex-col divide-y divide-line-default">
            {split.items.map((item, index) => (
              <li
                key={`${item.name}-${String(index)}`}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-body-strong">
                    {item.name}
                    {item.quantity > 1 && ` × ${formatCount(item.quantity)}`}
                  </span>
                  <span className="truncate text-caption text-ink-600">
                    {item.assignees.map((id) => names.get(id) ?? '').join('، ')}
                  </span>
                </div>
                <span className="tabular text-body-strong" dir="ltr">
                  {formatAmount(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-h3">{tr('نصيب كل واحد')}</h2>
        <ul className="mt-3 flex flex-col divide-y divide-line-default">
          {split.participants.map((participant) => {
            const done =
              participant.claimedPaid || participant.settled || participant.name === ME_NAME;
            return (
              <li
                key={participant.id}
                aria-label={participant.name}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-body-strong">{participant.name}</span>
                  <ShareStatus participant={participant} />
                </div>
                <Money value={participant.share} currency={split.currency} />
                {!done && (
                  <Button
                    size="sm"
                    loading={claiming}
                    aria-label={`حوّلت ${participant.name}`}
                    onClick={() => {
                      onClaim(participant.id);
                    }}
                  >
                    حوّلت
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {error !== null && error !== undefined && (
          <div className="mt-3">
            <ErrorNote message={messageFor(error)} />
          </div>
        )}
      </Card>
      <p className="text-center text-caption text-ink-600">
        اتعمل بـ ناصح، تطبيق المصاريف الشخصية.
      </p>
    </>
  );
}
