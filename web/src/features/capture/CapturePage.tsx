import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, MessageSquare, Mic, Plus, ReceiptText, Send, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PageSpinner } from '@/components/ui/Spinner';
import { Toggle } from '@/components/ui/Toggle';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAccounts, useCategories } from '@/features/finance/hooks';
import { formatSigned } from '@/features/finance/labels';
import {
  messageFor,
  type CaptureCandidate,
  type CaptureInput,
  type CaptureStatement,
} from '@/lib/api/client';
import { formatDay } from '@/lib/format';
import { TRANSACTION_NOUN, countNoun } from '@/lib/plural';
import { captureApi } from './capture-api';
import { CsvImport } from './CsvImport';
import { ManualCapture, type ManualSource } from './ManualCapture';
import { ReviewCard } from './ReviewCard';
import { SmsAutoRecordSetting } from './SmsAutoRecordSetting';
import { sourceLabel } from './source-label';
import { TelegramConnect } from '@/features/telegram/TelegramConnect';

type Tab = 'review' | 'recorded' | 'statement' | 'receipt' | 'sms' | 'voice' | 'telegram';
const TABS: { id: Tab; label: string }[] = [
  { id: 'review', label: 'محتاجة مراجعة' },
  { id: 'recorded', label: 'اتسجلت' },
  { id: 'statement', label: 'كشوف الحساب' },
  { id: 'receipt', label: 'الإيصالات' },
  { id: 'telegram', label: 'تليجرام' },
];

const SHORTCUTS = ['statement', 'receipt', 'sms', 'voice'] as const;
type Shortcut = (typeof SHORTCUTS)[number];
const MANUAL: Partial<Record<Shortcut, ManualSource>> = {
  receipt: 'RECEIPT',
  sms: 'SMS',
  voice: 'VOICE',
};
const SOURCES: Record<Shortcut, CaptureCandidate['source']> = {
  statement: 'STATEMENT',
  receipt: 'RECEIPT',
  sms: 'SMS',
  voice: 'VOICE',
};

function shortcutFor(value: string | null): Shortcut | undefined {
  return SHORTCUTS.find((source) => source === value);
}

function useCandidates(status: CaptureCandidate['status'], page: number, enabled = true) {
  return useQuery({
    queryKey: ['capture', status, page],
    queryFn: () => captureApi.list(status, page),
    enabled,
  });
}

async function sourcePage(source: CaptureCandidate['source'], page: number) {
  const result = await captureApi.list('CONFIRMED', page, source);
  return { items: result.items, hasNext: page * result.pageSize < result.total };
}

