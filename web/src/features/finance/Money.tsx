import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { formatSigned } from './labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useBalancesHidden } from '@/features/settings/preferences';

const SIZES = {
  xl: { number: 'text-number-xl', currency: 'text-h2 text-ink-600' },
  l: { number: 'text-number-l tracking-[-0.01em]', currency: 'text-caption-medium text-ink-600' },
  m: { number: 'text-number-m', currency: 'text-caption-medium text-ink-600' },
  s: { number: 'text-body-strong', currency: 'text-body-strong' },
};

interface MoneyProps {
  value: number;
  currency?: string;
  size?: keyof typeof SIZES;
  signed?: boolean;
  /** Reads as one Arabic sentence, sign first from the right, as the transaction lists write it. */
  inline?: boolean;
  className?: string;
  privateBalance?: boolean;
}

/** A number with its currency beside it, the way the designs show money. */
export function Money({
  value,
  currency = 'EGP',
  size = 's',
  signed = false,
  inline = false,
  className,
  privateBalance = false,
}: MoneyProps) {
  const hidden = useBalancesHidden();
  const { currency: currencyName } = useTranslation();
  const tone = !signed ? '' : value > 0 ? 'text-brand-600' : value < 0 ? 'text-danger-600' : '';
  return (
    <span
      dir={inline ? 'ltr' : undefined}
      className={cn('tabular inline-flex items-baseline gap-1 whitespace-nowrap', tone, className)}
    >
      <span dir="ltr" className={SIZES[size].number}>
        {privateBalance && hidden ? '••••' : signed ? formatSigned(value) : formatAmount(value)}
      </span>
      <span className={SIZES[size].currency}>{currencyName(currency)}</span>
    </span>
  );
}
