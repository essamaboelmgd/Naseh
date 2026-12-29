import {
  Bitcoin,
  Coins,
  Gem,
  HandCoins,
  House,
  Landmark,
  Layers,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { Holding, NetWorthAllocation } from '@/lib/api/client';
import { formatQuantity } from '@/lib/format';
import { CERTIFICATE_NOUN, GRAM_NOUN, POUND_GOLD_NOUN, SHARE_NOUN, countNoun } from '@/lib/plural';
import type { Tone } from '@/features/finance/tones';
import type { Locale } from '@/lib/i18n/translations';
import { translate } from '@/lib/i18n/translations';
import { localizedDates } from '@/lib/i18n/dates';
import { say } from '@/lib/i18n/ui-text';

export type HoldingKind = Holding['kind'];
export type AssetClass = NetWorthAllocation['class'];

export const KIND_LABEL: Record<HoldingKind, string> = {
  GOLD: 'دهب',
  STOCK: 'سهم',
  CRYPTO: 'عملة رقمية',
  CERTIFICATE: 'شهادة',
  FUND: 'صندوق استثمار',
  YIELD_PRODUCT: 'منتج عائد',
  REAL_ESTATE: 'عقار',
  OTHER: 'أصل تاني',
};

export const KIND_ICON: Record<HoldingKind, LucideIcon> = {
  GOLD: Coins,
  STOCK: TrendingUp,
  CRYPTO: Bitcoin,
  CERTIFICATE: ShieldCheck,
  FUND: Layers,
  YIELD_PRODUCT: Landmark,
  REAL_ESTATE: House,
  OTHER: Gem,
};

export const KIND_TONE: Record<HoldingKind, Tone> = {
  GOLD: 'amber',
  STOCK: 'violet',
  CRYPTO: 'amber',
  CERTIFICATE: 'green',
  FUND: 'violet',
  YIELD_PRODUCT: 'green',
  REAL_ESTATE: 'teal',
  OTHER: 'gray',
};

export const CLASS_LABEL: Record<AssetClass, string> = {
  GOLD: 'دهب',
  CASH_BANK: 'بنوك ومحافظ',
  CERTIFICATE: 'شهادات',
  FUND: 'صناديق استثمار',
  STOCK: 'أسهم البورصة',
  CRYPTO: 'كريبتو',
  REAL_ESTATE: 'عقارات',
  OTHER: 'أصول تانية',
  RECEIVABLE: 'فلوس ليك عند ناس',
};

export const CLASS_ICON: Record<AssetClass, LucideIcon> = {
  GOLD: Coins,
  CASH_BANK: Landmark,
  CERTIFICATE: ShieldCheck,
  FUND: Layers,
  STOCK: TrendingUp,
  CRYPTO: Bitcoin,
  REAL_ESTATE: House,
  OTHER: Gem,
  RECEIVABLE: HandCoins,
};

export const CLASS_TONE: Record<AssetClass, Tone> = {
  GOLD: 'amber',
  CASH_BANK: 'blue',
  CERTIFICATE: 'green',
  FUND: 'violet',
  STOCK: 'violet',
  CRYPTO: 'amber',
  REAL_ESTATE: 'teal',
  OTHER: 'gray',
  RECEIVABLE: 'orange',
};

/** "40 سهم", "42 جرام", "0.0042 BTC". */
export function quantityLabel(
  holding: Pick<Holding, 'kind' | 'quantity' | 'goldForm' | 'symbol'>,
  locale: Locale = 'ar',
) {
  if (holding.quantity === null) return '';
  const whole = /^\d+(\.0+)?$/.test(holding.quantity);
  const count = Number(holding.quantity);
  const text = formatQuantity(holding.quantity);
  if (holding.kind === 'CRYPTO') return `${text} ${holding.symbol ?? ''}`.trim();
  if (locale === 'en' && holding.kind === 'STOCK')
    return `${text} ${count === 1 ? 'share' : 'shares'}`;
  if (locale === 'en' && holding.kind === 'GOLD')
    return `${text} ${holding.goldForm === 'POUND' ? (count === 1 ? 'gold pound' : 'gold pounds') : count === 1 ? 'gram' : 'grams'}`;
  if (holding.kind === 'STOCK')
    return whole ? countNoun(count, SHARE_NOUN) : say(`${text} سهم`, `${text} shares`);
  if (holding.kind === 'GOLD') {
    const forms = holding.goldForm === 'POUND' ? POUND_GOLD_NOUN : GRAM_NOUN;
    return whole ? countNoun(count, forms) : `${text} ${forms.many()}`;
  }
  return text;
}

export const certificateCount = (count: number) => countNoun(count, CERTIFICATE_NOUN);

/** The line under a holding's name: symbol and market, karat, or the certificate's maturity. */
export function holdingSubtitle(holding: Holding, locale: Locale = 'ar') {
  if (holding.kind === 'GOLD') {
    return holding.goldForm === 'POUND'
      ? translate(locale, 'جنيه دهب')
      : `${translate(locale, 'عيار')} ${holding.karat ?? ''}`;
  }
  if (holding.kind === 'STOCK')
    return `${holding.symbol ?? ''} · ${say('البورصة المصرية', 'Egyptian Exchange')}`;
  if (holding.kind === 'CRYPTO') return holding.symbol ?? '';
  if (holding.kind === 'CERTIFICATE' && holding.certificate) {
    return `${translate(locale, 'تستحق')} ${localizedDates(locale).monthYear(holding.certificate.endDate)}`;
  }
  return translate(locale, KIND_LABEL[holding.kind]);
}

export const holdingTitle = (holding: Holding, locale: Locale = 'ar') =>
  holding.name ?? holding.symbol ?? translate(locale, KIND_LABEL[holding.kind]);
