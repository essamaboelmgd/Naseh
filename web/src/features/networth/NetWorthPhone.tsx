import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AssetTile } from '@/features/holdings/AssetTile';
import { CLASS_ICON, CLASS_TONE } from '@/features/holdings/holding-labels';
import { Money } from '@/features/finance/Money';
import type { NetWorth } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import type { AssetRow } from './asset-rows';
import { classColor } from './allocation';
import { LiabilityRows } from './LiabilitiesPanel';

/** The phone's "بتملك إيه" list: a share bar under each kind of asset. */
export function AssetsPhone({ rows, onAdd }: { rows: readonly AssetRow[]; onAdd: () => void }) {
  const { t: tr } = useTranslation();
  const hidden = useBalancesHidden();
  return (
    <section aria-label={tr('بتملك إيه')} className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-h2">{tr('بتملك إيه')}</h2>
        <button
          type="button"
          aria-label={tr('ضيف أصل')}
          onClick={onAdd}
          className="text-caption-medium text-brand-600"
        >
          {tr('+ أصل')}
        </button>
      </div>
      <Card className="flex flex-col divide-y divide-line-default px-4">
        {rows.length === 0 && (
          <p className="py-8 text-center text-caption text-ink-600">{tr('لسه مفيش أصول.')}</p>
        )}
        {rows.map((row) => (
          <Link key={row.assetClass} to={row.href} className="flex flex-col gap-2.5 py-3.5">
            <span className="flex items-center gap-3">
              <AssetTile icon={CLASS_ICON[row.assetClass]} tone={CLASS_TONE[row.assetClass]} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-strong">{row.title}</span>
                <span className="truncate text-caption text-ink-600">{row.subtitle}</span>
              </span>
              <Money value={row.total} size="s" privateBalance />
            </span>
            {!hidden && (
              <span
                role="meter"
                aria-label={row.title}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(row.shareBp / 100)}
                className="relative block h-1.5 overflow-hidden rounded-pill bg-bg-soft"
              >
                <span
                  className="absolute inset-y-0 start-0 rounded-pill"
                  style={{
                    width: `${row.shareBp / 100}%`,
                    backgroundColor: classColor(row.assetClass),
                  }}
                />
              </span>
            )}
          </Link>
        ))}
      </Card>
    </section>
  );
}

/** The red strip of what is owed; it opens the list behind it. */
export function LiabilitiesStrip({
  liabilities,
  currency,
}: {
  liabilities: NetWorth['liabilities'];
  currency: string;
}) {
  const { t: tr, currency: currencyLabel } = useTranslation();
  const balance = useBalanceFormatter();
  const [open, setOpen] = useState(false);
  const hasItems = liabilities.items.length > 0;
  return (
    <section aria-label={tr('التزامات وديون عليك')} className="rounded-md bg-danger-50 px-5">
      <button
        type="button"
        aria-expanded={open}
        disabled={!hasItems}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="flex h-[60px] w-full items-center gap-3 text-start"
      >
        <span className="flex-1 text-body-strong">{tr('التزامات وديون عليك')}</span>
        <span className="tabular text-body-strong text-danger-600">
          <bdi dir="ltr">
            {liabilities.total > 0 && '−'}
            {balance(liabilities.total)}
          </bdi>{' '}
          {currencyLabel(currency)}
        </span>
        {hasItems && (
          <ChevronDown
            className={cn('size-4 text-danger-600 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        )}
      </button>
      {open && (
        <div className="flex flex-col divide-y divide-danger-500/10 pb-2">
          <LiabilityRows items={liabilities.items} currency={currency} />
        </div>
      )}
    </section>
  );
}

export function AddAssetFab({ onAdd }: { onAdd: () => void }) {
  const { t: tr } = useTranslation();
  return (
    <button
      type="button"
      aria-label={tr('ضيف أصل')}
      onClick={onAdd}
      className="grid size-10 place-items-center rounded-full bg-ink-900 text-white"
    >
      <Plus className="size-5" aria-hidden />
    </button>
  );
}
