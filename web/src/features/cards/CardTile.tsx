import { CreditCard } from 'lucide-react';
import { Money } from '@/features/finance/Money';
import type { Account, CardSummary } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalancesHidden } from '@/features/settings/preferences';
import { useTranslation } from '@/lib/i18n/useTranslation';

const SURFACES = ['bg-ink-900 text-white', 'bg-brand-500 text-white'] as const;

/** One credit card of the design: name, number, what is used against the limit. */
export function CardTile({
  account,
  summary,
  slot,
  selected,
  onSelect,
}: {
  account: Account;
  summary: CardSummary | undefined;
  slot: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const hidden = useBalancesHidden();
  const { t: tr } = useTranslation();
  const used = summary?.owed ?? 0;
  const limit = summary?.creditLimit ?? account.creditLimit;
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'flex w-[85%] shrink-0 snap-center flex-col gap-4 lg:w-full rounded-md p-[22px] text-start transition-shadow',
        SURFACES[slot % SURFACES.length],
        selected ? 'ring-2 ring-ink-900 ring-offset-2 ring-offset-bg-page' : 'opacity-95',
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="text-body-strong">{account.name}</span>
        <CreditCard className="size-5" aria-hidden />
      </span>
      <span dir="ltr" className="tabular text-start text-h2 tracking-wider">
        {`•••• •••• •••• ${account.last4 ?? '••••'}`}
      </span>
      <span className="flex items-end justify-between gap-3 text-caption">
        <span className="flex flex-col gap-0.5">
          <span className="opacity-80">{tr('المبلغ المستخدم')}</span>
          <Money value={used} currency={account.currency} size="s" privateBalance />
        </span>
        {limit !== null && (
          <span className="flex flex-col items-end gap-0.5">
            <span className="opacity-80">{tr('من حد')}</span>
            <Money value={limit} currency={account.currency} size="s" privateBalance />
          </span>
        )}
      </span>
      {limit !== null && !hidden && (
        <span className="h-1.5 overflow-hidden rounded-pill bg-white/25">
          <span
            className={cn(
              'block h-full rounded-pill',
              slot % 2 === 0 ? 'bg-brand-400' : 'bg-white',
            )}
            style={{ width: `${String(Math.max(2, percent))}%` }}
          />
        </span>
      )}
    </button>
  );
}
