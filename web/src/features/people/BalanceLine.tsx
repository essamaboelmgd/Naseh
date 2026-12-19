import { useTranslation } from '@/lib/i18n/useTranslation';
import { Money } from '@/features/finance/Money';
import { DIRECTION_LABEL, DIRECTION_TONE } from '@/features/debts/debt-labels';
import type { DebtBalance } from '@/lib/api/client';
import { cn } from '@/lib/cn';

type Line = Pick<DebtBalance, 'net' | 'currency'>;

/** «ليك 500» or «عليك 300», one line per currency. */
export function BalanceLine({ net, currency }: Line) {
  const { t: tr } = useTranslation();
  if (net === 0) return <span className="text-caption text-ink-600">{tr('متساوي')}</span>;
  const direction = net > 0 ? 'LENT' : 'BORROWED';
  return (
    <span className="flex items-baseline gap-2">
      <span className={cn('text-micro', DIRECTION_TONE[direction])}>
        {tr(DIRECTION_LABEL[direction])}
      </span>
      <Money value={Math.abs(net)} currency={currency} />
    </span>
  );
}

export function BalanceLines({ balance }: { balance: DebtBalance }) {
  const lines = [balance, ...balance.otherCurrencies].filter(
    (line, index) => index === 0 || line.net !== 0,
  );
  return (
    <div className="flex flex-col items-end gap-0.5">
      {lines.map((line) => (
        <BalanceLine key={line.currency} net={line.net} currency={line.currency} />
      ))}
    </div>
  );
}
