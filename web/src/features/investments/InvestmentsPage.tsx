import { useTranslation } from '@/lib/i18n/useTranslation';
import { Bell, Plus, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { AlertDialog } from '@/features/alerts/AlertDialog';
import { HoldingDialog } from '@/features/holdings/HoldingDialog';
import { SoonTag } from '@/features/holdings/SoonTag';
import { useStocksOpen } from '@/features/holdings/stocks-open';
import { useHoldings, usePriceAlerts, useUpdateAlert } from '@/features/holdings/hooks';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor, type Holding } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatSignedBp } from '@/lib/format';
import { Money } from '@/features/finance/Money';
import { HoldingsTable } from './HoldingsTable';
import { InvestmentStats } from './InvestmentStats';
import { PhoneGroup } from './InvestmentsPhone';
import { SelectedPanel } from './SelectedPanel';
import { EMPTY_TEXT, TABS, inTab, parseTab, type InvestmentTab } from './investment-tabs';

function DesktopTabs({
  tab,
  stocksOpen,
  onTab,
}: {
  tab: InvestmentTab;
  stocksOpen: boolean;
  onTab: (tab: InvestmentTab) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <div
      role="radiogroup"
      aria-label={tr('نوع الاستثمار')}
      className="inline-flex h-[43px] items-center gap-1 self-start rounded-pill border border-line-default bg-bg-surface px-1"
    >
      {TABS.map((item) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={tab === item.value}
          onClick={() => {
            onTab(item.value);
          }}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-pill px-4 py-1.5 whitespace-nowrap',
            tab === item.value
              ? 'text-body-strong text-ink-900'
              : 'text-caption-medium text-ink-600 hover:text-ink-900',
          )}
        >
          {tr(item.label)}
          {item.value === 'stocks' && !stocksOpen && <SoonTag />}
        </button>
      ))}
    </div>
  );
}

function PhoneStats({
  value,
  profit,
  profitBp,
}: {
  value: number;
  profit: number;
  profitBp: number | null;
}) {
  const { t: tr } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3.5">
      <Card className="flex flex-col items-start gap-1 p-4">
        <span className="text-caption text-ink-600">{tr('العائد الكلي')}</span>
        <Money value={profit} size="m" signed className={profit < 0 ? 'text-danger-600' : ''} />
        {profitBp !== null && (
          <span dir="ltr" className="text-caption text-ink-600">
            {formatSignedBp(profitBp)}
          </span>
        )}
      </Card>
      <Card className="flex flex-col items-start gap-1 p-4">
        <span className="text-caption text-ink-600">{tr('قيمة استثماراتك')}</span>
        <Money value={value} size="m" />
      </Card>
    </div>
  );
}

