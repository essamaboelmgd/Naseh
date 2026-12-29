import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Debt, DebtSummary, Person } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { avatarSlots } from './avatar-slots';
import { PersonAvatar } from './PersonAvatar';
import {
  lastMovement,
  latestDebtByPerson,
  owedByLabel,
  owedToLabel,
  signedBalance,
} from './people-summary';

/** The two totals above the list: what people owe the user and what the user owes. */
export function DebtTotals({
  summary,
  people,
}: {
  summary: DebtSummary;
  people: readonly Person[];
}) {
  const { t: tr, locale } = useTranslation();
  const owing = people.filter((person) => person.balance.lent > 0).length;
  const owed = people.filter((person) => person.balance.borrowed > 0).length;
  return (
    <div className="grid grid-cols-2 gap-3">
      <StatPanel label={tr('ليك عند الناس')} note={owedByLabel(owing, locale)}>
        <Money
          value={summary.lent}
          currency={summary.currency}
          size="l"
          className="gap-1.5 text-brand-600"
        />
      </StatPanel>
      <StatPanel label={tr('عليك')} note={owedToLabel(owed, locale)}>
        <Money
          value={summary.borrowed}
          currency={summary.currency}
          size="l"
          className="gap-1.5 text-danger-600"
        />
      </StatPanel>
    </div>
  );
}

function PersonRowBody({
  person,
  slot,
  latest,
}: {
  person: Person;
  slot: number;
  latest: Debt | undefined;
}) {
  const { locale } = useTranslation();
  const { net } = person.balance;
  return (
    <>
      <PersonAvatar person={person} slot={slot} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-strong">{person.name}</span>
        <span className="truncate text-caption text-ink-600">
          {lastMovement(person, latest, locale)}
        </span>
      </span>
      <span
        className={cn(
          'tabular text-body-strong whitespace-nowrap',
          net > 0 ? 'text-brand-600' : net < 0 ? 'text-danger-600' : 'text-ink-600',
        )}
      >
        {signedBalance(net, locale)}
      </span>
    </>
  );
}

/** The people, each with how things stand; picking one opens their account beside the list. */
export function PeopleList({
  people,
  debts,
  selectedId,
  onSelect,
}: {
  people: readonly Person[];
  debts: readonly Debt[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const latest = latestDebtByPerson(debts);
  const slots = avatarSlots(people);
  return (
    <Card className="px-2 py-1.5">
      <ul className="flex flex-col">
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              aria-pressed={person.id === selectedId}
              onClick={() => {
                onSelect(person.id);
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-[14px] p-3 text-start transition-colors',
                person.id === selectedId ? 'bg-brand-50' : 'hover:bg-bg-soft',
              )}
            >
              <PersonRowBody
                person={person}
                slot={slots.get(person.id) ?? 0}
                latest={latest.get(person.id)}
              />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const DIRECTION_NOTE = (net: number) => (net > 0 ? 'ليك' : net < 0 ? 'عليك' : 'خلصان');

/** The phone list: a person opens their own page, the balance reads as an amount over its side. */
export function PeopleLinks({
  people,
  debts,
}: {
  people: readonly Person[];
  debts: readonly Debt[];
}) {
  const { t: tr, locale } = useTranslation();
  const latest = latestDebtByPerson(debts);
  const slots = avatarSlots(people);
  return (
    <Card className="p-4">
      <ul className="flex flex-col gap-4">
        {people.map((person) => {
          const { net } = person.balance;
          const movement = lastMovement(person, latest.get(person.id), locale);
          return (
            <li key={person.id}>
              <Link to={`/people/${person.id}`} className="flex items-center gap-3">
                <PersonAvatar person={person} slot={slots.get(person.id) ?? 0} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-strong">{person.name}</span>
                  <span className="truncate text-caption text-ink-600">
                    {net === 0 ? movement : `${tr('آخر حركة:')} ${movement}`}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <Money
                    value={Math.abs(net)}
                    currency={person.balance.currency}
                    className={cn(
                      net > 0 ? 'text-brand-600' : net < 0 ? 'text-danger-600' : 'text-ink-600',
                    )}
                  />
                  <span className="text-micro text-ink-600">{tr(DIRECTION_NOTE(net))}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
