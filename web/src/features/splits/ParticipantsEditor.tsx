import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { findPersonByName } from '@/features/debts/debt-form';
import { usePeople } from '@/features/debts/hooks';
import { PersonCombobox } from '@/features/people/PersonCombobox';
import { cn } from '@/lib/cn';
import { ME_KEY, type ParticipantDraft } from './split-form';

interface ParticipantsEditorProps {
  participants: readonly ParticipantDraft[];
  error?: string | undefined;
  onAdd: (name: string, personId: string | null) => void;
  onRemove: (key: string) => void;
}

export function ParticipantsEditor({
  participants,
  error,
  onAdd,
  onRemove,
}: ParticipantsEditorProps) {
  const { t: tr } = useTranslation();
  const people = usePeople('');
  const known = people.data?.people ?? [];
  const [draft, setDraft] = useState<{ personId: string | null; name: string }>({
    personId: null,
    name: '',
  });
  const taken = new Set(participants.flatMap((entry) => (entry.personId ? [entry.personId] : [])));
  const available = known.filter((person) => !taken.has(person.id));

  const add = () => {
    if (draft.name.trim() === '') return;
    const personId = draft.personId ?? findPersonByName(available, draft.name)?.id ?? null;
    onAdd(draft.name, personId);
    setDraft({ personId: null, name: '' });
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-body-strong">{tr('المشتركين')}</legend>
      <ul className="flex flex-wrap gap-2" aria-label={tr('المشتركين')}>
        {participants.map((participant) => (
          <li
            key={participant.key}
            className={cn(
              'inline-flex h-10 items-center gap-1 rounded-pill ps-4 pe-2 text-caption-medium',
              participant.isMe ? 'bg-ink-900 text-white' : 'bg-bg-soft',
            )}
          >
            {participant.isMe ? say('أنا', 'Me') : participant.name}
            {participant.key === ME_KEY ? (
              <span className="size-6" aria-hidden />
            ) : (
              <button
                type="button"
                aria-label={say(`شيل ${participant.name}`, `Remove ${participant.name}`)}
                onClick={() => {
                  onRemove(participant.key);
                }}
                className="grid size-6 place-items-center rounded-full text-ink-600 hover:bg-bg-surface"
              >
                <X className="size-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        noValidate
        className="flex items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <div className="flex-1">
          <PersonCombobox
            label={tr('ضيف مشترك')}
            people={available}
            name={draft.name}
            personId={draft.personId}
            placeholder={tr('اسمه أو اختاره من الناس')}
            onChange={setDraft}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          className="mt-[34px]"
          icon={<Plus className="size-4" />}
          disabled={draft.name.trim() === ''}
        >
          {tr('ضيف')}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-caption text-danger-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
