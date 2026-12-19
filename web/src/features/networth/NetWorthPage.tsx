import { useTranslation } from '@/lib/i18n/useTranslation';
import { Download, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { HoldingDialog } from '@/features/holdings/HoldingDialog';
import { useGold, useHoldings, useNetWorth, type NetWorthRange } from '@/features/holdings/hooks';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { AllocationDonut } from './AllocationDonut';
import { AssetsPanel } from './AssetsPanel';
import { LiabilitiesPanel } from './LiabilitiesPanel';
import { NetWorthHero } from './NetWorthHero';
import { AssetsPhone, LiabilitiesStrip } from './NetWorthPhone';
import { donutSlices } from './allocation';
import { buildAssetRows } from './asset-rows';

export function NetWorthPage() {
  const { t: tr } = useTranslation();
  const [range, setRange] = useState<NetWorthRange>('3m');
  const [adding, setAdding] = useState(false);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const netWorth = useNetWorth(range);
  const holdings = useHoldings();
  const gold = useGold();

  if (netWorth.isPending) return <PageSpinner />;
  if (netWorth.isError) return <PageError message={messageFor(netWorth.error)} />;
  const data = netWorth.data;
  const rows = buildAssetRows(data.allocation, holdings.data, gold.data);
  const add = () => {
    setAdding(true);
  };

  return (
    <>
      {!desktop && <h1 className="sr-only">{tr('صافي الثروة')}</h1>}
      {desktop && (
        <PageHeader
          title={tr('صافي الثروة')}
          description={tr('كل اللي بتملكه ناقص اللي عليك · حسب آخر الأسعار المسجلة')}
          action={
            <>
              <Button
                variant="secondary"
                className="print:hidden"
                onClick={() => {
                  window.print();
                }}
              >
                {tr('تقرير PDF')}
                <Download aria-hidden />
              </Button>
              <Button icon={<Plus />} onClick={add} className="print:hidden">
                {tr('ضيف أصل')}
              </Button>
            </>
          }
        />
      )}
      <div className="flex flex-col gap-5 max-lg:gap-6">
        <NetWorthHero data={data} range={range} onRange={setRange} />
        {data.pricesStale && (
          <p className="rounded-field bg-warning-50 px-4 py-3 text-caption-medium text-warning-700">
            {tr('بعض الأسعار قديمة أو لسه متسجلتش، فالقيم دي ممكن تفرق عن السوق.')}
          </p>
        )}
        {desktop ? (
          <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)_minmax(0,360px)] xl:grid-cols-[400px_minmax(0,1fr)_400px]">
            <AllocationDonut slices={donutSlices(data.allocation)} assetsTotal={data.assetsTotal} />
            <AssetsPanel rows={rows} />
            <LiabilitiesPanel liabilities={data.liabilities} />
          </div>
        ) : (
          <div className="relative -mt-12 flex flex-col gap-4 rounded-t-lg bg-bg-canvas pt-5">
            <AssetsPhone rows={rows} onAdd={add} />
            <LiabilitiesStrip liabilities={data.liabilities} />
          </div>
        )}
      </div>
      {adding && (
        <HoldingDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
