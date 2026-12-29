import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useAccounts } from '@/features/finance/hooks';
import { MutationError } from '@/features/finance/MutationError';
import type { Goal } from '@/lib/api/client';
import { toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import {
  initialContribution,
  toContributionBody,
  validateContribution,
  type ContributionFormState,
} from './goal-form';
import { useAddContribution } from './hooks';

export type ContributionType = 'DEPOSIT' | 'WITHDRAWAL';

interface Props {
  goal: Goal;
  type: ContributionType;
  onClose: () => void;
}

export function ContributionDialog({ goal, type, onClose }: Props) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const add = useAddContribution();
  const deposit = type === 'DEPOSIT';
  const [state, setState] = useState<ContributionFormState>(() =>
    initialContribution(
      deposit && goal.monthlyContribution > 0 ? toPoundsText(goal.monthlyContribution) : '',
    ),
  );
  const [error, setError] = useState<string | undefined>();

  const set = <K extends keyof ContributionFormState>(key: K, value: ContributionFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    if (key === 'amount') setError(undefined);
  };

  const submit = () => {
    const found = validateContribution(state);
    setError(found);
    if (found) return;
    add.mutate({ id: goal.id, body: toContributionBody(type, state) }, { onSuccess: onClose });
  };

  const options = [
    { value: '', label: tr('من غير حساب') },
    ...(accounts.data?.accounts ?? []).map((account) => ({
      value: account.id,
      label: account.name,
    })),
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        deposit
          ? say(`ضيف فلوس لـ ${goal.name}`, `Add money to ${goal.name}`)
          : say(`اسحب من ${goal.name}`, `Withdraw from ${goal.name}`)
      }
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={add.isPending} onClick={submit}>
            {deposit ? tr('ضيف') : tr('اسحب')}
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
        <MutationError error={add.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
