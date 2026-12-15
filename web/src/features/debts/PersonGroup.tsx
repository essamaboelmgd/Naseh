import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { Debt } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { DIRECTION_TONE, DIRECTION_LABEL, type PersonDebtGroup } from './debt-labels';
import { DebtRow } from './DebtRow';

interface PersonGroupProps {
  group: PersonDebtGroup;
  open: boolean;
  onToggleOpen: () => void;
  selecting: boolean;
  selected: ReadonlySet<string>;
  onToggleDebt: (debt: Debt) => void;
}

export function PersonGroup({
  group,
  open,
  onToggleOpen,
  selecting,
  selected,
  onToggleDebt,
}: PersonGroupProps) {
  const panelId = `group-${group.person.id}`;
  return (
    <Card className="overflow-hidden" data-testid="person-group">
      <div className="flex items-center gap-3 px-4 py-4">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-body-strong text-brand-600"
        >
          {group.person.name.trim().charAt(0)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <Link
            to={`/people/${group.person.id}`}
            className="truncate text-body-strong hover:underline"
          >
            {group.person.name}
          </Link>
          <span className="text-caption text-ink-600">{formatCount(group.debts.length)} دين</span>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          {group.totals.map((total) => {
            const direction = total.net < 0 ? 'BORROWED' : 'LENT';
            return (
              <span key={total.currency} className="flex items-baseline gap-2">
                <span className={cn('text-micro', DIRECTION_TONE[direction])}>
                  {total.net === 0 ? 'متساوي' : DIRECTION_LABEL[direction]}
                </span>
                <Money value={Math.abs(total.net)} currency={total.currency} />
              </span>
            );
          })}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${open ? 'اقفل' : 'افتح'} ديون ${group.person.name}`}
          onClick={onToggleOpen}
          className="grid size-9 shrink-0 place-items-center rounded-full text-ink-600 hover:bg-bg-soft"
        >
          <ChevronDown className={cn('size-5 transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open && (
        <ul id={panelId} className="divide-y divide-line-default border-t border-line-default">
          {group.debts.map((debt) => (
            <DebtRow
              key={debt.id}
              debt={debt}
              selecting={selecting}
              selected={selected.has(debt.id)}
              onToggle={onToggleDebt}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
