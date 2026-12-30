import { useTranslation } from '@/lib/i18n/useTranslation';
import { ErrorNote } from '@/components/ui/Alert';
import { Dialog } from '@/components/ui/Dialog';
import { Segmented } from '@/components/ui/Segmented';
import { useCategories } from '@/features/finance/hooks';
import { messageFor } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { AccountFields } from './AccountFields';
import { AmountField } from './AmountField';
import { BudgetWarning } from './BudgetHint';
import { useDialogBudget } from './use-dialog-budget';
import { CategoryPicker } from './CategoryPicker';
import { CaptureShortcuts, DialogActions } from './DialogActions';
import { ExtraFields, NoteField } from './ExtraFields';
import type { RecordRequest, RecordType } from './record-context';
import { useTransactionForm, type TransactionForm } from './use-transaction-form';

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
  const { t: translateCopy } = useTranslation();
  const form = useTransactionForm(request, onClose);
  const { state, set, errors, editing, saving } = form;

  return (
    <Dialog
      phoneSheet
      open={open}
      onClose={onClose}
      title={
        form.english
          ? editing
            ? 'Edit transaction'
            : 'Record transaction'
          : editing
            ? translateCopy('تعديل العملية')
            : translateCopy('سجّل عملية')
      }
      footer={<DialogActions form={form} onClose={onClose} />}
    >
      <form
        className="flex flex-col gap-[18px]"
        onSubmit={(event) => {
          event.preventDefault();
          form.submit();
        }}
        noValidate
      >
        {!editing && (
          <Segmented
            block
            label={translateCopy('نوع العملية')}
            value={state.type}
            onChange={(type) => {
              set('type', type);
              set('categoryId', null);
            }}
            options={TYPES.map((type) => ({ ...type, label: translateCopy(type.label) }))}
          />
        )}
        {form.noAccounts && (
          <ErrorNote message={translateCopy('ضيف حساب الأول من صفحة الحسابات، وبعدين سجّل عليه.')} />
        )}
        {form.moneyFixed && (
          <p className="rounded-md bg-bg-soft p-3 text-caption text-ink-600">
            {translateCopy('المبلغ والحساب ثابتين هنا، لأن المصروف ده تبع فاتورة متقسمة.')}
          </p>
        )}
        {!form.wordsOnly && !form.moneyFixed && (
          <AmountField
            value={state.amount}
            currency={form.from?.currency ?? 'EGP'}
            error={errors.amount}
            hint={<AmountHint form={form} />}
            onChange={(value) => {
              set('amount', value);
            }}
          />
        )}
        {!form.wordsOnly && state.type !== 'TRANSFER' && <Categories form={form} />}
        <div className="sheet-list flex flex-col gap-[18px]">
          <AccountFields form={form} />
          <NoteField form={form} />
        </div>
        <ExtraFields form={form} />
        <BudgetWarning form={form} />
        {!form.editing && <CaptureShortcuts onClose={onClose} />}
        <ErrorNote message={saving.error ? messageFor(saving.error) : null} />
        {form.draft.error && (
          <ErrorNote
            message={
              form.english
                ? 'Could not save the encrypted draft. Check browser storage and try again.'
                : translateCopy(
                    'مقدرناش نحفظ المسودة المشفرة على الجهاز. اتأكد إن تخزين المتصفح متاح وجرّب تاني.',
                  )
            }
          />
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

function Categories({ form }: { form: TransactionForm }) {
  const categories = useCategories();
  const kind = form.state.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
  return (
    <CategoryPicker
      kind={kind}
      categories={(categories.data?.categories ?? []).filter(
        (category) =>
          category.kind === kind &&
          (!category.archived || category.id === form.editing?.category?.id),
      )}
      value={form.state.categoryId}
      error={form.errors.categoryId}
      onChange={(id) => {
        form.set('categoryId', id);
      }}
    />
  );
}

/** Phones show what is left in the chosen budget; wider screens say what to type. */
function AmountHint({ form }: { form: TransactionForm }) {
  const { t: translateCopy } = useTranslation();
  const budget = useDialogBudget(form);
  return (
    <>
      <span className={budget && budget.remaining > 0 ? 'max-sm:hidden' : undefined}>
        {translateCopy('اكتب المبلغ')}
      </span>
      {budget && budget.remaining > 0 && (
        <span className="text-brand-600 sm:hidden">
          {form.english ? (
            <>
              {formatAmount(budget.remaining)} EGP remaining in {budget.name}
            </>
          ) : (
            say(
              `فاضلك ${formatAmount(budget.remaining)} في ميزانية ${budget.name}`,
              `${formatAmount(budget.remaining)} remaining in ${budget.name}`,
            )
          )}
        </span>
      )}
    </>
  );
}
