import { useTranslation } from '@/lib/i18n/useTranslation';
import type { Locale } from '@/lib/i18n/translations';
import { Input, Select } from '@/components/ui/Field';
import { useTransferFee } from '@/features/finance/hooks';
import { ACCOUNT_ICONS } from '@/features/finance/icon-maps';
import { currencyLabel } from '@/features/finance/labels';
import { useBalancesHidden } from '@/features/settings/preferences';
import type { Account, TransferFee } from '@/lib/api/client';
import { formatAmount, formatPercent, toPoundsText } from '@/lib/format';
import { DateField } from './DateField';
import type { TransactionForm } from './use-transaction-form';

const BASIS_POINTS_PER_PERCENT = 100;

const option = (account: Account, hidden: boolean) => ({
  value: account.id,
  label: `${account.name} · ${hidden ? '••••' : formatAmount(account.balance)} ${currencyLabel(account.currency)}`,
});

/** "إنستاباي بياخد 0.1% (من 0.5 لحد 20 ج.م): 5 ج.م على المبلغ ده." */
function feeNote(quote: TransferFee, locale: Locale) {
  const rate =
    quote.rateBasisPoints === null
      ? ''
      : ` ${formatPercent(quote.rateBasisPoints / BASIS_POINTS_PER_PERCENT)}`;
  if (locale === 'en') {
    const bounds =
      quote.minFee !== null && quote.maxFee !== null
        ? ` (from ${toPoundsText(quote.minFee)} to ${toPoundsText(quote.maxFee)} EGP)`
        : '';
    return `InstaPay charges${rate}${bounds}: ${toPoundsText(quote.fee)} EGP for this amount.`;
  }
  const bounds =
    quote.minFee !== null && quote.maxFee !== null
      ? ` (من ${toPoundsText(quote.minFee)} لحد ${toPoundsText(quote.maxFee)} ج.م)`
      : '';
  return `إنستاباي بياخد${rate}${bounds}: ${toPoundsText(quote.fee)} ج.م على المبلغ ده.`;
}

const CHOOSE = { value: '', label: 'اختار حساب' };

export function AccountFields({ form }: { form: TransactionForm }) {
  const { t: translateCopy } = useTranslation();
  const hidden = useBalancesHidden();
  const { state, set, errors, accounts, accountId, from, wordsOnly } = form;
  const Icon = ACCOUNT_ICONS[from?.kind ?? 'CASH'];
  const transfer = state.type === 'TRANSFER';
  return (
    <div className="grid sm:grid-cols-2 sm:gap-3">
      {!wordsOnly && (
        <Select
          label={state.type === 'INCOME' ? translateCopy('على حساب') : translateCopy('من حساب')}
          icon={<Icon aria-hidden />}
          addon={currencyLabel(from?.currency ?? 'EGP')}
          value={accountId}
          error={errors.accountId}
          options={[
            ...(accountId ? [] : [CHOOSE]),
            ...accounts.map((account) => option(account, hidden)),
          ]}
          onChange={(event) => {
            set('accountId', event.target.value);
          }}
        />
      )}
      {!wordsOnly && transfer && (
        <Select
          label={translateCopy('إلى حساب')}
          value={state.toAccountId}
          error={errors.toAccountId}
          options={[
            CHOOSE,
            ...accounts
              .filter((item) => item.id !== accountId)
              .map((account) => option(account, hidden)),
          ]}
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
  const { t: translateCopy, locale } = useTranslation();
  const hidden = useBalancesHidden();
  const { state, set, errors, accountId, amount, needsToAmount, to, from } = form;
  const quote = useTransferFee(accountId, amount).data;
  const suggested = quote?.rule === 'INSTAPAY' ? quote.fee : 0;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Input
          label={translateCopy('رسوم التحويل')}
          inputMode="decimal"
          placeholder="0"
          value={state.fee}
          error={errors.fee}
          onChange={(event) => {
            set('fee', event.target.value);
          }}
        />
        {quote && suggested > 0 && (
          <p className="text-caption text-ink-600">
            {feeNote(quote, locale)}{' '}
            {state.fee === '' && (
              <button
                type="button"
                className="font-semibold text-brand-600"
                onClick={() => {
                  set('fee', toPoundsText(suggested));
                }}
              >
                {translateCopy('استخدم رسوم إنستاباي')}
              </button>
            )}
          </p>
        )}
        {quote && (
          <p className="text-caption text-ink-600" data-testid="balance-after">
            {translateCopy('فاضل بعد التحويل')}{' '}
            <span className="tabular text-body-strong text-ink-900">
              {hidden ? '••••' : formatAmount(quote.balanceAfter)}{' '}
              {currencyLabel(from?.currency ?? 'EGP')}
            </span>
          </p>
        )}
      </div>
      {needsToAmount && to && (
        <Input
          label={translateCopy('المبلغ اللي وصل')}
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
