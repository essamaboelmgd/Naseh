import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { controlClass } from '@/components/ui/field-style';
import { useCreateCategory } from '@/features/finance/hooks';
import { messageFor, type Category } from '@/lib/api/client';

export function NewCategory({
  kind,
  onCreated,
}: {
  kind: Category['kind'];
  onCreated: (id: string) => void;
}) {
  const { t: translateCopy } = useTranslation();
  const create = useCreateCategory();
  const [name, setName] = useState('');

  const add = () => {
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), kind, icon: 'dots', tone: 'gray' },
      {
        onSuccess: (category) => {
          onCreated(category.id);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          aria-label={translateCopy('اسم الفئة الجديدة')}
          placeholder={translateCopy('اسم الفئة الجديدة')}
          autoFocus
          maxLength={40}
          value={name}
          className={controlClass(false, 'min-w-0 flex-1 text-body outline-none')}
          onChange={(event) => {
            setName(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
        />
        <Button variant="secondary" size="lg" loading={create.isPending} onClick={add}>
          {translateCopy('ضيف')}
        </Button>
      </div>
      <ErrorNote message={create.error ? messageFor(create.error) : null} />
    </div>
  );
}
