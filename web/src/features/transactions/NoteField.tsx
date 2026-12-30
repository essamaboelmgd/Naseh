import { useTranslation } from '@/lib/i18n/useTranslation';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { useUpdateTransaction } from '@/features/finance/hooks';
import { messageFor, type Transaction } from '@/lib/api/client';

/** Saves when the field loses focus. Debt entries are edited from their debt. */
export function NoteField({ transaction }: { transaction: Transaction }) {
  const { t: translateCopy } = useTranslation();
  const update = useUpdateTransaction();
  const stored = transaction.note ?? '';
  const [note, setNote] = useState(stored);
  const [shown, setShown] = useState(stored);

  // The note can also change from the edit dialog; words still being typed here stay.
  if (stored !== shown) {
    setShown(stored);
    if (note === shown) setNote(stored);
  }

  const save = () => {
    const next = note.trim() || null;
    if (next !== transaction.note) update.mutate({ id: transaction.id, body: { note: next } });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5">
        <span className="text-caption-medium">{translateCopy('ملاحظة')}</span>
        <span className="flex h-13 items-center gap-2.5 rounded-field bg-bg-soft px-4 focus-within:ring-[1.5px] focus-within:ring-brand-500">
          <Pencil className="size-[18px] shrink-0 text-ink-400" aria-hidden />
          <input
            value={note}
            maxLength={280}
            placeholder={translateCopy('اكتب ملاحظة')}
            readOnly={transaction.debt !== null}
            onChange={(event) => {
              setNote(event.target.value);
            }}
            onBlur={save}
            className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-400"
          />
        </span>
      </label>
      <ErrorNote message={update.error ? messageFor(update.error) : null} />
    </div>
  );
}
