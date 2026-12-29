import { useTranslation } from '@/lib/i18n/useTranslation';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { useCreatePerson, useUpdatePerson } from '@/features/debts/hooks';
import { MutationError } from '@/features/finance/MutationError';
import type { Person } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';
import {
  MAX_ALIASES,
  addAlias,
  initialPersonState,
  toCreatePersonBody,
  toUpdatePersonBody,
  validatePerson,
  type PersonFormErrors,
  type PersonFormState,
} from './person-form';

interface PersonDialogProps {
  person?: Person;
  onClose: () => void;
  onSaved?: (person: Person) => void;
}

export function PersonDialog({ person, onClose, onSaved }: PersonDialogProps) {
  const { t: tr } = useTranslation();
  const create = useCreatePerson();
  const update = useUpdatePerson();
  const mutation = person ? update : create;
  const [state, setState] = useState<PersonFormState>(() => initialPersonState(person));
  const [errors, setErrors] = useState<PersonFormErrors>({});
  const [draft, setDraft] = useState('');

  const set = <K extends keyof PersonFormState>(key: K, value: PersonFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const commitAlias = () => {
    set('aliases', addAlias(state.aliases, draft, state.name));
    setDraft('');
  };

  const submit = () => {
    const found = validatePerson(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = {
      onSuccess: (saved: Person) => {
        onSaved?.(saved);
        onClose();
      },
    };
    if (person) update.mutate({ id: person.id, body: toUpdatePersonBody(state) }, done);
    else create.mutate(toCreatePersonBody(state), done);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={person ? tr('تعديل الشخص') : tr('شخص جديد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {person ? tr('احفظ') : tr('ضيف الشخص')}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={tr('الاسم')}
          value={state.name}
          error={errors.name}
          maxLength={60}
          autoFocus
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />
        <Input
          label={tr('الموبايل')}
          inputMode="tel"
          placeholder={tr('اختياري')}
          dir="ltr"
          value={state.phone}
          error={errors.phone}
          onChange={(event) => {
            set('phone', event.target.value);
          }}
        />
        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label={tr('أسماء تانية')}
                hint={tr('لو بتناديه بأكتر من اسم، عشان البحث يلاقيه.')}
                placeholder={tr('مثلاً: مونا')}
                value={draft}
                maxLength={60}
                disabled={state.aliases.length >= MAX_ALIASES}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault();
                    commitAlias();
                  }
                }}
              />
            </div>
            <Button
              variant="secondary"
              aria-label={tr('ضيف الاسم')}
              className="mb-[22px] size-12 !px-0"
              disabled={draft.trim() === ''}
              onClick={commitAlias}
            >
              <Plus className="size-5" />
            </Button>
          </div>
          {state.aliases.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={tr('الأسماء التانية')}>
              {state.aliases.map((alias) => (
                <li
                  key={alias}
                  className="inline-flex h-8 items-center gap-1 rounded-pill bg-bg-soft ps-3 pe-1 text-caption-medium"
                >
                  {alias}
                  <button
                    type="button"
                    aria-label={say(`شيل ${alias}`, `Remove ${alias}`)}
                    onClick={() => {
                      set(
                        'aliases',
                        state.aliases.filter((entry) => entry !== alias),
                      );
                    }}
                    className="grid size-6 place-items-center rounded-full text-ink-600 hover:bg-bg-surface"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Input
          label={tr('ملاحظة')}
          placeholder={tr('اختياري')}
          value={state.note}
          maxLength={280}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        <MutationError error={mutation.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
