import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useAccounts } from '@/features/finance/hooks';
import { withRecordedAccount } from '@/features/finance/recorded-account';
import { MutationError } from '@/features/finance/MutationError';
import type { Goal, GoalContribution, UpdateGoalContribution } from '@/lib/api/client';
import { toDateKey } from '@/lib/date-key';
import { ErrorNote } from '@/components/ui/Alert';
import { correctionError } from '@/features/finance/correction-error';
import { toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import {
  initialContribution,
  toContributionBody,
  validateContribution,
  type ContributionFormState,
} from './goal-form';
import { useAddContribution, useUpdateContribution } from './hooks';

export type ContributionType = 'DEPOSIT' | 'WITHDRAWAL';

interface Props {
  goal: Goal;
  type: ContributionType;
  onClose: () => void;
  contribution?: GoalContribution;
}

export function ContributionDialog({ goal, type, onClose, contribution }: Props) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const add = useAddContribution();
  const update = useUpdateContribution();
  const deposit = type === 'DEPOSIT';
  const [state, setState] = useState<ContributionFormState>(() =>
    contribution
      ? {
          amount: toPoundsText(contribution.amount),
          accountId: contribution.account?.id ?? '',
          note: contribution.note ?? '',
          day: toDateKey(new Date(contribution.occurredAt)),
        }
      : initialContribution(
          deposit && goal.monthlyContribution > 0 ? toPoundsText(goal.monthlyContribution) : '',
        ),
  );
  const [error, setError] = useState<string | undefined>();

  const set = <K extends keyof ContributionFormState>(key: K, value: ContributionFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    if (key === 'amount') setError(undefined);
  };

  const submit = () => {
    if (add.isPending || update.isPending) return;
    const found = validateContribution(state);
    setError(found);
    if (found) return;
    if (contribution) {
      const body: UpdateGoalContribution = {};
      const amount = toContributionBody(type, state).amount;
      if (amount !== contribution.amount) body.amount = amount;
      if ((state.accountId || null) !== (contribution.account?.id ?? null))
        body.accountId = state.accountId || null;
      if ((state.note.trim() || null) !== contribution.note) body.note = state.note.trim() || null;
      if (state.day !== toDateKey(new Date(contribution.occurredAt)))
        body.occurredAt = new Date(`${state.day}T12:00:00`).toISOString();
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      update.mutate({ id: goal.id, contributionId: contribution.id, body }, { onSuccess: onClose });
    } else
      add.mutate({ id: goal.id, body: toContributionBody(type, state) }, { onSuccess: onClose });
  };

  const options = [
    { value: '', label: tr('من غير حساب') },
    ...withRecordedAccount(accounts.data?.accounts ?? [], contribution?.account),
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        contribution
          ? tr('تعديل الحركة')
          : deposit
            ? say(`ضيف فلوس لـ ${goal.name}`, `Add money to ${goal.name}`)
            : say(`اسحب من ${goal.name}`, `Withdraw from ${goal.name}`)
      }
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={add.isPending || update.isPending} onClick={submit}>
            {contribution ? tr('احفظ التعديل') : deposit ? tr('ضيف') : tr('اسحب')}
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
          label={tr('المبلغ')}
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
          value={state.amount}
          error={error}
          onChange={(event) => {
            set('amount', event.target.value);
          }}
        />
        <Select
          label={deposit ? tr('من حساب') : tr('على حساب')}
          hint={tr('الرصيد مش بيتحرك، ده تسجيل لفلوس الهدف بس.')}
          options={options}
          value={state.accountId}
          onChange={(event) => {
            set('accountId', event.target.value);
          }}
        />
        <DayField
          label={tr('التاريخ')}
          value={state.day}
          onChange={(value) => {
            set('day', value);
          }}
        />
        <Input
          label={tr('ملاحظة (اختياري)')}
          value={state.note}
          maxLength={80}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        <MutationError error={add.error} explain={correctionError} />
        {update.error && <ErrorNote message={correctionError(update.error)} />}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
