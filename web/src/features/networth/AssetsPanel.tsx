import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { AssetTile } from '@/features/holdings/AssetTile';
import { ChangeBadge } from '@/features/holdings/ChangeBadge';
import { CLASS_ICON, CLASS_TONE } from '@/features/holdings/holding-labels';
import { Money } from '@/features/finance/Money';
import type { AssetRow } from './asset-rows';

export function RowBadge({ badge }: { badge: AssetRow['badge'] }) {
  if (!badge) return null;
  return badge.kind === 'change' ? (
    <ChangeBadge bp={badge.bp} />
  ) : (
    <Badge tone="brand">{badge.label}</Badge>
  );
}

/** "أصولك": one row per kind of asset, each opening its own screen. */
export function AssetsPanel({ rows }: { rows: readonly AssetRow[] }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col px-5 py-2">
      <div className="flex items-center justify-between gap-3 py-3">
        <h2 className="text-h3">{tr('أصولك')}</h2>
        <Link to="/investments" className="text-caption-medium text-brand-600 hover:underline">
          {tr('تعديل')}
        </Link>
      </div>
      {rows.length === 0 && (
        <p className="py-8 text-center text-caption text-ink-600">{tr('لسه مفيش أصول.')}</p>
      )}
      {rows.map((row) => (
        <Link
          key={row.assetClass}
          to={row.href}
          className="flex items-center gap-3 py-3 hover:opacity-80"
        >
          <AssetTile icon={CLASS_ICON[row.assetClass]} tone={CLASS_TONE[row.assetClass]} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-strong">{row.title}</span>
            <span className="truncate text-caption text-ink-600">{row.subtitle}</span>
          </span>
          <span className="flex flex-col items-start gap-1">
            <Money value={row.total} size="s" privateBalance />
            <RowBadge badge={row.badge} />
          </span>
        </Link>
      ))}
    </Card>
  );
}
