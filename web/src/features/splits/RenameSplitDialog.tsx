import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { useRenameSplit } from '@/features/debts/hooks';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function RenameSplitDialog({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const rename = useRenameSplit();
  const [value, setValue] = useState(title);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!value.trim()) return;
    rename.mutate({ id, title: value.trim() }, { onSuccess: onClose });
  };
  return (
    <Dialog open onClose={onClose} title={tr('تعديل اسم الفاتورة')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label={tr('اسم الفاتورة')}
          value={value}
          maxLength={60}
          required
          onChange={(event) => setValue(event.target.value)}
        />
        <ErrorNote message={rename.error ? messageFor(rename.error) : null} />
        <Button type="submit" size="lg" loading={rename.isPending} disabled={!value.trim()}>
          {tr('احفظ')}
        </Button>
      </form>
    </Dialog>
  );
}
