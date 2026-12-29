import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { ListFilter, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import type { useTransactions } from '@/features/finance/hooks';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatSigned } from '@/features/finance/labels';
import { messageFor, type Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { TRANSACTION_NOUN, countNoun } from '@/lib/plural';
import { FirstRunEmpty } from './FirstRunEmpty';
import { Pager } from './Pager';
import { TransactionDays } from './TransactionDays';
import { TransactionDetail } from './TransactionDetail';
import { TransactionTable } from './TransactionTable';

interface TransactionResultsProps {
  result: ReturnType<typeof useTransactions>;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  narrowed: boolean;
  picked: ReadonlySet<string> | null;
  onPick: (transaction: Transaction) => void;
}

type Page = NonNullable<TransactionResultsProps['result']['data']>;

type ListingProps = Omit<TransactionResultsProps, 'result' | 'narrowed'> & { data: Page };

export function TransactionResults({ result, narrowed, ...rest }: TransactionResultsProps) {
  const { t: translateCopy } = useTranslation();
  if (result.isPending) {
    return (
      <Card className="grid h-60 place-items-center">
        <Spinner className="size-6 text-brand-500" />
      </Card>
    );
  }
  if (result.isError) return <PageError message={messageFor(result.error)} />;
  const data = result.data;
  return (
    <>
      <HistoryNotice history={data.history} />
      {data.items.length === 0 ? (
        <Card>
          {narrowed ? (
            <EmptyState
              icon={<ListFilter className="size-6" />}
              title={translateCopy('مفيش عمليات بالشروط دي')}
              body={translateCopy('جرّب تشيل فلتر أو تدوّر بكلمة تانية.')}
            />
          ) : (
            <FirstRunEmpty />
          )}
        </Card>
      ) : (
        <Listing data={data} {...rest} />
      )}
    </>
  );
}

function Listing({ data, page, pageSize, onPage, picked, onPick }: ListingProps) {
  const { t: translateCopy } = useTranslation();
  const desktop = useMediaQuery('(min-width: 768px)');
  const sidePanel = useMediaQuery('(min-width: 1600px)');
  // Undefined until the user chooses: the side panel then shows the newest transaction.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const fallback = sidePanel && openId === undefined ? data.items[0] : undefined;
  const open = data.items.find((item) => item.id === openId) ?? fallback ?? null;
  const close = () => {
    setOpenId(null);
  };
  const selection = {
    items: data.items,
    openId: open?.id ?? null,
    onOpen: (item: Transaction) => {
      setOpenId(item.id);
    },
    picked,
    onPick,
  };

  return (
    <div className="flex items-start gap-5">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <Totals totals={data.totals} />
        <Card className="overflow-hidden max-md:contents">
          {desktop ? (
            <TransactionTable {...selection} />
          ) : (
            <TransactionDays {...selection} days={data.days} />
          )}
          <Pager
            page={page}
            pageSize={pageSize}
            pages={Math.max(1, Math.ceil(data.total / pageSize))}
            shown={data.items.length}
            total={data.total}
            onPage={onPage}
          />
        </Card>
      </div>
      {sidePanel && open && (
        <Card className="sticky top-5 w-[400px] shrink-0 p-[22px]">
          <TransactionDetail transaction={open} onClose={close} titled />
        </Card>
      )}
      {!sidePanel && (
        <Dialog open={open !== null} title={translateCopy('تفاصيل العملية')} onClose={close}>
          {open && <TransactionDetail transaction={open} onClose={close} />}
        </Dialog>
      )}
    </div>
  );
}

function Totals({ totals }: { totals: Page['totals'] }) {
  const { t: translateCopy } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-2.5 md:gap-5">
      <Card className="flex flex-col gap-1 p-3.5">
        <span className="text-caption text-ink-600">{translateCopy('دخل')}</span>
        <span className="tabular break-all text-body-strong text-brand-600 md:text-number-m">
          {formatAmount(totals.income)}
        </span>
      </Card>
      <Card className="flex flex-col gap-1 p-3.5">
        <span className="text-caption text-ink-600">{translateCopy('صرف')}</span>
        <span className="tabular break-all text-body-strong md:text-number-m">
          {formatAmount(totals.spending)}
        </span>
      </Card>
      <Card className="flex flex-col gap-1 p-3.5">
        <span className="text-caption text-ink-600">{translateCopy('صافي')}</span>
        <span
          dir="ltr"
          className={cn(
            'tabular break-all text-start text-body-strong md:text-number-m',
            totals.net > 0 && 'text-brand-600',
          )}
        >
          {formatSigned(totals.net)}
        </span>
      </Card>
    </div>
  );
}

function HistoryNotice({ history }: { history: Page['history'] }) {
  const { dates, t: translateCopy } = useTranslation();
  if (history.hiddenCount === 0) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md bg-accent-50 px-4 py-3">
      <p className="flex items-center gap-2 text-caption-medium">
        <Sparkles className="size-4 text-warning-700" aria-hidden />
        {say(
          `فيه ${countNoun(history.hiddenCount, TRANSACTION_NOUN)} أقدم من ${history.limitedFrom ? dates.date(history.limitedFrom) : '90 يوم'}. الخطة المجانية بتعرض آخر 90 يوم.`,
          `The free plan shows the last 90 days. ${countNoun(history.hiddenCount, TRANSACTION_NOUN)} ${history.hiddenCount === 1 ? 'is' : 'are'} hidden${history.limitedFrom ? ` before ${dates.date(history.limitedFrom)}` : ''}.`,
        )}
      </p>
      <Link to="/subscription" className="text-caption-medium text-brand-600 hover:underline">
        {translateCopy('اعرض كل التاريخ')}
      </Link>
    </div>
  );
}