function ActivityList({ items }: { items: CaptureCandidate[] }) {
  const { t: tr, dates, currency, locale } = useTranslation();
  return (
    <Card className="px-4 py-1 sm:px-5">
      {items.length ? (
        <ul className="divide-y divide-line-default">
          {items.map((item) => {
            const Icon =
              item.source === 'SMS'
                ? MessageSquare
                : item.source === 'VOICE'
                  ? Mic
                  : item.source === 'RECEIPT'
                    ? ReceiptText
                    : FileText;
            const tone =
              item.source === 'SMS' ? 'bg-brand-50 text-brand-600' : 'bg-info-50 text-info-500';
            return (
              <li key={item.id} className="flex min-w-0 items-center gap-3 py-2.5">
                <span className={`grid size-10 shrink-0 place-items-center rounded-field ${tone}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-body-strong">
                    {item.title || item.sender || tr(sourceLabel(item.source))}
                  </p>
                  <p className="text-caption text-ink-600">
                    {item.sender || tr(sourceLabel(item.source))} ·{' '}
                    {locale === 'en' ? dates.date(item.occurredAt) : formatDay(item.occurredAt)}
                  </p>
                </div>
                <span className={item.type === 'INCOME' ? 'text-brand-600' : 'text-ink-900'}>
                  <bdi dir="ltr">
                    {formatSigned(item.type === 'INCOME' ? item.amount : -item.amount)}
                  </bdi>{' '}
                  {currency(item.currency)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-caption text-ink-600">{tr('مفيش عمليات هنا لسه.')}</p>
      )}
    </Card>
  );
}

function IntegrationSettings() {
  const { t: tr } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <SmsAutoRecordSetting />
      {['الصوت', 'تليجرام'].map((label) => (
        <div
          key={label}
          className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 py-2"
        >
          <MessageSquare className="size-4 shrink-0 text-ink-600" aria-hidden />
          <span className="flex min-w-0 flex-col gap-1 text-body">
            <span>{tr(label)}</span>
            <span className="text-caption text-ink-600">{tr('غير متاح على الويب')}</span>
          </span>
          <Toggle label={tr(label)} checked={false} disabled onChange={() => undefined} />
        </div>
      ))}
    </div>
  );
}

/** Smart capture review and statement import. Mount inside the authenticated user shell. */
export function CapturePage() {
  const { t: tr, dir } = useTranslation();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const shortcut = shortcutFor(params.get('source'));
  const [selectedTab, setTab] = useState<Tab>('review');
  const [selectedPage, setPage] = useState(1);
  const tab = shortcut ?? selectedTab;
  const page = shortcut ? 1 : selectedPage;
  const manualSource = shortcut ? MANUAL[shortcut] : undefined;
  const [settings, setSettings] = useState(false);
  const [notice, setNotice] = useState('');
  const [importResult, setImportResult] = useState<{
    name: string;
    staged: number;
    duplicates: number;
  } | null>(null);
  const pending = useCandidates('PENDING', tab === 'review' ? page : 1);
  const confirmed = useCandidates('CONFIRMED', tab === 'recorded' ? page : 1);
  const source =
    tab === 'statement' || tab === 'receipt' || tab === 'sms' || tab === 'voice'
      ? SOURCES[tab]
      : 'STATEMENT';
  const sourceResults = useQuery({
    queryKey: ['capture', 'source', source, page],
    queryFn: () => sourcePage(source, page),
    enabled: tab === 'statement' || tab === 'receipt' || tab === 'sms' || tab === 'voice',
  });
  const accounts = useAccounts();
  const categories = useCategories();
  const mutation = useMutation({
    mutationFn: (operation: () => Promise<unknown>) => operation(),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['capture'] }),
        client.invalidateQueries({ queryKey: ['finance'] }),
      ]);
    },
  });

  function selectTab(next: Tab) {
    setTab(next);
    setPage(1);
    mutation.reset();
    if (params.has('source')) {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('source');
      setParams(nextParams, { replace: true });
    }
  }

  function openManual(next: Shortcut) {
    setPage(1);
    const nextParams = new URLSearchParams(params);
    nextParams.set('source', next);
    setParams(nextParams, { replace: true });
  }

  function goPage(next: number) {
    setTab(tab);
    setPage(next);
    if (params.has('source')) {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('source');
      setParams(nextParams, { replace: true });
    }
  }

  async function stageManual(item: CaptureInput) {
    let result: Awaited<ReturnType<typeof captureApi.stage>> | undefined;
    await mutation.mutateAsync(async () => {
      result = await captureApi.stage(item);
      return result;
    });
    if (result)
      setNotice(result.duplicateCount ? tr('العملية دي مكررة.') : tr('اتضافت العملية للمراجعة.'));
    selectTab('review');
  }

  async function importCsv(body: CaptureStatement, name: string) {
    let result: Awaited<ReturnType<typeof captureApi.statement>> | undefined;
    await mutation.mutateAsync(async () => {
      result = await captureApi.statement(body);
      return result;
    });
    if (result) {
      setImportResult({ name, staged: result.items.length, duplicates: result.duplicateCount });
      setNotice('');
    }
    selectTab('review');
  }

  if (pending.isPending || confirmed.isPending || accounts.isPending || categories.isPending)
    return <PageSpinner />;
  const error = pending.error ?? confirmed.error ?? accounts.error ?? categories.error;
  if (error || !pending.data || !confirmed.data || !accounts.data || !categories.data)
    return <PageError message={messageFor(error)} />;
  const current = tab === 'review' ? pending.data : confirmed.data;
  const bySource = tab === 'statement' || tab === 'receipt' || tab === 'sms' || tab === 'voice';
  const showPager = bySource
    ? page > 1 || Boolean(sourceResults.data?.hasNext)
    : tab !== 'telegram' && (page > 1 || current.total > current.pageSize);

  return (
    <section dir={dir} className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title={tr('التسجيل التلقائي')}
        description={tr('راجع رسائل البنوك وكشوف الحساب والإيصالات قبل تسجيلها.')}
        className="mb-0"
        action={
          <Button
            variant="secondary"
            icon={<Settings2 />}
            onClick={() => {
              setSettings(true);
            }}
          >
            {tr('إعدادات القراءة')}
          </Button>
        }
      />
      <nav data-tour="capture" aria-label={tr('أقسام التسجيل')} className="flex flex-wrap gap-1">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={
              tab === id || (id === 'review' && (tab === 'sms' || tab === 'voice'))
                ? 'page'
                : undefined
            }
            className={
              tab === id || (id === 'review' && (tab === 'sms' || tab === 'voice'))
                ? 'rounded-pill bg-ink-900 px-4 py-2 text-caption-medium text-white'
                : 'rounded-pill px-4 py-2 text-caption-medium text-ink-600 hover:bg-bg-soft'
            }
            onClick={() => {
              selectTab(id);
            }}
          >
            {tr(label)}
            {id === 'review'
              ? ` (${pending.data.total})`
              : id === 'recorded'
                ? ` (${confirmed.data.total})`
                : ''}
          </button>
        ))}
      </nav>
      {notice && (
        <p
          role="status"
          className="rounded-field bg-brand-50 px-4 py-3 text-caption-medium text-brand-600"
        >
          {notice}{' '}
          <button
            type="button"
            className="ms-2 underline"
            onClick={() => {
              setNotice('');
            }}
          >
            {tr('اقفل')}
          </button>
        </p>
      )}
      <ErrorNote message={mutation.isError ? messageFor(mutation.error) : null} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,29%)]">
        <div className="flex min-w-0 flex-col gap-3">
          {tab === 'review' && (
            <>
              {pending.data.total > 0 && (
                <div
                  className="flex items-center gap-3 rounded-field bg-brand-50 px-4 py-3.5 text-caption-medium text-ink-900"
                  role="status"
                >
                  <MessageSquare className="size-[18px] shrink-0 text-brand-600" aria-hidden />
                  <span>
                    {say(
                      `عندك ${countNoun(pending.data.total, TRANSACTION_NOUN)} للمراجعة. اختار الفئة وأكّد التسجيل.`,
                      `You have ${countNoun(pending.data.total, TRANSACTION_NOUN)} to review. Choose a category and confirm.`,
                    )}
                  </span>
                </div>
              )}
              {pending.data.items.map((item) => (
                <ReviewCard
                  key={item.id}
                  item={item}
                  categories={categories.data.categories}
                  accounts={accounts.data.accounts}
                  busy={mutation.isPending}
                  onConfirm={(body) => {
                    mutation.mutate(() => captureApi.confirm(item.id, body));
                  }}
                  onDismiss={() => {
                    mutation.mutate(() => captureApi.dismiss(item.id));
                  }}
                />
              ))}
              {pending.data.items.length === 0 && (
                <Card className="p-5 text-ink-600">{tr('مفيش عمليات محتاجة مراجعة دلوقتي.')}</Card>
              )}
            </>
          )}
          {tab === 'telegram' && <TelegramConnect />}
          {tab !== 'review' && tab !== 'telegram' && (
            <>
              <h2 className="text-h3">
                {tab === 'recorded'
                  ? tr('العمليات المسجلة')
                  : say(
                      `المسجلة · ${sourceLabel(source)}`,
                      `Recorded · ${tr(sourceLabel(source))}`,
                    )}
              </h2>
              {tab === 'statement' && (
                <CsvImport
                  accounts={accounts.data.accounts}
                  busy={mutation.isPending}
                  onImport={importCsv}
                  onExtract={captureApi.extract}
                />
              )}
              {(tab === 'receipt' || tab === 'sms' || tab === 'voice') && (
                <>
                  <p className="text-caption text-ink-600">
                    {tr('القراءة التلقائية مش متاحة على الويب. تقدر تضيف البيانات يدويًا للمراجعة.')}
                  </p>
                  <Button
                    className="self-start"
                    icon={<Plus />}
                    onClick={() => {
                      openManual(tab);
                    }}
                  >
                    {tr('ضيف بيانات يدويًا')}
                  </Button>
                </>
              )}
              {bySource && sourceResults.isPending ? (
                <PageSpinner />
              ) : bySource && sourceResults.isError ? (
                <ErrorNote message={messageFor(sourceResults.error)} />
              ) : (
                <ActivityList
                  items={bySource ? (sourceResults.data?.items ?? []) : current.items}
                />
              )}
            </>
          )}
          {showPager && (
            <div className="flex items-center justify-between gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => {
                  goPage(page - 1);
                }}
              >
                {tr('السابق')}
              </Button>
              <span className="text-caption text-ink-600">
                {tr('صفحة')} {page}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={
                  bySource ? !sourceResults.data?.hasNext : page * current.pageSize >= current.total
                }
                onClick={() => {
                  goPage(page + 1);
                }}
              >
                {tr('التالي')}
              </Button>
            </div>
          )}
          {tab === 'review' && (
            <>
              <div className="mt-1 flex items-center justify-between gap-2">
                <h2 className="text-h3">{tr('آخر اللي اتسجل')}</h2>
                <button
                  type="button"
                  className="text-caption-medium text-brand-600"
                  onClick={() => {
                    selectTab('recorded');
                  }}
                >
                  {tr('عرض الكل')} ({confirmed.data.total})
                </button>
              </div>
              <ActivityList items={confirmed.data.items.slice(0, 5)} />
            </>
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-4">
          {tab !== 'statement' && (
            <CsvImport
              accounts={accounts.data.accounts}
              busy={mutation.isPending}
              onImport={importCsv}
              onExtract={captureApi.extract}
            />
          )}
          {importResult && (
            <Card className="flex flex-col gap-3 rounded-[20px] p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-field bg-info-50 text-info-500">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-body-strong">{importResult.name}</p>
                  <p className="text-caption text-ink-600">
                    {importResult.staged} {tr('جديدة')} · {importResult.duplicates} {tr('مكررة')}
                  </p>
                </div>
                <Badge tone="brand">{tr('خلص')}</Badge>
              </div>
              {importResult.staged > 0 && (
                <Button
                  block
                  onClick={() => {
                    selectTab('review');
                  }}
                >
                  {tr('افتح قائمة المراجعة')}
                </Button>
              )}
            </Card>
          )}
          <div className="flex flex-col gap-3 rounded-lg bg-linear-to-br from-[#3ba9e6] to-[#1c7fc0] p-5 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-field bg-white/20">
                <Send className="size-5" aria-hidden />
              </span>
              <h2 className="text-body-strong">{tr('بوت تليجرام')}</h2>
            </div>
            <p className="text-caption">{tr('الربط مش متاح دلوقتي.')}</p>
          </div>
          <Card className="px-4 py-1">
            <IntegrationSettings />
          </Card>
        </aside>
      </div>
      <Dialog
        open={settings}
        title={tr('إعدادات القراءة')}
        onClose={() => {
          setSettings(false);
        }}
      >
        <IntegrationSettings />
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            className="text-caption-medium text-brand-600 underline"
            to="?source=sms"
            onClick={() => {
              setSettings(false);
            }}
          >
            {tr('ضيف رسالة يدويًا')}
          </Link>
          <Link
            className="text-caption-medium text-brand-600 underline"
            to="?source=voice"
            onClick={() => {
              setSettings(false);
            }}
          >
            {tr('ضيف عملية صوت يدويًا')}
          </Link>
        </div>
      </Dialog>
      {manualSource && (
        <ManualCapture
          key={manualSource}
          source={manualSource}
          accounts={accounts.data.accounts}
          busy={mutation.isPending}
          onClose={() => {
            selectTab(tab === 'sms' || tab === 'voice' ? 'review' : tab);
          }}
          onStage={stageManual}
          onPreviewSms={captureApi.previewSms}
        />
      )}
    </section>
  );
}
