import { say } from '@/lib/i18n/ui-text';

interface AccountRef {
  id: string;
  name: string;
}

/** Choices for a money entry; the archived account it was recorded on stays among them. */
export function withRecordedAccount(active: AccountRef[], recorded?: AccountRef | null) {
  const options = active.map(({ id, name }) => ({ value: id, label: name }));
  if (!recorded || active.some(({ id }) => id === recorded.id)) return options;
  const label = say(`${recorded.name} (مؤرشف)`, `${recorded.name} (archived)`);
  return [{ value: recorded.id, label }, ...options];
}
