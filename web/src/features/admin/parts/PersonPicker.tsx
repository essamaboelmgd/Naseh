import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { getAdminUsers, messageFor, unwrap } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface ChargePerson {
  id: string;
  label: string;
}

const MIN_SEARCH = 2;

export function PersonPicker({
  person,
  onPick,
}: {
  person: ChargePerson | null;
  onPick: (person: ChargePerson | null) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const term = search.trim();
  const users = useQuery({
    queryKey: ['admin', 'person-search', term],
    queryFn: () => unwrap(getAdminUsers({ query: { search: term, pageSize: 8 } })),
    enabled: term.length >= MIN_SEARCH && !person,
  });
  if (person)
    return (
      <div className="flex items-center justify-between gap-3 rounded-field bg-bg-soft px-4 py-3">
        <p className="text-body-strong">{person.label}</p>
        <Button variant="ghost" onClick={() => onPick(null)}>
          {t('غيّر الشخص')}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <Input
        label={t('دوّر بالاسم أو الموبايل أو الإيميل')}
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ErrorNote message={users.error ? messageFor(users.error) : null} />
      {users.data?.items.length === 0 && (
        <p role="status" className="text-caption text-ink-600">
          {t('مفيش حد بالبيانات دي.')}
        </p>
      )}
      {!!users.data?.items.length && (
        <ul className="divide-y divide-line-default rounded-field border border-line-default">
          {users.data.items.map((user) => {
            const contact = user.phone ?? user.email ?? '';
            return (
              <li key={user.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-start hover:bg-bg-soft"
                  onClick={() => onPick({ id: user.id, label: user.name ?? contact })}
                >
                  <span className="text-body-strong">{user.name ?? t('بدون اسم')}</span>
                  <bdi dir="ltr" className="text-caption text-ink-600">
                    {contact}
                  </bdi>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
