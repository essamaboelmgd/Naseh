import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChevronDown, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Checkbox, Input } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import type { TransactionForm } from './use-transaction-form';

export function NoteField({ form }: { form: TransactionForm }) {
  const { t: translateCopy } = useTranslation();
  return (
    <Input
      label={translateCopy('ملاحظة (اختياري)')}
      icon={<Pencil aria-hidden />}
      placeholder={translateCopy('مثلاً: محطة وطنية · التجمع')}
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
  const { t: translateCopy } = useTranslation();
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
        {translateCopy('تفاصيل أكتر')}
        <ChevronDown className={cn('size-4', more && 'rotate-180')} aria-hidden />
      </button>
      {more && (
        <div className="flex flex-col gap-3">
          <Input
            label={translateCopy('الاسم')}
            placeholder={
              state.type === 'INCOME'
                ? translateCopy('مثلاً: مرتب ديسمبر')
                : translateCopy('مثلاً: طلبات')
            }
            value={state.title}
            maxLength={80}
            onChange={(event) => {
              set('title', event.target.value);
            }}
          />
          {!wordsOnly && state.type !== 'TRANSFER' && (
            <Checkbox
              label={translateCopy('متحسبهاش في إحصائيات الشهر')}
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
