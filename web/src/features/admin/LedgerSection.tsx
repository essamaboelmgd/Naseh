import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Money } from '@/features/finance/Money';
import { deleteAdminLedgerById, getAdminLedger, unwrap, type LedgerEntry } from '@/lib/api/client';
import { formatPiastres } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { LedgerForm } from './LedgerForm';
import { LEDGER_KIND, LEDGER_KINDS, ledgerTitle, type LedgerKind } from './ledger-kinds';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FilterTabs } from './parts/FilterTabs';
import { Pager } from './parts/Pager';
import { QueryView } from './parts/QueryView';
import type { Period } from './parts/period';
import { useAdminMutation } from './parts/queries';

const PAGE_SIZE = 15;

/** The money typed in by hand for the period: expenses, ad spend and what was paid out. */
export function LedgerSection({
  title,
  description,
  period: { from, to },
  only,
}: {
  title: string;
  description: string;
  period: Period;
  /** Keeps the section to one kind and drops the filter. */
  only?: LedgerKind;
}) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<LedgerKind | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<LedgerEntry | 'new' | null>(null);
  const [removing, setRemoving] = useState<LedgerEntry | null>(null);
  const kind = only ?? (chosen === 'ALL' ? undefined : chosen);
  const query = { from, to, page, pageSize: PAGE_SIZE, ...(kind ? { kind } : {}) };
  const entries = useQuery({
    queryKey: ['admin', 'ledger', query],
    queryFn: () => unwrap(getAdminLedger({ query })),
    placeholderData: keepPreviousData,
  });
  const remove = useAdminMutation(
    (id: string) => unwrap(deleteAdminLedgerById({ path: { id } })),
    () => setRemoving(null),
  );
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 p-5">
        <CardHeader
          title={title}
          description={description}
          action={
            <Button className="shrink-0" onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              {t(only ? LEDGER_KIND[only].add : 'سجّل حركة')}
            </Button>
          }
        />
        {!only && (
          <FilterTabs
            label={t('النوع')}
            value={chosen}
            onChange={(value) => {
              setChosen(value);
              setPage(1);
            }}
            tabs={[
              { value: 'ALL' as const, label: t('الكل') },
              ...LEDGER_KINDS.map((value) => ({ value, label: t(LEDGER_KIND[value].plural) })),
            ]}
          />
        )}
      </div>
      <QueryView query={entries}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState
              icon={<ReceiptText aria-hidden />}
              title={t('مفيش حركات في الفترة دي')}
              body={t('سجّل اللي اتصرف عشان الصافي يطلع صح.')}
            />
          ) : (
            <div className="border-t border-line-default pb-5">
              <ul className="divide-y divide-line-default border-b border-line-default">
                {data.items.map((entry) => (
                  <LedgerRow
                    key={entry.id}
                    entry={entry}
                    onEdit={() => setEditing(entry)}
                    onRemove={() => {
                      remove.reset();
                      setRemoving(entry);
                    }}
                  />
                ))}
              </ul>
              <Pager page={page} pageSize={PAGE_SIZE} total={data.meta.total} onChange={setPage} />
            </div>
          )
        }
      </QueryView>
      {editing && (
        <LedgerForm
          entry={editing === 'new' ? null : editing}
          {...(only ? { kinds: [only] } : {})}
          onClose={() => setEditing(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t('امسح الحركة')}
          confirmLabel={t('امسح الحركة')}
          busy={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        >
          {`${formatPiastres(removing.amount)} · ${t(LEDGER_KIND[removing.kind].label)}. ${t('هتتمسح نهائيًا والصافي هيتغيّر.')}`}
        </ConfirmDialog>
      )}
    </Card>
  );
}

function LedgerRow({
  entry,
  onEdit,
  onRemove,
}: {
  entry: LedgerEntry;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t, dates } = useTranslation();
  const kind = t(LEDGER_KIND[entry.kind].label);
  const title = ledgerTitle(entry) ?? kind;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
      <div className="min-w-40 flex-1">
        <p className="text-body-strong break-words">
          <bdi>{title}</bdi>
        </p>
        <p className="text-caption text-ink-600">
          {[title === kind ? null : kind, dates.key(entry.day), entry.note]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <Money value={entry.amount} />
      <div className="flex">
        <Button variant="ghost" size="icon" aria-label={`${t('عدّل')} ${title}`} onClick={onEdit}>
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${t('امسح الحركة')} ${title}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}
