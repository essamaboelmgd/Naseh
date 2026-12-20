import type { GoldOverview, Holding, HoldingList, NetWorth } from '@/lib/api/client';
import {
  CLASS_LABEL,
  holdingTitle,
  quantityLabel,
  type AssetClass,
} from '@/features/holdings/holding-labels';
import { formatAmount, formatMonthYear, formatQuantity } from '@/lib/format';
import { ACCOUNT_NOUN, ASSET_NOUN, CERTIFICATE_NOUN, DEBT_NOUN, countNoun } from '@/lib/plural';

export type RowBadge = { kind: 'change'; bp: number } | { kind: 'text'; label: string } | null;

export interface AssetRow {
  assetClass: AssetClass;
  title: string;
  subtitle: string;
  total: number;
  shareBp: number;
  badge: RowBadge;
  href: string;
}

const HREF: Record<AssetClass, string> = {
  GOLD: '/gold',
  CASH_BANK: '/accounts',
  CERTIFICATE: '/investments?tab=certificates',
  FUND: '/investments?tab=other',
  STOCK: '/investments?tab=stocks',
  CRYPTO: '/investments?tab=crypto',
  REAL_ESTATE: '/investments?tab=other',
  OTHER: '/investments?tab=other',
  RECEIVABLE: '/debts',
};

const MAX_NAMES = 3;

const names = (holdings: readonly Holding[]) =>
  holdings.slice(0, MAX_NAMES).map(holdingTitle).join(' · ');

const dayChange = (holdings: readonly Holding[]): RowBadge => {
  const [only] = holdings;
  return holdings.length === 1 && only?.dayChangeBp != null
    ? { kind: 'change', bp: only.dayChangeBp }
    : null;
};

function goldRow(
  grams: string,
  gold: GoldOverview | undefined,
): Pick<AssetRow, 'title' | 'subtitle' | 'badge'> {
  const held = (gold?.karats ?? []).filter((karat) => Number(karat.grams) > 0);
  const [only] = held;
  const subtitle =
    held.length === 1 && only?.pricePerGram != null
      ? `عيار ${only.karat} · ${formatAmount(only.pricePerGram)} للجرام`
      : held.length > 1
        ? `عيارات ${held.map((karat) => karat.karat).join(' و')}`
        : 'جنيهات دهب';
  const week = gold?.weekChangeBp;
  return {
    title: `دهب · ${formatQuantity(grams)} جرام`,
    subtitle,
    badge: week == null ? null : { kind: 'change', bp: week },
  };
}

function certificateRow(
  count: number,
  holdings: readonly Holding[],
  summary: HoldingList['summary'] | undefined,
): Pick<AssetRow, 'title' | 'subtitle' | 'badge'> {
  const [only] = holdings;
  const terms = only?.certificate;
  const monthly = summary?.monthlyFixedIncome ?? 0;
  const income = monthly > 0 ? ` · ${formatAmount(monthly)} شهرياً` : '';
  if (holdings.length === 1 && only && terms) {
    return {
      title: holdingTitle(only),
      subtitle: `تستحق ${formatMonthYear(terms.endDate)}${income}`,
      badge: { kind: 'text', label: 'عائد ثابت' },
    };
  }
  return {
    title: CLASS_LABEL.CERTIFICATE,
    subtitle: `${countNoun(count, CERTIFICATE_NOUN)}${income}`,
    badge: { kind: 'text', label: 'عائد ثابت' },
  };
}

function marketRow(assetClass: 'STOCK' | 'CRYPTO', holdings: readonly Holding[]) {
  const [only] = holdings;
  if (assetClass === 'CRYPTO' && holdings.length === 1 && only) {
    return { title: holdingTitle(only), subtitle: quantityLabel(only), badge: dayChange(holdings) };
  }
  return { title: CLASS_LABEL[assetClass], subtitle: names(holdings), badge: dayChange(holdings) };
}

/** One row per asset class of the net worth, worded from the holdings and the gold screen. */
export function buildAssetRows(
  allocation: NetWorth['allocation'],
  holdings: HoldingList | undefined,
  gold: GoldOverview | undefined,
): AssetRow[] {
  return allocation.map((item) => {
    const own = (holdings?.holdings ?? []).filter((holding) => holding.kind === item.class);
    const text = (() => {
      switch (item.class) {
        case 'GOLD':
          return goldRow(item.grams ?? '0', gold);
        case 'CERTIFICATE':
          return certificateRow(item.count, own, holdings?.summary);
        case 'STOCK':
        case 'CRYPTO':
          return marketRow(item.class, own);
        case 'CASH_BANK':
          return {
            title: CLASS_LABEL.CASH_BANK,
            subtitle: countNoun(item.count, ACCOUNT_NOUN),
            badge: null,
          };
        case 'RECEIVABLE':
          return {
            title: CLASS_LABEL.RECEIVABLE,
            subtitle: countNoun(item.count, DEBT_NOUN),
            badge: null,
          };
        default:
          return {
            title: CLASS_LABEL[item.class],
            subtitle: countNoun(item.count, ASSET_NOUN),
            badge: null,
          };
      }
    })();
    return {
      assetClass: item.class,
      total: item.total,
      shareBp: item.shareBp,
      href: HREF[item.class],
      ...text,
    };
  });
}
