import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Field';
import { useMergePerson, usePeople } from '@/features/debts/hooks';
import { MutationError } from '@/features/finance/MutationError';
import type { Person } from '@/lib/api/client';

interface MergeDialogProps {
  person: Person;
  onMerged: (into: Person) => void;
  onClose: () => void;
}

export function MergeDialog({ person, onMerged, onClose }: MergeDialogProps) {
  const { t: tr } = useTranslation();
  const people = usePeople('');
  const merge = useMergePerson();
  const [intoId, setIntoId] = useState('');
  const [error, setError] = useState<string>();
  const others = (people.data?.people ?? []).filter((entry) => entry.id !== person.id);

  const submit = () => {
    if (!intoId) {
      setError(say('اختار الشخص اللي هتدمجه فيه.', 'Choose the person to merge this one into.'));
      return;
    }
    merge.mutateAsync({ id: person.id, intoId }).then(onMerged, () => undefined);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={say(`ادمج ${person.name}`, `Merge ${person.name}`)}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={merge.isPending} onClick={submit}>
            {tr('ادمج')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-body text-ink-600">
          {tr('كل ديون')} {person.name}
          {tr('هتتنقل للشخص اللي تختاره، واسمه هيتحفظ كاسم تاني ليه. ده مينفعش يتراجع عنه.')}
        </p>
        <Select
          label={tr('ادمجه في')}
          value={intoId}
          error={error}
          options={[
            {
              value: '',
              label: others.length === 0 ? tr('مفيش حد تاني') : tr('اختار شخص'),
            },
            ...others.map((entry) => ({ value: entry.id, label: entry.name })),
          ]}
          onChange={(event) => {
            setIntoId(event.target.value);
            setError(undefined);
          }}
        />
        <MutationError error={merge.error} />
      </div>
    </Dialog>
  );
}
