import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Check, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { Input } from '@/components/ui/Field';
import { findPersonByName, matchingPeople } from '@/features/debts/debt-form';
import { cn } from '@/lib/cn';
import type { Person } from '@/lib/api/client';

const MAX_OPTIONS = 5;

interface PersonComboboxProps {
  label: string;
  people: readonly Person[];
  name: string;
  personId: string | null;
  error?: string | undefined;
  placeholder?: string;
  /** Called with the picked person, or with null and the typed text for someone new. */
  onChange: (value: { personId: string | null; name: string }) => void;
}

/** Type to search the people list; an unknown name becomes a new person on save. */
export function PersonCombobox({
  label,
  people,
  name,
  personId,
  error,
  placeholder,
  onChange,
}: PersonComboboxProps) {
  const { t: tr } = useTranslation();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = matchingPeople(people, name).slice(0, MAX_OPTIONS);
  const known = findPersonByName(people, name);
  const canCreate = name.trim() !== '' && !known;
  const optionCount = matches.length + (canCreate ? 1 : 0);
  const showList = open && optionCount > 0 && personId === null;

  const pick = (person: Person) => {
    onChange({ personId: person.id, name: person.name });
    setOpen(false);
  };

  const choose = (index: number) => {
    const person = matches[index];
    if (person) pick(person);
    else setOpen(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <Input
        label={label}
        value={name}
        error={error}
        placeholder={placeholder ?? tr('اكتب اسم الشخص')}
        maxLength={60}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
        }}
        onChange={(event) => {
          onChange({ personId: null, name: event.target.value });
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (!showList) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((index) => (index + 1) % optionCount);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => (index - 1 + optionCount) % optionCount);
          } else if (event.key === 'Enter' && active < matches.length) {
            event.preventDefault();
            choose(active);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="flex max-h-52 flex-col overflow-y-auto rounded-sm border border-line-default bg-bg-surface p-1"
        >
          {matches.map((person, index) => (
            <li key={person.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={() => {
                  pick(person);
                }}
                className={cn(
                  'flex h-10 w-full items-center justify-between gap-2 rounded-[8px] px-3 text-start text-body',
                  index === active ? 'bg-bg-soft' : 'hover:bg-bg-soft',
                )}
              >
                <span className="truncate">{person.name}</span>
                {person.aliases[0] && (
                  <span className="truncate text-caption text-ink-600">{person.aliases[0]}</span>
                )}
              </button>
            </li>
          ))}
          {canCreate && (
            <li role="option" aria-selected={active === matches.length}>
              <span className="flex h-10 items-center gap-2 px-3 text-caption-medium text-brand-600">
                <UserPlus className="size-4" aria-hidden />
                {say(
                  `هتتضاف «${name.trim()}» كشخص جديد`,
                  `“${name.trim()}” will be added as a new person`,
                )}
              </span>
            </li>
          )}
        </ul>
      )}
      {personId !== null && (
        <p className="flex items-center gap-1.5 text-caption text-brand-600">
          <Check className="size-4" aria-hidden />
          {tr('شخص موجود عندك')}
        </p>
      )}
    </div>
  );
}
