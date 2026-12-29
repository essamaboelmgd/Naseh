import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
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
import type { Holding } from '@/lib/api/client';
import { formatAmount, formatBp, formatUnitPrice } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

function caption(holding: Holding, locale: 'ar' | 'en') {
  if (holding.kind === 'CERTIFICATE') {
    const monthly = holding.certificate?.monthlyIncome;
    return [
      holdingSubtitle(holding, locale),
      monthly
        ? say(`عائد ${formatAmount(monthly)} شهرياً`, `${formatAmount(monthly)} monthly income`)
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (holding.kind === 'STOCK') {
    return [
      quantityLabel(holding, locale),
      holding.averageCost === null
        ? null
        : say(
            `متوسط ${formatUnitPrice(holding.averageCost)}`,
            `Average ${formatUnitPrice(holding.averageCost)}`,
          ),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return holding.kind === 'CRYPTO'
    ? quantityLabel(holding, locale)
    : holdingSubtitle(holding, locale);
}

function PhoneRow({ holding }: { holding: Holding }) {
  const { t: tr, locale } = useTranslation();
  const Icon = KIND_ICON[holding.kind];
  const rate = holding.certificate?.annualRateBp;
  return (
    <li>
      <Link to={`/holdings/${holding.id}`} className="flex items-center gap-3 py-3.5">
        <AssetTile icon={Icon} tone={KIND_TONE[holding.kind]} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body-strong">{holdingTitle(holding)}</span>
          <span className="truncate text-caption text-ink-600">{caption(holding, locale)}</span>
        </span>
        <span className="flex flex-col items-start gap-1">
          <span className="tabular text-body-strong whitespace-nowrap">
            {formatAmount(holding.value)}
          </span>
          {holding.kind === 'CERTIFICATE' && rate ? (
            <Badge tone="brand">
              <span dir="ltr">+ {formatBp(rate)}</span>
              {tr('سنوي')}
            </Badge>
          ) : (
            <ChangeBadge bp={holding.profitBp} icon />
          )}
        </span>
      </Link>
    </li>
  );
}

/** A group of rows under a heading, the way the phone frame lists stocks and then certificates and crypto. */
export function PhoneGroup({ title, holdings }: { title?: string; holdings: readonly Holding[] }) {
  if (holdings.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      {title && <h2 className="text-h2">{title}</h2>}
      <Card className="px-4">
        <ul className="divide-y divide-line-default">
          {holdings.map((holding) => (
            <PhoneRow key={holding.id} holding={holding} />
          ))}
        </ul>
      </Card>
    </section>
  );
}
