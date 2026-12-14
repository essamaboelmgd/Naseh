import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { currencyLabel, formatSigned } from './labels';

const SIZES = {
  xl: { number: 'text-number-xl', currency: 'text-h3' },
  l: { number: 'text-number-l', currency: 'text-caption-medium' },
  m: { number: 'text-number-m', currency: 'text-micro' },
  s: { number: 'text-body-strong', currency: 'text-micro' },
};

interface MoneyProps {
  value: number;
  currency?: string;
  size?: keyof typeof SIZES;
  signed?: boolean;
  className?: string;
}

/** A number with its currency set smaller beside it, the way the designs show money. */
export function Money({
  value,
  currency = 'EGP',
  size = 's',
  signed = false,
  className,
}: MoneyProps) {
  const tone = signed ? (value > 0 ? 'text-brand-600' : value < 0 ? 'text-ink-900' : '') : '';
  return (
    <span className={cn('inline-flex items-baseline gap-1 tabular', tone, className)}>
      <span dir="ltr" className={SIZES[size].number}>
        {signed ? formatSigned(value) : formatAmount(value)}
      </span>
      <span className={cn(SIZES[size].currency, 'opacity-70')}>{currencyLabel(currency)}</span>
    </span>
  );
}
