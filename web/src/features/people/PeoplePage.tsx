import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { SearchField } from '@/components/ui/SearchField';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { usePeople } from '@/features/debts/hooks';
import { useDebounced } from '@/hooks/useDebounced';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { BalanceLines } from './BalanceLine';
import { PersonDialog } from './PersonDialog';

export function PeoplePage() {
  const { t: tr } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const q = useDebounced(search.trim());
  const people = usePeople(q);
  const list = people.data?.people ?? [];

  const addButton = (
    <Button
      icon={<Plus className="size-5" />}
      onClick={() => {
        setAdding(true);
      }}
    >
      {tr('شخص جديد')}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={tr('الناس')}
        description={tr('اللي بتتعامل معاهم في الفلوس.')}
        action={addButton}
      />
      <div className="flex flex-col gap-6">
        <SearchField
          label={tr('دوّر بالاسم')}
          value={search}
          placeholder={tr('دوّر بالاسم أو اسم تاني')}
          onChange={setSearch}
        />

        {people.isError ? (
          <ErrorNote message={messageFor(people.error)} />
        ) : people.isPending ? (
          <div className="grid place-items-center py-12 text-brand-500">
            <Spinner className="size-7" />
          </div>
        ) : list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Users className="size-6" />}
              title={q ? tr('مفيش حد بالاسم ده') : tr('لسه مفيش ناس')}
              body={
                q
                  ? tr('جرّب اسم تاني، أو ضيفه كشخص جديد.')
                  : tr('هتتضاف لوحدها لما تسجل دين، أو ضيفهم من هنا.')
              }
              action={addButton}
            />
          </Card>
        ) : (
          <Card className="divide-y divide-line-default overflow-hidden">
            {list.map((person) => (
              <Link
                key={person.id}
                to={`/people/${person.id}`}
                className="flex items-center gap-3 px-4 py-4 hover:bg-bg-soft"
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-body-strong text-brand-600"
                >
                  {person.name.trim().charAt(0)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-strong">{person.name}</span>
                  <span className="truncate text-caption text-ink-600">
                    {person.aliases.length > 0
                      ? person.aliases.join(say('، ', ', '))
                      : say(
                          `${formatCount(person.debtCount)} دين`,
                          `${formatCount(person.debtCount)} debts`,
                        )}
                  </span>
                </span>
                <BalanceLines balance={person.balance} />
              </Link>
            ))}
          </Card>
        )}
      </div>
      {adding && (
        <PersonDialog
          onClose={() => {
            setAdding(false);
          }}
          onSaved={(person) => {
            void navigate(`/people/${person.id}`);
          }}
        />
      )}
    </>
  );
}
