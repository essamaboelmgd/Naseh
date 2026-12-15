import type { Debt, Person } from '@/lib/api/client';
import { formatAmount, formatCount, formatRelativeDay } from '@/lib/format';

export type PeopleFilter = 'ALL' | 'LENT' | 'BORROWED' | 'SETTLED';

export const FILTERS: { value: PeopleFilter; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'LENT', label: 'ليك' },
  { value: 'BORROWED', label: 'عليك' },
  { value: 'SETTLED', label: 'خلصانين' },
];

export function matchesFilter(person: Person, filter: PeopleFilter) {
  const { net } = person.balance;
  if (filter === 'LENT') return net > 0;
  if (filter === 'BORROWED') return net < 0;
  if (filter === 'SETTLED') return net === 0 && person.debtCount > 0;
  return true;
}

/** People with something open first, the most recently active at the top. */
export function sortPeople(people: readonly Person[], latest: ReadonlyMap<string, Debt>) {
  const settled = (person: Person) => (person.balance.net === 0 ? 1 : 0);
  const touched = (person: Person) => latest.get(person.id)?.occurredAt ?? '';
  return [...people].sort(
    (a, b) => settled(a) - settled(b) || touched(b).localeCompare(touched(a)),
  );
}

/** "+ 2,500 ج.م", "− 1,200 ج.م" or "0 ج.م", the way the design writes a balance. */
export function signedBalance(net: number) {
  if (net === 0) return '0 ج.م';
  return `${net > 0 ? '+' : '−'} ${formatAmount(Math.abs(net))} ج.م`;
}

/** The debt that moved most recently for each person. */
export function latestDebtByPerson(debts: readonly Debt[]) {
  const latest = new Map<string, Debt>();
  for (const debt of debts) {
    const known = latest.get(debt.person.id);
    if (!known || debt.occurredAt > known.occurredAt) latest.set(debt.person.id, debt);
  }
  return latest;
}

export function lastMovement(person: Person, latest: Debt | undefined) {
  if (person.debtCount === 0 || !latest) return 'مفيش ديون';
  if (person.balance.net === 0) return 'خلصانين ✓';
  return `${latest.title} · ${formatRelativeDay(latest.occurredAt)}`;
}

/** «عند 2» for the people who owe the user. */
export const owedByLabel = (count: number) => `عند ${formatCount(count)}`;

/** «لشخص واحد», «لشخصين», «لـ 5 أشخاص». */
export function owedToLabel(count: number) {
  if (count === 0) return 'مفيش حد';
  if (count === 1) return 'لشخص واحد';
  if (count === 2) return 'لشخصين';
  return `لـ ${formatCount(count)} ${count <= 10 ? 'أشخاص' : 'شخص'}`;
}
