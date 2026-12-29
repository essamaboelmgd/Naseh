import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { DayField } from '@/components/ui/DayField';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { useAccounts } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { MutationError } from '@/features/finance/MutationError';
import { PersonCombobox } from '@/features/people/PersonCombobox';
import type { Debt } from '@/lib/api/client';
import {
  findPersonByName,
  initialDebtState,
  toCreateDebtBody,
  toUpdateDebtBody,
  validateDebt,
  type DebtFormErrors,
  type DebtFormState,
} from './debt-form';
import { DIRECTION_HINT, DIRECTION_LABEL, type DebtDirection } from './debt-labels';
import { useCreateDebt, useCreatePerson, useDebtGroups, usePeople, useUpdateDebt } from './hooks';

const DIRECTIONS = (Object.keys(DIRECTION_LABEL) as DebtDirection[]).map((value) => ({
  value,
  label: DIRECTION_LABEL[value],
}));

interface DebtDialogProps {
  debt?: Debt;
  preset?: Partial<Pick<DebtFormState, 'personId' | 'personName' | 'direction'>>;
  onClose: () => void;
}

export function DebtDialog({ debt, preset, onClose }: DebtDialogProps) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const people = usePeople('');
  const groups = useDebtGroups();
  const createPerson = useCreatePerson();
  const create = useCreateDebt();
  const update = useUpdateDebt();
  const [state, setState] = useState<DebtFormState>(() => initialDebtState(debt, preset));
  const [errors, setErrors] = useState<DebtFormErrors>({});
  const account = accounts.data?.accounts.find((entry) => entry.id === state.accountId);
  const pending = createPerson.isPending || create.isPending || update.isPending;
  const known = people.data?.people ?? [];

  const set = <K extends keyof DebtFormState>(key: K, value: DebtFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const save = async () => {
    if (debt) {
      await update.mutateAsync({ id: debt.id, body: toUpdateDebtBody(state) });
      return;
    }
    let personId = state.personId ?? findPersonByName(known, state.personName)?.id;
    if (!personId) {
      const created = await createPerson.mutateAsync({ name: state.personName.trim() });
      personId = created.id;
      set('personId', created.id);
    }
    await create.mutateAsync(toCreateDebtBody(state, personId));
  };

  const submit = () => {
    const found = validateDebt(state, Boolean(debt));
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    save().then(onClose, () => undefined);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={debt ? tr('تعديل الدين') : tr('دين جديد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={pending} onClick={submit}>
            {debt ? tr('احفظ') : tr('ضيف الدين')}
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
        {debt ? (
          <p className="text-body text-ink-600">
            {tr(DIRECTION_LABEL[debt.direction])} · {debt.person.name}
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <Segmented
                label={tr('النوع')}
                value={state.direction}
                onChange={(direction) => {
                  set('direction', direction);
                }}
                options={DIRECTIONS}
              />
              <p className="text-caption text-ink-600">{tr(DIRECTION_HINT[state.direction])}</p>
            </div>
            <PersonCombobox
              label={tr('الشخص')}
              people={known}
              name={state.personName}
              personId={state.personId}
              error={errors.person}
              onChange={({ personId, name }) => {
                setState((current) => ({ ...current, personId, personName: name }));
                setErrors((current) => ({ ...current, person: undefined }));
              }}
            />
          </>
        )}
        <Input
          label={tr('المبلغ')}
          inputMode="decimal"
          placeholder="0"
          addon={currencyLabel(debt?.currency ?? account?.currency ?? 'EGP')}
          value={state.amount}
          error={errors.amount}
          onChange={(event) => {
            set('amount', event.target.value);
          }}
        />
        {!debt && (
          <Select
            label={tr('الحساب')}
            value={state.accountId}
            hint={
              state.direction === 'LENT'
                ? tr('الحساب اللي الفلوس خرجت منه. العملة بتتبع الحساب.')
                : tr('الحساب اللي الفلوس دخلت عليه. العملة بتتبع الحساب.')
            }
            options={[
              { value: '', label: tr('من غير حساب') },
              ...(accounts.data?.accounts ?? []).map((entry) => ({
                value: entry.id,
                label: entry.name,
              })),
            ]}
            onChange={(event) => {
              set('accountId', event.target.value);
            }}
          />
        )}
        <Input
          label={tr('العنوان')}
          placeholder={tr('اختياري، مثلاً: إيجار الشهر')}
          value={state.title}
          maxLength={60}
          onChange={(event) => {
            set('title', event.target.value);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <DayField
            label={tr('ميعاد السداد')}
            value={state.dueDate}
            error={errors.dueDate}
            onChange={(value) => {
              set('dueDate', value);
            }}
          />
          <Input
            label={tr('المجموعة')}
            placeholder={tr('اختياري، مثلاً: الشغل')}
            list="debt-groups"
            value={state.groupName}
            maxLength={40}
            onChange={(event) => {
              set('groupName', event.target.value);
            }}
          />
          <datalist id="debt-groups">
            {(groups.data?.groups ?? []).map((group) => (
              <option key={group.name} value={group.name} />
            ))}
          </datalist>
        </div>
        <Input
          label={tr('ملاحظة')}
          placeholder={tr('اختياري')}
          value={state.note}
          maxLength={280}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        <label className="flex items-center gap-3 text-body">
          <input
            type="checkbox"
            className="size-5 accent-brand-500"
            checked={state.includeInNetWorth}
            onChange={(event) => {
              set('includeInNetWorth', event.target.checked);
            }}
          />
          {tr('احسبه في صافي ثروتي')}
        </label>
        <MutationError error={createPerson.error ?? create.error ?? update.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
