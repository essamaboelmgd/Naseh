import type { Debt, Person } from '@/lib/api/client';
import { formatAmount, formatCount, formatRelativeDay } from '@/lib/format';
import { localizedDates } from '@/lib/i18n/dates';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';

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
export function signedBalance(net: number, locale: Locale = 'ar') {
  const currency = locale === 'en' ? 'EGP' : 'ج.م';
  if (net === 0) return `0 ${currency}`;
  return `${net > 0 ? '+' : '−'} ${formatAmount(Math.abs(net))} ${currency}`;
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

export function lastMovement(person: Person, latest: Debt | undefined, locale: Locale = 'ar') {
  if (person.debtCount === 0 || !latest)
    return locale === 'en' ? 'No debts' : say('مفيش ديون', 'No debts');
  if (person.balance.net === 0)
    return locale === 'en' ? 'Settled ✓' : say('خلصانين ✓', 'Settled ✓');
  return `${latest.title} · ${locale === 'en' ? localizedDates(locale).relativeDay(latest.occurredAt) : formatRelativeDay(latest.occurredAt)}`;
}

/** «عند 2» for the people who owe the user. */
export const owedByLabel = (count: number, locale: Locale = 'ar') =>
  locale === 'en'
    ? `Owed by ${formatCount(count)}`
    : say(`عند ${formatCount(count)}`, `Owed by ${formatCount(count)}`);

/** «لشخص واحد», «لشخصين», «لـ 5 أشخاص». */
export function owedToLabel(count: number, locale: Locale = 'ar') {
  if (locale === 'en')
    return count === 0
      ? 'Nobody'
      : `Owed to ${formatCount(count)} ${count === 1 ? 'person' : 'people'}`;
  if (count === 0) return say('مفيش حد', 'Nobody');
  if (count === 1) return say('لشخص واحد', 'Owed to 1 person');
  if (count === 2) return say('لشخصين', 'Owed to 2 people');
  return say(
    `لـ ${formatCount(count)} ${count <= 10 ? 'أشخاص' : 'شخص'}`,
    `Owed to ${formatCount(count)} people`,
  );
}
