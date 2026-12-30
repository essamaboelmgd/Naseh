import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Card } from '@/components/ui/Card';
import { AssetTile } from '@/features/holdings/AssetTile';
import { ChangeBadge } from '@/features/holdings/ChangeBadge';
import {
  KIND_ICON,
  KIND_TONE,
  holdingSubtitle,
  holdingTitle,
  quantityLabel,
} from '@/features/holdings/holding-labels';
import { formatSigned } from '@/features/finance/labels';
import type { Holding } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatUnitPrice } from '@/lib/format';
import { CERTIFICATE_NOUN, countNoun } from '@/lib/plural';

const COLUMNS =
  'grid min-w-[530px] grid-cols-[minmax(120px,1.4fr)_minmax(76px,.8fr)_minmax(70px,.85fr)_minmax(70px,.85fr)_minmax(90px,1fr)_minmax(80px,.9fr)] items-center gap-1 px-2';

const quantityText = (holding: Holding) =>
  holding.kind === 'CERTIFICATE' ? countNoun(1, CERTIFICATE_NOUN) : quantityLabel(holding);

function ProfitCell({ holding }: { holding: Holding }) {
  const monthly = holding.certificate?.monthlyIncome;
  if (holding.kind === 'CERTIFICATE' && monthly) {
    return (
      <span className="flex flex-col items-end">
        <bdi dir="ltr" className="tabular text-body-strong text-brand-600">
          {formatSigned(monthly)}
        </bdi>
        <span className="text-caption text-ink-600">{say('كل شهر', 'a month')}</span>
      </span>
    );
  }
  return <ChangeBadge bp={holding.profitBp} />;
}

function Row({
  holding,
  selected,
  onSelect,
}: {
  holding: Holding;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t: tr, locale } = useTranslation();
  const Icon = KIND_ICON[holding.kind];
  const cost =
    holding.kind === 'CERTIFICATE' ? holding.certificate?.principal : holding.averageCost;
  return (
    <li className="border-b border-line-default last:border-b-0">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(COLUMNS, 'w-full py-[13px] text-start hover:bg-bg-soft/40')}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <AssetTile icon={Icon} tone={KIND_TONE[holding.kind]} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-strong">{holdingTitle(holding, locale)}</span>
            <span className="line-clamp-2 text-caption text-ink-600">
              {holdingSubtitle(holding, locale)}
            </span>
          </span>
        </span>
        <span className="text-caption-medium">{quantityText(holding)}</span>
        <span className="tabular text-body text-ink-600">
          {cost == null
            ? '—'
            : holding.kind === 'CERTIFICATE'
              ? formatAmount(cost)
              : formatUnitPrice(cost)}
        </span>
        <span className="tabular text-body">
          {holding.unitPrice === null ? '—' : formatUnitPrice(holding.unitPrice)}
        </span>
        <span className="tabular text-end text-body-strong whitespace-nowrap">
          {formatAmount(holding.value)} {tr('ج.م')}
        </span>
        <span className="flex min-w-0 justify-end text-end [&>*]:max-w-full [&>*]:whitespace-normal">
          <ProfitCell holding={holding} />
        </span>
      </button>
    </li>
  );
}

/** The holdings table of the investments screen; picking a row fills the panel beside it. */
export function HoldingsTable({
  holdings,
  selectedId,
  onSelect,
}: {
  holdings: readonly Holding[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <Card className="min-w-0 overflow-x-auto px-4 pt-4 pb-2">
      <div className="min-w-[530px]">
        <div
          className={cn(COLUMNS, 'rounded-sm bg-bg-soft py-2.5 text-caption-medium text-ink-600')}
          aria-hidden
        >
          <span>{tr('الأصل')}</span>
          <span>{tr('الكمية')}</span>
          <span>{tr('متوسط الشراء')}</span>
          <span>{tr('السعر الحالي')}</span>
          <span className="text-end">{tr('القيمة')}</span>
          <span className="text-end">{tr('الربح')}</span>
        </div>
        <ul>
          {holdings.map((holding) => (
            <Row
              key={holding.id}
              holding={holding}
              selected={holding.id === selectedId}
              onSelect={() => {
                onSelect(holding.id);
              }}
            />
          ))}
        </ul>
      </div>
    </Card>
  );
}
