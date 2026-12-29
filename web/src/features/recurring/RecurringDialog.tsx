import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { DayField } from '@/components/ui/DayField';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import {
  useAccounts,
  useCategories,
  useCreateRecurring,
  useUpdateRecurring,
} from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { MutationError } from '@/features/finance/MutationError';
import type { Recurring } from '@/lib/api/client';
import {
  initialRecurringState,
  toCreateRecurringBody,
  toUpdateRecurringBody,
  validateRecurring,
  type RecurringFormErrors,
  type RecurringFormState,
} from './recurring-form';
import { FREQUENCY_LABEL, KIND_LABEL } from './recurring-labels';

const KINDS = (Object.keys(KIND_LABEL) as Recurring['kind'][]).map((value) => ({
  value,
  label: KIND_LABEL[value],
}));

const FREQUENCIES = (Object.keys(FREQUENCY_LABEL) as Recurring['frequency'][]).map((value) => ({
  value,
  label: FREQUENCY_LABEL[value],
}));

interface RecurringDialogProps {
  item?: Recurring;
  preset?: Partial<RecurringFormState>;
  onClose: () => void;
}

export function RecurringDialog({ item, preset, onClose }: RecurringDialogProps) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const categories = useCategories();
  const create = useCreateRecurring();
  const update = useUpdateRecurring();
  const mutation = item ? update : create;
  const [state, setState] = useState<RecurringFormState>(() => initialRecurringState(item, preset));
  const [errors, setErrors] = useState<RecurringFormErrors>({});
  const paidCount = item?.installment?.paidCount ?? 0;
  const account = accounts.data?.accounts.find((entry) => entry.id === state.accountId);

  const set = <K extends keyof RecurringFormState>(key: K, value: RecurringFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validateRecurring(state, paidCount);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onClose };
    if (item) update.mutate({ id: item.id, body: toUpdateRecurringBody(state) }, done);
    else create.mutate(toCreateRecurringBody(state), done);
  };

  const expenseCategories = (categories.data?.categories ?? []).filter(
    (category) => category.kind === 'EXPENSE' && !category.archived,
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={item ? tr('تعديل الدفعة') : tr('دفعة متكررة جديدة')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {item ? tr('احفظ') : tr('ضيف الدفعة')}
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
        {!item && (
          <Segmented
            label={tr('النوع')}
            value={state.kind}
            onChange={(kind) => {
              set('kind', kind);
            }}
            options={KINDS.map((entry) => ({ ...entry, label: tr(entry.label) }))}
          />
        )}
        <Input
          label={tr('الاسم')}
          placeholder={tr('مثلاً: فاتورة الكهربا')}
          value={state.name}
          error={errors.name}
          maxLength={60}
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={tr('المبلغ')}
            inputMode="decimal"
            placeholder="0"
            addon={currencyLabel(account?.currency ?? 'EGP')}
            value={state.amount}
            error={errors.amount}
            onChange={(event) => {
              set('amount', event.target.value);
            }}
          />
          {state.kind === 'INSTALLMENT' && (
            <Input
              label={tr('عدد الأقساط')}
              inputMode="numeric"
              value={state.totalInstallments}
              error={errors.totalInstallments}
              onChange={(event) => {
                set('totalInstallments', event.target.value);
              }}
            />
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={tr('الحساب')}
            value={state.accountId}
            options={[
              { value: '', label: tr('اختار وقت الدفع') },
              ...(accounts.data?.accounts ?? []).map((entry) => ({
                value: entry.id,
                label: entry.name,
              })),
            ]}
            onChange={(event) => {
              set('accountId', event.target.value);
            }}
          />
          <Select
            label={tr('الفئة')}
            value={state.categoryId}
            options={[
              { value: '', label: tr('من غير فئة') },
              ...expenseCategories.map((entry) => ({ value: entry.id, label: entry.name })),
            ]}
            onChange={(event) => {
              set('categoryId', event.target.value);
            }}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={tr('بتتكرر')}
            value={state.frequency}
            options={FREQUENCIES.map((entry) => ({ ...entry, label: tr(entry.label) }))}
            onChange={(event) => {
              set('frequency', event.target.value as Recurring['frequency']);
            }}
          />
          <DayField
            label={tr('الاستحقاق الجاي')}
            value={state.nextDueDate}
            error={errors.nextDueDate}
            onChange={(value) => {
              set('nextDueDate', value);
            }}
          />
        </div>
        <Input
          label={tr('فكّرني قبلها بـ')}
          inputMode="numeric"
          addon={tr('يوم')}
          value={state.remindDaysBefore}
          error={errors.remindDaysBefore}
          onChange={(event) => {
            set('remindDaysBefore', event.target.value);
          }}
        />
        <Input
          label={tr('ملاحظة')}
          placeholder={tr('اختياري')}
          value={state.note}
          maxLength={500}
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