export function InvestmentsPage() {
  const { t: tr } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get('tab'));
  const desktop = useMediaQuery('(min-width: 1024px)');
  const investments = useHoldings('STOCK,CERTIFICATE,CRYPTO');
  const others = useHoldings('REAL_ESTATE,OTHER');
  const alerts = usePriceAlerts();
  const updateAlert = useUpdateAlert();
  const stocksOpen = useStocksOpen();
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [alertFor, setAlertFor] = useState<Holding | null>(null);

  if (investments.isPending || others.isPending) return <PageSpinner />;
  if (investments.isError) return <PageError message={messageFor(investments.error)} />;
  if (others.isError) return <PageError message={messageFor(others.error)} />;

  const all = [...investments.data.holdings, ...others.data.holdings];
  const list = all.filter((holding) => inTab(holding, tab));
  const selected = list.find((holding) => holding.id === picked) ?? list[0] ?? null;
  const alertOf = (holding: Holding) =>
    alerts.data?.alerts.find(
      (item) => item.kind === holding.kind && item.symbol === holding.symbol,
    );
  const summary = investments.data.summary;
  const certificates = investments.data.holdings.filter((h) => h.kind === 'CERTIFICATE').length;
  const stocksSoon = tab === 'stocks' && !stocksOpen;
  const add = () => {
    setAdding(true);
  };
  const changeTab = (next: InvestmentTab) => {
    setParams(next === 'all' ? {} : { tab: next }, { replace: true });
  };

  return (
    <>
      <PageHeader
        title={tr('استثماراتك')}
        description={tr(
          stocksOpen ? 'أسهم البورصة المصرية، شهادات وكريبتو' : 'شهادات وكريبتو وعقارات',
        )}
        className="max-lg:mb-3.5 max-lg:flex-nowrap"
        action={
          desktop ? (
            <>
              <Link to="/price-alerts" className={buttonClass({ variant: 'secondary' })}>
                {tr('تنبيهات الأسعار')}
                <Bell aria-hidden />
              </Link>
              <Button data-tour="investments" icon={<Plus />} onClick={add}>
                {tr('ضيف استثمار')}
              </Button>
            </>
          ) : (
            <button
              type="button"
              data-tour="investments"
              aria-label={tr('ضيف استثمار')}
              onClick={add}
              className="grid size-10 place-items-center rounded-full bg-ink-900 text-white"
            >
              <Plus className="size-5" aria-hidden />
            </button>
          )
        }
      />

      {all.length === 0 ? (
        <Card>
          <EmptyState
            icon={<TrendingUp className="size-6" />}
            title={tr('لسه مفيش استثمارات')}
            body={tr(
              stocksOpen ? EMPTY_TEXT.all : 'ضيف شهادة أو عملة رقمية وهتشوف قيمتها وربحها هنا.',
            )}
            action={<Button onClick={add}>{tr('ضيف أول استثمار')}</Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {desktop ? (
            <>
              <InvestmentStats summary={summary} certificates={certificates} />
              <DesktopTabs tab={tab} stocksOpen={stocksOpen} onTab={changeTab} />
            </>
          ) : (
            <>
              <Segmented
                block
                label={tr('نوع الاستثمار')}
                value={tab}
                options={TABS.map((item) => ({
                  ...item,
                  label: tr(item.label),
                  note: item.value === 'stocks' && !stocksOpen ? tr('قريبًا') : undefined,
                }))}
                onChange={changeTab}
              />
              <PhoneStats
                value={summary.value}
                profit={summary.profit}
                profitBp={summary.profitBp}
              />
            </>
          )}
          {summary.pricesStale && (
            <p className="rounded-field bg-warning-50 px-4 py-3 text-caption-medium text-warning-700">
              {tr('بعض الأسعار قديمة أو لسه متسجلتش، فالقيم دي ممكن تفرق عن السوق.')}
            </p>
          )}
          {list.length === 0 ? (
            <Card>
              <EmptyState
                icon={<TrendingUp className="size-6" />}
                title={tr(stocksSoon ? 'الأسهم جاية قريبًا' : 'مفيش حاجة هنا')}
                body={tr(
                  stocksSoon
                    ? 'بنجهّز مصدر موثوق لأسعار البورصة المصرية عشان الأرقام تبقى صح.'
                    : EMPTY_TEXT[tab],
                )}
              />
            </Card>
          ) : desktop ? (
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
              <HoldingsTable
                holdings={list}
                selectedId={selected?.id ?? null}
                onSelect={setPicked}
              />
              {selected && (
                <SelectedPanel
                  holding={selected}
                  alert={alertOf(selected)}
                  onToggleAlert={(enabled) => {
                    const found = alertOf(selected);
                    if (found) updateAlert.mutate({ id: found.id, body: { enabled } });
                  }}
                  onNewAlert={() => {
                    setAlertFor(selected);
                  }}
                />
              )}
            </div>
          ) : tab === 'all' ? (
            <>
              <PhoneGroup
                title={tr('أسهم البورصة المصرية')}
                holdings={list.filter((holding) => holding.kind === 'STOCK')}
              />
              <PhoneGroup
                title={tr('شهادات وكريبتو')}
                holdings={list.filter((holding) => holding.kind !== 'STOCK')}
              />
            </>
          ) : (
            <PhoneGroup holdings={list} />
          )}
        </div>
      )}

      {adding && (
        <HoldingDialog
          initialKind={stocksOpen ? 'STOCK' : 'CERTIFICATE'}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
      {alertFor && alertFor.symbol && (
        <AlertDialog
          preset={{
            kind: alertFor.kind === 'CRYPTO' ? 'CRYPTO' : 'STOCK',
            symbol: alertFor.symbol,
          }}
          onClose={() => {
            setAlertFor(null);
          }}
        />
      )}
    </>
  );
}
