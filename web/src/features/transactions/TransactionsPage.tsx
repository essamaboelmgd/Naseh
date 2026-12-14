import { ListFilter, Plus, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import {
  useAccounts,
  useCategories,
  useTransactions,
  type TransactionFilters,
} from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { useDebounced } from '@/hooks/useDebounced';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor, type Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount, formatDate, formatDay } from '@/lib/format';
import { BulkBar } from './BulkBar';
import { groupByDay } from './group-by-day';
import { useRecord } from './record-context';
import { TransactionDetail } from './TransactionDetail';
import { TransactionRow } from './TransactionRow';

const PAGE_SIZE = 30;

type TypeFilter = 'ALL' | NonNullable<TransactionFilters['type']>;
const TYPE_CHIPS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'EXPENSE', label: 'مصروفات' },
  { value: 'INCOME', label: 'دخل' },
  { value: 'TRANSFER', label: 'تحويلات' },
  { value: 'REFUND', label: 'استرجاع' },
];

export function TransactionsPage() {
  const record = useRecord();
  const wide = useMediaQuery('(min-width: 1024px)');
  const accounts = useAccounts(true);
  const categories = useCategories();

  const [type, setType] = useState<TypeFilter>('ALL');
  const [params] = useSearchParams();
  const [accountId, setAccountId] = useState(params.get('accountId') ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const q = useDebounced(search.trim());

  const filters: TransactionFilters = {
    page,
    pageSize: PAGE_SIZE,
    ...(type === 'ALL' ? {} : { type }),
    ...(accountId ? { accountId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q ? { q } : {}),
  };
  const transactions = useTransactions(filters);
  const data = transactions.data;
  const open = data?.items.find((item) => item.id === openId) ?? null;
  const filtered = type !== 'ALL' || accountId || categoryId || q;
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const resetPage =
    <T,>(apply: (value: T) => void) =>
    (value: T) => {
      apply(value);
      setPage(1);
    };

  const toggle = (transaction: Transaction) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(transaction.id)) next.delete(transaction.id);
      else next.add(transaction.id);
      return next;
    });
  };

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  return (
    <>
      <PageHeader
        title="العمليات"
        description="كل فلوس دخلت أو خرجت، بالتاريخ."
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                if (selecting) stopSelecting();
                else setSelecting(true);
              }}
            >
              {selecting ? 'خلّصت' : 'تحديد'}
            </Button>
            <Button
              icon={<Plus className="size-5" />}
              onClick={() => {
                record();
              }}
            >
              سجّل عملية
            </Button>
          </div>
        }
      />

      <div className="mb-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="نوع العملية">
          {TYPE_CHIPS.map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={type === chip.value}
              onClick={() => {
                resetPage(setType)(chip.value);
              }}
              className={cn(
                'h-9 rounded-pill border px-4 text-caption-medium transition-colors',
                type === chip.value
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-line-default bg-bg-surface text-ink-600 hover:text-ink-900',
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div className="grid items-end gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className="relative flex items-center">
            <span className="sr-only">دوّر</span>
            <Search
              className="pointer-events-none absolute start-4 size-5 text-ink-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="دوّر بالاسم أو الملاحظة أو المبلغ"
              value={search}
              onChange={(event) => {
                resetPage(setSearch)(event.target.value);
              }}
              className="h-12 w-full rounded-sm border border-line-default bg-bg-surface ps-12 pe-4 text-body placeholder:text-ink-400 focus:border-ink-900 focus:outline-none"
            />
          </label>
          <Select
            label="الحساب"
            value={accountId}
            options={[
              { value: '', label: 'كل الحسابات' },
              ...(accounts.data?.accounts ?? []).map((account) => ({
                value: account.id,
                label: account.name,
              })),
            ]}
            onChange={(event) => {
              resetPage(setAccountId)(event.target.value);
            }}
          />
          <Select
            label="الفئة"
            value={categoryId}
            options={[
              { value: '', label: 'كل الفئات' },
              ...(categories.data?.categories ?? [])
                .filter((category) => !category.parentId)
                .map((category) => ({ value: category.id, label: category.name })),
            ]}
            onChange={(event) => {
              resetPage(setCategoryId)(event.target.value);
            }}
          />
        </div>
      </div>

      {data && data.history.hiddenCount > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md bg-accent-50 px-4 py-3">
          <p className="flex items-center gap-2 text-caption-medium text-ink-900">
            <Sparkles className="size-4 text-[#9A6B00]" aria-hidden />
            فيه {formatCount(data.history.hiddenCount)} عملية أقدم من{' '}
            {data.history.limitedFrom ? formatDate(data.history.limitedFrom) : '٩٠ يوم'}. الخطة
            المجانية بتعرض آخر ٩٠ يوم.
          </p>
          <Link to="/subscription" className="text-caption-medium text-brand-600 hover:underline">
            اعرض كل التاريخ
          </Link>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          {data && data.total > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line-default px-5 py-4">
              <span className="text-caption text-ink-600">{formatCount(data.total)} عملية</span>
              <span className="flex items-center gap-2 text-caption text-ink-600">
                دخل{' '}
                <Money
                  value={data.totals.income}
                  currency={data.totals.currency}
                  className="text-brand-600"
                />
              </span>
              <span className="flex items-center gap-2 text-caption text-ink-600">
                صرف <Money value={data.totals.spending} currency={data.totals.currency} />
              </span>
              {transactions.isFetching && <Spinner className="ms-auto size-4 text-ink-400" />}
            </div>
          )}

          {transactions.isPending ? (
            <div className="grid h-60 place-items-center">
              <Spinner className="size-6 text-brand-500" />
            </div>
          ) : transactions.isError ? (
            <div className="p-5">
              <ErrorNote message={messageFor(transactions.error)} />
            </div>
          ) : data && data.items.length === 0 ? (
            <EmptyState
              icon={<ListFilter className="size-6" />}
              title={filtered ? 'مفيش عمليات بالشروط دي' : 'لسه مسجلتش ولا عملية'}
              body={
                filtered
                  ? 'جرّب تشيل فلتر أو تدوّر بكلمة تانية.'
                  : 'سجّل أول مصروف أو دخل، وهيظهر هنا بالتاريخ.'
              }
            />
          ) : (
            <div className="flex flex-col py-2">
              {groupByDay(data?.items ?? []).map((group) => (
                <section key={group.key} aria-label={formatDay(group.date)} className="px-2">
                  <h3 className="px-3 pt-4 pb-1 text-caption-medium text-ink-400">
                    {formatDay(group.date)}
                  </h3>
                  {group.items.map((transaction) =>
                    selecting ? (
                      <label
                        key={transaction.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md ps-3 hover:bg-bg-soft"
                      >
                        <input
                          type="checkbox"
                          className="size-5 accent-brand-500"
                          aria-label={`اختار ${transaction.title ?? transaction.category?.name ?? 'العملية'}`}
                          checked={selected.has(transaction.id)}
                          onChange={() => {
                            toggle(transaction);
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <TransactionRow transaction={transaction} />
                        </div>
                      </label>
                    ) : (
                      <TransactionRow
                        key={transaction.id}
                        transaction={transaction}
                        selected={transaction.id === openId}
                        onOpen={(item) => {
                          setOpenId(item.id);
                        }}
                      />
                    ),
                  )}
                </section>
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav
              aria-label="الصفحات"
              className="flex items-center justify-between border-t border-line-default px-5 py-3"
            >
              <Button
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage((current) => current - 1);
                }}
              >
                الأحدث
              </Button>
              <span className="text-caption text-ink-600 tabular">
                {formatCount(page)} من {formatCount(pages)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={page >= pages}
                onClick={() => {
                  setPage((current) => current + 1);
                }}
              >
                الأقدم
              </Button>
            </nav>
          )}
        </Card>

        {wide && (
          <Card className="sticky top-10 p-6">
            {open ? (
              <TransactionDetail
                transaction={open}
                onClose={() => {
                  setOpenId(null);
                }}
              />
            ) : (
              <p className="py-10 text-center text-body text-ink-600">
                اختار عملية من القائمة عشان تشوف تفاصيلها.
              </p>
            )}
          </Card>
        )}
      </div>

      {!wide && (
        <Dialog
          open={open !== null}
          title="تفاصيل العملية"
          onClose={() => {
            setOpenId(null);
          }}
        >
          {open && (
            <TransactionDetail
              transaction={open}
              onClose={() => {
                setOpenId(null);
              }}
            />
          )}
        </Dialog>
      )}

      {selecting && selected.size > 0 && <BulkBar ids={[...selected]} onDone={stopSelecting} />}
    </>
  );
}
