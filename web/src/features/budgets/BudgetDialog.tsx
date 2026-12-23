import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { useCategories, useCreateBudget, useUpdateBudget } from '@/features/finance/hooks';
import { MutationError } from '@/features/finance/MutationError';
import type { Budget } from '@/lib/api/client';
import {
  initialBudgetState,
  toBudgetBody,
  toggleCategory,
  validateBudget,
  type BudgetFormErrors,
  type BudgetFormState,
} from './budget-form';
import { CategoryMultiPicker } from './CategoryMultiPicker';

const PERIODS: { value: Budget['period']; label: string }[] = [
  { value: 'MONTHLY', label: 'شهري' },
  { value: 'WEEKLY', label: 'أسبوعي' },
];

interface BudgetDialogProps {
  budget?: Budget;
  /** Starts a new budget on this category. */
  categoryId?: string;
  onClose: () => void;
}

export function BudgetDialog({ budget, categoryId, onClose }: BudgetDialogProps) {
  const { t: tr } = useTranslation();
  const categories = useCategories();
  const create = useCreateBudget();
  const update = useUpdateBudget();
  const mutation = budget ? update : create;
  const [state, setState] = useState<BudgetFormState>(() => {
    const initial = initialBudgetState(budget);
    return categoryId ? { ...initial, categoryIds: [categoryId] } : initial;
  });
  const [errors, setErrors] = useState<BudgetFormErrors>({});

  const set = <K extends keyof BudgetFormState>(key: K, value: BudgetFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validateBudget(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = toBudgetBody(state);
    const done = { onSuccess: onClose };
    if (budget) update.mutate({ id: budget.id, body }, done);
    else create.mutate(body, done);
  };

  const choices = (categories.data?.categories ?? []).filter(
    (category) => category.kind === 'EXPENSE' && !category.archived,
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={budget ? tr('تعديل الميزانية') : tr('ميزانية جديدة')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {budget ? tr('احفظ') : tr('ضيف الميزانية')}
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
          label={tr('اسم الميزانية')}
          placeholder={tr('مثلاً: الأكل')}
          value={state.name}
          error={errors.name}
          maxLength={40}
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />
        <Input
          label={tr('الحد الأقصى')}
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
          value={state.amount}
          error={errors.amount}
          onChange={(event) => {
            set('amount', event.target.value);
          }}
        />
        <Segmented
          label={tr('المدة')}
          value={state.period}
          onChange={(period) => {
            set('period', period);
          }}
          options={PERIODS.map((period) => ({ ...period, label: tr(period.label) }))}
        />
        <CategoryMultiPicker
          categories={choices}
          value={state.categoryIds}
          error={errors.categoryIds}
          onToggle={(id) => {
            set('categoryIds', toggleCategory(state.categoryIds, id));
          }}
        />
        <Input
          label={tr('نبّهني لما أوصل لـ')}
          inputMode="numeric"
          addon="%"
          value={state.alertPercent}
          error={errors.alertPercent}
          onChange={(event) => {
            set('alertPercent', event.target.value);
          }}
        />
        <MutationError error={mutation.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
