import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Ban, Pencil, Plus } from 'lucide-react';
import { useDeferredValue, useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Select } from '@/components/ui/Field';
import { SearchField } from '@/components/ui/SearchField';
import {
  deleteAdminBlocksById,
  getAdminBlocks,
  messageFor,
  postAdminBlocks,
  patchAdminBlocksById,
  unwrap,
  type BlockEntry,
  type CreateBlock,
} from '@/lib/api/client';
import { addDays, cairoDateKey, fromDateKey } from '@/lib/date-key';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FilterTabs } from './parts/FilterTabs';
import { Pager } from './parts/Pager';
import { QueryView } from './parts/QueryView';
import { useAdminMutation } from './parts/queries';

type BlockKind = BlockEntry['kind'];

const PAGE_SIZE = 20;
const KINDS = {
  PHONE: { label: 'رقم موبايل', input: 'رقم الموبايل', mode: 'tel' },
  EMAIL: { label: 'إيميل', input: 'الإيميل', mode: 'email' },
  IP: { label: 'عنوان إنترنت (IP)', input: 'عنوان الـ IP', mode: 'text' },
} as const satisfies Record<BlockKind, { label: string; input: string; mode: string }>;
const KIND_LIST = Object.keys(KINDS) as BlockKind[];

export function BlocksPage() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<BlockKind | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<BlockEntry | null>(null);
  const [removing, setRemoving] = useState<BlockEntry | null>(null);
  const [stillSuspended, setStillSuspended] = useState(false);
  const term = useDeferredValue(search.trim());
  const query = {
    page,
    pageSize: PAGE_SIZE,
    ...(kind === 'ALL' ? {} : { kind }),
    ...(term ? { search: term } : {}),
  };
  const blocks = useQuery({
    queryKey: ['admin', 'blocks', query],
    queryFn: () => unwrap(getAdminBlocks({ query })),
    placeholderData: keepPreviousData,
  });
  const remove = useAdminMutation(async (id: string) => {
    const result = await unwrap(deleteAdminBlocksById({ path: { id } }));
    setStillSuspended(result.accountStillSuspended);
    setRemoving(null);
  });
  return (
    <>
      <PageHeader
        title={t('قايمة الحظر')}
        description={t('المحظور مش بيقدر يدخل ولا يعمل حساب جديد.')}
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden />
            {t('احظر')}
          </Button>
        }
      />
      {stillSuspended && (
        <p role="status" className="mb-5 rounded-field bg-warning-50 px-4 py-3 text-body">
          {t('الحظر اتشال، بس الحساب نفسه لسه موقوف. رجّعه من صفحة المستخدم.')}
        </p>
      )}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchField
          label={t('بحث')}
          className="flex-1"
          placeholder={t('دوّر بالرقم أو الإيميل أو السبب')}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <FilterTabs
          label={t('النوع')}
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(1);
          }}
          tabs={[
            { value: 'ALL' as const, label: t('الكل') },
            ...KIND_LIST.map((value) => ({ value, label: t(KINDS[value].label) })),
          ]}
        />
      </div>
      <QueryView query={blocks}>
        {(data) => (
          <>
            <Card className="overflow-hidden">
              {data.items.length === 0 ? (
                <EmptyState
                  icon={<Ban aria-hidden />}
                  title={t(term || kind !== 'ALL' ? 'مفيش نتايج.' : 'مفيش حد محظور')}
                  body={t('تقدر تحظر برقم الموبايل أو الإيميل أو عنوان الـ IP.')}
                />
              ) : (
                <ul className="divide-y divide-line-default">
                  {data.items.map((entry) => (
                    <BlockRow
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
              )}
            </Card>
            <Pager page={page} pageSize={PAGE_SIZE} total={data.meta.total} onChange={setPage} />
          </>
        )}
      </QueryView>
      {adding && <BlockForm onClose={() => setAdding(false)} />}
      {editing && <BlockForm key={editing.id} entry={editing} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog
          title={t('شيل الحظر')}
          confirmLabel={t('شيل الحظر')}
          busy={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        >
          <bdi dir="ltr" className="text-body-strong text-ink-900">
            {removing.value}
          </bdi>{' '}
          {t('هيقدر يدخل ويعمل حساب تاني.')}
        </ConfirmDialog>
      )}
    </>
  );
}

function BlockRow({
  entry,
  onRemove,
  onEdit,
}: {
  entry: BlockEntry;
  onRemove: () => void;
  onEdit: () => void;
}) {
  const { t, dates } = useTranslation();
  const [now] = useState(() => Date.now());
  const expired = entry.expiresAt !== null && Date.parse(entry.expiresAt) <= now;
  const until = entry.expiresAt
    ? `${t(expired ? 'خلص يوم' : 'لحد')} ${dates.date(entry.expiresAt)}`
    : t('من غير نهاية');
  return (
    <li className="grid items-center gap-x-6 gap-y-3 px-5 py-4 md:grid-cols-[1.3fr_1.6fr_auto]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <bdi dir="ltr" className="text-body-strong break-all">
            {entry.value}
          </bdi>
          <Badge tone={expired ? 'neutral' : 'danger'}>
            {t(expired ? 'الحظر خلص' : KINDS[entry.kind].label)}
          </Badge>
        </p>
        <p className="text-caption text-ink-600">{until}</p>
      </div>
      <div className="min-w-0">
        <p className="text-body break-words">{entry.reason}</p>
        <p className="text-caption text-ink-600">
          {[dates.date(entry.createdAt), dates.time(entry.createdAt), entry.creatorName]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          size="icon"
          variant="ghost"
          aria-label={say(`تعديل سبب حظر ${entry.value}`, `Edit block reason for ${entry.value}`)}
          icon={<Pencil aria-hidden />}
          onClick={onEdit}
        />
        <Button variant="secondary" onClick={onRemove}>
          {t('شيل الحظر')}
        </Button>
      </div>
    </li>
  );
}

function BlockForm({ onClose, entry }: { onClose: () => void; entry?: BlockEntry }) {
  const { t } = useTranslation();
  const [today] = useState(() => cairoDateKey(new Date().toISOString()));
  const [kind, setKind] = useState<BlockKind>('PHONE');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState(entry?.reason ?? '');
  const [lastDay, setLastDay] = useState('');
  const save = useAdminMutation((body: CreateBlock) => unwrap(postAdminBlocks({ body })), onClose);
  const edit = useAdminMutation(
    (next: { id: string; reason: string }) =>
      unwrap(patchAdminBlocksById({ path: { id: next.id }, body: { reason: next.reason } })),
    onClose,
  );
  const past = lastDay !== '' && lastDay < today;
  const ready = value.trim() !== '' && reason.trim() !== '' && !past;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (entry) {
      if (reason.trim() && reason.trim() !== entry.reason && !edit.isPending)
        edit.mutate({ id: entry.id, reason: reason.trim() });
      return;
    }
    if (!ready || save.isPending) return;
    save.mutate({
      kind,
      value: value.trim(),
      reason: reason.trim(),
      ...(lastDay ? { expiresAt: fromDateKey(addDays(lastDay, 1)).toISOString() } : {}),
    });
  };
  return (
    <Dialog open onClose={onClose} title={t(entry ? 'تعديل سبب الحظر' : 'حظر جديد')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {!entry && (
          <>
            <Select
              label={t('هتحظر بإيه')}
              value={kind}
              onChange={(event) => {
                setKind(event.target.value as BlockKind);
                setValue('');
              }}
              options={KIND_LIST.map((item) => ({ value: item, label: t(KINDS[item].label) }))}
            />
            <Input
              label={t(KINDS[kind].input)}
              dir="ltr"
              inputMode={KINDS[kind].mode}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              {...(kind === 'IP'
                ? {
                    hint: t('شبكات الموبايل بتدي نفس العنوان لناس كتير، فالحظر ده ممكن يمنع غيره.'),
                  }
                : {
                    hint: t(
                      'لو فيه حساب بيه هيخرج من كل أجهزته. من غير تاريخ نهاية، الحساب نفسه بيتوقف كمان.',
                    ),
                  })}
            />
          </>
        )}
        <Input
          label={t('السبب')}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {!entry && (
          <DayField
            label={t('آخر يوم في الحظر (اختياري)')}
            value={lastDay}
            onChange={setLastDay}
            placeholder={t(kind === 'IP' ? 'أسبوع لو سبته فاضي' : 'من غير نهاية لو سبته فاضي')}
            error={past ? t('اختار يوم من النهارده وطالع') : undefined}
          />
        )}
        <ErrorNote
          message={edit.error ? messageFor(edit.error) : save.error ? messageFor(save.error) : null}
        />
        <Button
          type="submit"
          variant="danger"
          loading={entry ? edit.isPending : save.isPending}
          disabled={
            entry
              ? !reason.trim() || reason.trim() === entry.reason || edit.isPending
              : !ready || save.isPending
          }
        >
          {t(entry ? 'احفظ السبب' : 'احظر')}
        </Button>
      </form>
    </Dialog>
  );
}
