import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { currencyLabel } from '@/features/finance/labels';
import {
  useAccounts,
  useCategories,
  useCreateTransaction,
  useTransferFee,
  useUpdateTransaction,
} from '@/features/finance/hooks';
import { messageFor } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { CategoryPicker } from './CategoryPicker';
import type { RecordRequest, RecordType } from './record-context';
import {
  initialState,
  toCreateBody,
  toUpdateBody,
  validate,
  type FormErrors,
  type FormState,
} from './transaction-form';

const TYPES: { value: RecordType; label: string }[] = [
  { value: 'EXPENSE', label: 'مصروف' },
  { value: 'INCOME', label: 'دخل' },
  { value: 'TRANSFER', label: 'تحويل' },
];

interface TransactionDialogProps {
  open: boolean;
  request: RecordRequest;
  onClose: () => void;
}

export function TransactionDialog({ open, request, onClose }: TransactionDialogProps) {
  const accounts = useAccounts();
  const categories = useCategories();
  const editing = request.editing;
  const list = accounts.data?.accounts ?? [];
  const firstAccount =
    request.accountId ?? list.find((account) => account.id !== request.toAccountId)?.id ?? '';

  const [state, setState] = useState<FormState>(() =>
    initialState(request.type ?? 'EXPENSE', firstAccount, editing, new Date(), {
      toAccountId: request.toAccountId,
      amount: request.amount,
    }),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const mutation = editing ? update : create;

  const accountId = state.accountId || firstAccount;
  const from = list.find((account) => account.id === accountId);
  const to = list.find((account) => account.id === state.toAccountId);
  const needsToAmount = Boolean(from && to && from.currency !== to.currency);
  const amount = parsePounds(state.amount);
  const fee = useTransferFee(state.type === 'TRANSFER' ? accountId : null, amount);
  const wordsOnly = editing?.type === 'REFUND' || editing?.type === 'ADJUSTMENT';

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const current = { ...state, accountId };
    const found = wordsOnly ? {} : validate(current, needsToAmount);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onClose };
    if (editing) {
      update.mutate({ id: editing.id, body: toUpdateBody(current, needsToAmount, editing) }, done);
    } else {
      create.mutate(toCreateBody(current, needsToAmount), done);
    }
  };

  const kind = state.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
  const choices = (categories.data?.categories ?? []).filter(
    (category) => category.kind === kind && !category.archived,
  );
  const accountOptions = [
    ...(accountId ? [] : [{ value: '', label: 'اختار حساب' }]),
    ...list.map((account) => ({ value: account.id, label: account.name })),
  ];
  const suggestedFee = fee.data?.fee ?? 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? 'تعديل العملية' : 'سجّل عملية'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="brand" loading={mutation.isPending} onClick={submit}>
            {editing ? 'احفظ التعديل' : 'سجّل'}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        noValidate
      >
        {!editing && (
          <Segmented
            label="نوع العملية"
            value={state.type}
            onChange={(type) => {
              set('type', type);
              set('categoryId', null);
            }}
            options={TYPES}
          />
        )}

        {list.length === 0 && accounts.isSuccess && (
          <ErrorNote message="ضيف حساب الأول من صفحة الحسابات، وبعدين سجّل عليه." />
        )}

        {!wordsOnly && (
          <>
            <Input
              label="المبلغ"
              inputMode="decimal"
              autoFocus
              placeholder="0"
              value={state.amount}
              error={errors.amount}
              addon={currencyLabel(from?.currency ?? 'EGP')}
              className="text-number-m tabular"
              onChange={(event) => {
                set('amount', event.target.value);
              }}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label={state.type === 'TRANSFER' ? 'من حساب' : 'الحساب'}
                value={accountId}
                error={errors.accountId}
                options={accountOptions}
                onChange={(event) => {
                  set('accountId', event.target.value);
                }}
              />
              {state.type === 'TRANSFER' && (
                <Select
                  label="إلى حساب"
                  value={state.toAccountId}
                  error={errors.toAccountId}
                  options={[
                    { value: '', label: 'اختار حساب' },
                    ...list
                      .filter((account) => account.id !== accountId)
                      .map((account) => ({ value: account.id, label: account.name })),
                  ]}
                  onChange={(event) => {
                    set('toAccountId', event.target.value);
                  }}
                />
              )}
            </div>

            {state.type === 'TRANSFER' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="رسوم التحويل"
                  inputMode="decimal"
                  placeholder="0"
                  value={state.fee}
                  error={errors.fee}
                  hint={
                    fee.data?.rule === 'INSTAPAY' && suggestedFee > 0
                      ? `إنستاباي بياخد ${toPoundsText(suggestedFee)} ج.م على المبلغ ده.`
                      : undefined
                  }
                  onChange={(event) => {
                    set('fee', event.target.value);
                  }}
                />
                {needsToAmount && to && (
                  <Input
                    label="المبلغ اللي وصل"
                    inputMode="decimal"
                    value={state.toAmount}
                    error={errors.toAmount}
                    addon={currencyLabel(to.currency)}
                    onChange={(event) => {
                      set('toAmount', event.target.value);
                    }}
                  />
                )}
                {fee.data?.rule === 'INSTAPAY' && suggestedFee > 0 && state.fee === '' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-end justify-self-start"
                    onClick={() => {
                      set('fee', toPoundsText(suggestedFee));
                    }}
                  >
                    استخدم رسوم إنستاباي
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <CategoryPicker
                  categories={choices}
                  value={state.categoryId}
                  onChange={(id) => {
                    set('categoryId', id);
                  }}
                />
                {errors.categoryId && (
                  <p className="text-caption text-danger-500">{errors.categoryId}</p>
                )}
              </div>
            )}
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="الاسم"
            placeholder={state.type === 'INCOME' ? 'مثلاً: مرتب ديسمبر' : 'مثلاً: طلبات'}
            value={state.title}
            maxLength={80}
            onChange={(event) => {
              set('title', event.target.value);
            }}
          />
          <Input
            label="التاريخ"
            type="datetime-local"
            value={state.occurredAt}
            onChange={(event) => {
              set('occurredAt', event.target.value);
            }}
          />
        </div>
        <Input
          label="ملاحظة"
          placeholder="اختياري"
          value={state.note}
          maxLength={500}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        {!wordsOnly && state.type !== 'TRANSFER' && (
          <label className="flex items-center gap-3 text-body">
            <input
              type="checkbox"
              className="size-5 accent-brand-500"
              checked={state.excludeFromStats}
              onChange={(event) => {
                set('excludeFromStats', event.target.checked);
              }}
            />
            متحسبهاش في إحصائيات الشهر
          </label>
        )}
        <ErrorNote message={mutation.error ? messageFor(mutation.error) : null} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
