import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { say } from '@/lib/i18n/ui-text';
import { FINANCE } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { useRecord } from '@/features/transactions/record-context';
import { ApiError, messageFor, postSyncTransactions, unwrap } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { draftCopy } from './draft-copy';
import { listDrafts, markAttempted, markConflict, removeDraft, type Draft } from './draft-store';

const key = (userId: string) => ['transaction-drafts', userId] as const;

export function DraftsPage() {
  const me = useMe();
  const userId = me.data?.user.id;
  const english = me.data?.user.locale === 'en';
  const copy = draftCopy(english);
  const client = useQueryClient();
  const record = useRecord();
  const [selected, setSelected] = useState<Draft | null>(null);
  const [mode, setMode] = useState<'review' | 'discard'>('review');
  const drafts = useQuery({
    queryKey: key(userId ?? ''),
    queryFn: () => listDrafts(userId ?? ''),
    enabled: Boolean(userId),
    retry: false,
    networkMode: 'always',
  });

  const action = useMutation({
    networkMode: 'always',
    mutationFn: async ({ draft, operation }: { draft: Draft; operation: 'send' | 'discard' }) => {
      if (!userId) throw new Error(say('انتهت الجلسة.', 'Your session has expired.'));
      if (operation === 'send') {
        await markAttempted(userId, draft.mutationId);
        setSelected((current) =>
          current?.mutationId === draft.mutationId ? { ...current, attempted: true } : current,
        );
        try {
          await unwrap(
            postSyncTransactions({
              body: {
                mutationId: draft.mutationId,
                transaction: draft.transaction,
              },
            }),
          );
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            await markConflict(userId, draft.mutationId);
            await client.invalidateQueries({ queryKey: key(userId) });
          }
          throw error;
        }
      }
      await removeDraft(userId, draft.mutationId);
    },
    onSuccess: async () => {
      setSelected(null);
      if (userId) await client.invalidateQueries({ queryKey: key(userId) });
      await client.invalidateQueries({ queryKey: [FINANCE] });
    },
    onSettled: async () => {
      if (userId) await client.invalidateQueries({ queryKey: key(userId) });
    },
  });

  const open = (draft: Draft, next: 'review' | 'discard') => {
    action.reset();
    setMode(next);
    setSelected(draft);
  };
  const close = () => {
    if (!action.isPending) setSelected(null);
  };
  const conflict =
    selected?.conflict || (action.error instanceof ApiError && action.error.status === 409);

  if (me.isPending || (userId && drafts.isPending)) return <PageSpinner />;
  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />
      <div
        lang={english ? 'en' : 'ar'}
        dir={english ? 'ltr' : 'rtl'}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => record()}>{copy.newDraft}</Button>
          <Link to="/transactions" className="self-center text-body-strong text-brand-600">
            {copy.transactions}
          </Link>
        </div>
        {drafts.isError && <ErrorNote message={copy.storageError} />}
        {drafts.data?.length === 0 && (
          <Card className="p-6 text-body text-ink-600">{copy.empty}</Card>
        )}
        {drafts.data?.map((draft) => (
          <Card key={draft.mutationId} className="flex flex-wrap items-center gap-3 p-5">
            <div className="min-w-[140px] flex-1">
              <p className="text-body-strong">
                {draft.transaction.title || copy[draft.transaction.type]}
              </p>
              <p className="text-caption text-ink-600">
                {formatAmount(draft.transaction.amount)}{' '}
                {english ? draft.labels.currency : currencyLabel(draft.labels.currency)} ·{' '}
                {draftDate(draft.transaction.occurredAt, english)}
              </p>
              {draft.conflict && <p className="text-caption text-danger-600">{copy.conflict}</p>}
            </div>
            <Button size="sm" variant="secondary" onClick={() => open(draft, 'review')}>
              {copy.review}
            </Button>
            <Button size="sm" variant="danger" onClick={() => open(draft, 'discard')}>
              {copy.discard}
            </Button>
          </Card>
        ))}
      </div>
      <Dialog
        open={selected !== null}
        onClose={close}
        title={mode === 'review' ? copy.reviewTitle : copy.discard}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={action.isPending}>
              {copy.cancel}
            </Button>
            <Button
              variant={mode === 'discard' ? 'danger' : 'primary'}
              loading={action.isPending}
              disabled={action.isPending || (mode === 'review' && conflict)}
              onClick={() => {
                if (selected)
                  action.mutate({
                    draft: selected,
                    operation: mode === 'review' ? 'send' : 'discard',
                  });
              }}
            >
              {mode === 'review' ? copy.send : copy.confirmDiscard}
            </Button>
          </>
        }
      >
        {selected &&
          (mode === 'review' ? (
            <DraftReview draft={selected} english={english} />
          ) : (
            <p>
              {copy.discardPrompt} {selected.attempted && copy.discardWarning}
            </p>
          ))}
        {selected?.attempted && mode === 'review' && !conflict && (
          <p className="text-caption text-ink-600">{copy.attempted}</p>
        )}
        {conflict && mode === 'review' && <ErrorNote message={copy.conflict} />}
        {action.error && !conflict && (
          <ErrorNote
            message={
              action.error instanceof ApiError &&
              (action.error.status === 0 || action.error.code === 'NETWORK')
                ? copy.network
                : english
                  ? copy.error
                  : messageFor(action.error)
            }
          />
        )}
      </Dialog>
    </>
  );
}

function draftDate(value: string, english: boolean) {
  return new Intl.DateTimeFormat(english ? 'en-GB' : 'ar-EG-u-nu-latn', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function DraftReview({ draft, english }: { draft: Draft; english: boolean }) {
  const copy = draftCopy(english);
  const t = draft.transaction;
  const rows = [
    [copy.type, copy[t.type]],
    [
      copy.amount,
      `${formatAmount(t.amount)} ${english ? draft.labels.currency : currencyLabel(draft.labels.currency)}`,
    ],
    [copy.account, draft.labels.account],
    [copy.category, draft.labels.category ?? '—'],
    [copy.destination, draft.labels.destination ?? '—'],
    [copy.fee, t.fee === undefined ? '—' : formatAmount(t.fee)],
    [copy.received, t.toAmount == null ? '—' : formatAmount(t.toAmount)],
    [copy.date, draftDate(t.occurredAt, english)],
    [copy.name, t.title ?? '—'],
    [copy.note, t.note ?? '—'],
    [copy.excluded, t.excludeFromStats ? copy.yes : copy.no],
  ];
  return (
    <dl
      lang={english ? 'en' : 'ar'}
      dir={english ? 'ltr' : 'rtl'}
      className="mb-4 flex flex-col gap-2 text-body"
    >
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-ink-600">{label}</dt>
          <dd className="text-body-strong">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
