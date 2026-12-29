import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import { ACCOUNT_GROUP_LABEL, currencyLabel } from '@/features/finance/labels';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { ACCOUNT_NOUN, countNoun } from '@/lib/plural';

type Summary = { total: number; currency: string; changeThisPeriod: number } & {
  byKind: { kind: Account['kind']; total: number }[];
  otherCurrencies: { currency: string; total: number }[];
};

const SHADES = ['bg-white', 'bg-white/60', 'bg-white/35', 'bg-white/25', 'bg-white/15'];
const KIND_ORDER: Account['kind'][] = ['BANK', 'WALLET', 'CASH', 'SAVINGS', 'CREDIT_CARD'];

function shares(byKind: Summary['byKind']) {
  const positive = KIND_ORDER.flatMap((kind) =>
    byKind.filter((entry) => entry.kind === kind && entry.total > 0),
  );
  const total = positive.reduce((sum, entry) => sum + entry.total, 0);
  return positive.map((entry, index) => ({
    ...entry,
    percent: (entry.total / total) * 100,
    shade: SHADES[index] ?? 'bg-white/15',
  }));
}

export function AccountsHero({
  summary,
  count,
  onAdd,
}: {
  summary: Summary;
  count: number;
  onAdd: () => void;
}) {
  const { t: tr, currency } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  const kinds = shares(summary.byKind);
  return (
    <section aria-label={tr('كل فلوسك')} className="rounded-lg bg-ink-900 p-5 text-white lg:p-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 flex-col gap-1 max-lg:w-full">
          <p className="text-body-strong text-white/85">
            <span>{tr('إجمالي الفلوس اللي معاك')}</span>
          </p>
          <p className="tabular flex items-baseline gap-2.5 font-bold">
            <span dir="ltr" className="text-display">
              {balance(summary.total)}
            </span>
            <span className="text-h2 text-white/85">
              {summary.currency === 'EGP' ? currency('EGP') : currencyLabel(summary.currency)}
            </span>
          </p>
          {summary.otherCurrencies.map((entry) => (
            <p key={entry.currency} className="tabular text-body-strong">
              {balance(entry.total)}{' '}
              {entry.currency === 'EGP' ? currency('EGP') : currencyLabel(entry.currency)}
            </p>
          ))}
        </div>
        <span className="flex h-7 items-center rounded-pill bg-white/20 px-3 text-caption-medium lg:hidden">
          {countNoun(count, ACCOUNT_NOUN)}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Change value={summary.changeThisPeriod} />
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-brand-500 px-4 text-body-strong text-white"
          >
            <Plus className="size-5" />
            {tr('ضيف حساب')}
          </button>
        </div>
      </div>
      {kinds.length > 0 && !hidden && <Split kinds={kinds} />}
    </section>
  );
}

function Change({ value }: { value: number }) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  if (hidden) return null;
  const Icon = value < 0 ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className="flex h-7 items-center gap-1 rounded-pill bg-white/20 px-2.5 text-caption-medium max-lg:me-auto lg:mb-1 lg:self-end">
      <Icon className="size-3.5" aria-hidden />
      <span>{balance(value, true)}</span>
      {tr('الشهر ده')}
    </span>
  );
}

/** How the positive balances divide between banks, wallets and cash. */
function Split({ kinds }: { kinds: ReturnType<typeof shares> }) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  return (
    <div className="mt-3 flex flex-col gap-4 max-lg:hidden">
      <div className="flex h-3 gap-1" aria-hidden>
        {kinds.map((entry) => (
          <span
            key={entry.kind}
            className={cn('rounded-pill', entry.shade)}
            style={{ width: `${entry.percent}%` }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-1">
        {kinds.map((entry) => (
          <li key={entry.kind} className="flex items-center gap-2 text-caption-medium">
            <span className={cn('size-2.5 rounded-full', entry.shade)} aria-hidden />
            <span>
              {entry.kind === 'WALLET' ? tr('محافظ') : tr(ACCOUNT_GROUP_LABEL[entry.kind])}
            </span>
            <span>
              {formatCount(Math.round(entry.percent))}% · {balance(entry.total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
