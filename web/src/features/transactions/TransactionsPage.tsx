import { useTranslation } from '@/lib/i18n/useTranslation';
import {
  CalendarDays,
  ChevronDown,
  Download,
  FileClock,
  Ellipsis,
  ListChecks,
  ListFilter,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Menu } from '@/components/layout/Menu';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { chipClass } from '@/components/ui/chip-style';
import { useTransactions } from '@/features/finance/hooks';
import { draftCopy } from '@/features/offline/draft-copy';
import { TRANSACTION_NOUN, countNoun } from '@/lib/plural';
import { BulkBar } from './BulkBar';
import { FilterBar } from './FilterBar';
import { FilterSelect } from './FilterSelect';
import { monthOptions } from './month-filter';
import { useRecord } from './record-context';
import { TransactionResults } from './TransactionResults';
import { PAGE_SIZE, useFilters, usePicking } from './view-state';

const roundButton =
  'grid size-10 place-items-center rounded-full border border-line-default bg-bg-surface';

export function TransactionsPage() {
  const { t: translateCopy, locale } = useTranslation();
  const record = useRecord();
  const location = useLocation();
  const view = useFilters();
  const picking = usePicking();
  const [showMore, setShowMore] = useState(false);
  const transactions = useTransactions(view.query);
  const months = monthOptions(new Date(), locale);
  const monthLabel = months.find((option) => option.value === view.month)?.label ?? '';
  const total = transactions.data?.total;
  const monthSelect = {
    label: translateCopy('الشهر'),
    value: view.month,
    options: months,
    onChange: view.changeMonth,
  };

  const menu = (
    <Menu
      label={translateCopy('خيارات تانية')}
      triggerClassName={chipClass(view.filters.type === 'REFUND', 'w-9 px-0')}
      trigger={<Ellipsis aria-hidden />}
      items={[
        {
          label: translateCopy('المرتجعات بس'),
          icon: RotateCcw,
          onSelect: () => {
            view.change({ type: view.filters.type === 'REFUND' ? 'ALL' : 'REFUND' });
          },
        },
        {
          label: picking.picked ? translateCopy('خلّصت التحديد') : translateCopy('تحديد'),
          icon: ListChecks,
          onSelect: picking.toggle,
        },
      ]}
    />
  );

  return (
    <>
      <div className="relative">
        <PageHeader
          title={translateCopy('العمليات')}
          deskDescription
          description={
            total === undefined
              ? monthLabel
              : `${monthLabel} · ${countNoun(total, TRANSACTION_NOUN)}`
          }
          action={
            <div className="hidden items-center gap-2.5 lg:flex">
              <FilterSelect
                {...monthSelect}
                icon={<ChevronDown className="order-1 size-4" aria-hidden />}
                className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-line-default bg-bg-surface px-3.5 text-caption-medium"
              />
              <Link to="/settings#data" className={buttonClass({ variant: 'secondary' })}>
                <Download className="size-[18px]" aria-hidden />
                {translateCopy('تصدير Excel')}
              </Link>
              <Link to="/import" className={buttonClass({ variant: 'secondary' })}>
                <Upload className="size-[18px]" aria-hidden />
                {translateCopy('استيراد كشف')}
              </Link>
              <Button
                icon={<Plus />}
                onClick={() => {
                  record();
                }}
              >
                {translateCopy('سجّل عملية')}
              </Button>
            </div>
          }
        />
        <div className="absolute end-0 top-0 flex gap-2 lg:hidden">
          <button
            type="button"
            aria-label={translateCopy('فلترة')}
            aria-expanded={showMore}
            onClick={() => {
              setShowMore((current) => !current);
            }}
            className={roundButton}
          >
            <ListFilter className="size-5" aria-hidden />
          </button>
          <FilterSelect
            {...monthSelect}
            iconOnly
            icon={<CalendarDays className="size-5" aria-hidden />}
            className={roundButton}
          />
        </div>
      </div>

      <Link
        to="/drafts"
        className="mb-4 inline-flex items-center gap-2 text-body-strong text-brand-600"
      >
        <FileClock className="size-4" aria-hidden /> {draftCopy(locale === 'en').title}
      </Link>

      <FilterBar
        filters={view.filters}
        onChange={view.change}
        showMore={showMore}
        autoFocus={Boolean((location.state as { search?: boolean } | null)?.search)}
        menu={menu}
      />

      <TransactionResults
        result={transactions}
        page={view.page}
        pageSize={PAGE_SIZE}
        onPage={view.setPage}
        narrowed={view.narrowed}
        picked={picking.picked}
        onPick={picking.pick}
      />

      {picking.picked && picking.picked.size > 0 && (
        <BulkBar ids={[...picking.picked]} onDone={picking.stop} />
      )}
    </>
  );
}
