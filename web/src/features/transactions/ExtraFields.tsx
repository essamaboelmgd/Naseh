import { ChevronDown, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Checkbox, Input } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import type { TransactionForm } from './use-transaction-form';

export function NoteField({ form }: { form: TransactionForm }) {
  return (
    <Input
      label="ملاحظة (اختياري)"
      icon={<Pencil aria-hidden />}
      placeholder="مثلاً: محطة وطنية · التجمع"
      value={form.state.note}
      maxLength={280}
      onChange={(event) => {
        form.set('note', event.target.value);
      }}
    />
  );
}

/** Behind "more", the fields the design leaves out. */
export function ExtraFields({ form }: { form: TransactionForm }) {
  const { state, set, editing, wordsOnly } = form;
  const [more, setMore] = useState(Boolean(editing));
  return (
    <>
      <button
        type="button"
        aria-expanded={more}
        onClick={() => {
          setMore((current) => !current);
        }}
        className="-my-1.5 flex items-center gap-1 self-start text-caption-medium text-ink-600"
      >
        تفاصيل أكتر
        <ChevronDown className={cn('size-4', more && 'rotate-180')} aria-hidden />
      </button>
      {more && (
        <div className="flex flex-col gap-3">
          <Input
            label="الاسم"
            placeholder={state.type === 'INCOME' ? 'مثلاً: مرتب ديسمبر' : 'مثلاً: طلبات'}
            value={state.title}
            maxLength={80}
            onChange={(event) => {
              set('title', event.target.value);
            }}
          />
          {!wordsOnly && state.type !== 'TRANSFER' && (
            <Checkbox
              label="متحسبهاش في إحصائيات الشهر"
              checked={state.excludeFromStats}
              onChange={(event) => {
                set('excludeFromStats', event.target.checked);
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
