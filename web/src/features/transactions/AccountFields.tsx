import { Input, Select } from '@/components/ui/Field';
import { useTransferFee } from '@/features/finance/hooks';
import { ACCOUNT_ICONS } from '@/features/finance/icon-maps';
import { currencyLabel } from '@/features/finance/labels';
import type { Account } from '@/lib/api/client';
import { formatAmount, toPoundsText } from '@/lib/format';
import { DateField } from './DateField';
import type { TransactionForm } from './use-transaction-form';

const option = (account: Account) => ({
  value: account.id,
  label: `${account.name} · ${formatAmount(account.balance)} ${currencyLabel(account.currency)}`,
});

const CHOOSE = { value: '', label: 'اختار حساب' };

export function AccountFields({ form }: { form: TransactionForm }) {
  const { state, set, errors, accounts, accountId, from, wordsOnly } = form;
  const Icon = ACCOUNT_ICONS[from?.kind ?? 'CASH'];
  const transfer = state.type === 'TRANSFER';
  return (
    <div className="grid sm:grid-cols-2 sm:gap-3">
      {!wordsOnly && (
        <Select
          label={state.type === 'INCOME' ? 'على حساب' : 'من حساب'}
          icon={<Icon aria-hidden />}
          addon={currencyLabel(from?.currency ?? 'EGP')}
          value={accountId}
          error={errors.accountId}
          options={[...(accountId ? [] : [CHOOSE]), ...accounts.map(option)]}
          onChange={(event) => {
            set('accountId', event.target.value);
          }}
        />
      )}
      {!wordsOnly && transfer && (
        <Select
          label="إلى حساب"
          value={state.toAccountId}
          error={errors.toAccountId}
          options={[CHOOSE, ...accounts.filter((item) => item.id !== accountId).map(option)]}
          onChange={(event) => {
            set('toAccountId', event.target.value);
          }}
        />
      )}
      {transfer && !wordsOnly && <TransferFields form={form} />}
      <DateField
        value={state.occurredAt}
        onChange={(value) => {
          set('occurredAt', value);
        }}
      />
    </div>
  );
}

function TransferFields({ form }: { form: TransactionForm }) {
  const { state, set, errors, accountId, amount, needsToAmount, to } = form;
  const fee = useTransferFee(accountId, amount);
  const suggested = fee.data?.rule === 'INSTAPAY' ? fee.data.fee : 0;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Input
          label="رسوم التحويل"
          inputMode="decimal"
          placeholder="0"
          value={state.fee}
          error={errors.fee}
          onChange={(event) => {
            set('fee', event.target.value);
          }}
        />
        {suggested > 0 && (
          <p className="text-caption text-ink-600">
            إنستاباي بياخد {toPoundsText(suggested)} ج.م على المبلغ ده.{' '}
            {state.fee === '' && (
              <button
                type="button"
                className="font-semibold text-brand-600"
                onClick={() => {
                  set('fee', toPoundsText(suggested));
                }}
              >
                استخدم رسوم إنستاباي
              </button>
            )}
          </p>
        )}
      </div>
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
    </>
  );
}
