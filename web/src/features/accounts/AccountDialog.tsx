import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { chipClass } from '@/components/ui/chip-style';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useCreateAccount, useInstitutions, useUpdateAccount } from '@/features/finance/hooks';
import { ACCOUNT_KINDS, ACCOUNT_KIND_LABEL } from '@/features/finance/labels';
import { messageFor, type Account } from '@/lib/api/client';
import { ACCOUNT_ICONS } from '@/features/finance/icon-maps';
import {
  CURRENCIES,
  initialAccountState,
  institutionsFor,
  toAccountBody,
  validateAccount,
  type AccountFormErrors,
  type AccountFormState,
  type InstitutionCode,
} from './account-form';

interface AccountDialogProps {
  open: boolean;
  account?: Account;
  onClose: () => void;
  onSaved?: (account: Account) => void;
}

export function AccountDialog({ open, account, onClose, onSaved }: AccountDialogProps) {
  const { t: tr } = useTranslation();
  const institutions = useInstitutions();
  const create = useCreateAccount();
  const update = useUpdateAccount();
  const mutation = account ? update : create;
  const [state, setState] = useState<AccountFormState>(() => initialAccountState(account));
  const [errors, setErrors] = useState<AccountFormErrors>({});
  const choices = institutionsFor(state.kind, institutions.data?.institutions ?? []);

  const set = <K extends keyof AccountFormState>(key: K, value: AccountFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const pickInstitution = (code: InstitutionCode | '') => {
    const found = choices.find((institution) => institution.code === code);
    setState((current) => ({
      ...current,
      institution: code,
      name: current.name.trim() === '' && found ? found.name : current.name,
      currency: found?.currency ?? current.currency,
    }));
  };

  const submit = () => {
    const found = validateAccount(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = toAccountBody(state);
    const done = {
      onSuccess: (saved: Account) => {
        onSaved?.(saved);
        onClose();
      },
    };
    if (account) {
      const changes: Partial<typeof body> = { ...body };
      delete changes.currency;
      update.mutate({ id: account.id, body: changes }, done);
    } else {
      create.mutate(body, done);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={account ? tr('تعديل الحساب') : tr('حساب جديد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {account ? tr('احفظ') : tr('ضيف الحساب')}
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
        <fieldset>
          <legend className="mb-3 text-body-strong">{tr('نوع الحساب')}</legend>
          <div role="radiogroup" aria-label={tr('نوع الحساب')} className="flex flex-wrap gap-2">
            {ACCOUNT_KINDS.map((kind) => {
              const Icon = ACCOUNT_ICONS[kind];
              const active = state.kind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setState((current) => ({ ...current, kind, institution: '' }));
                  }}
                  className={chipClass(active)}
                >
                  <Icon className="size-4" aria-hidden />
                  {tr(ACCOUNT_KIND_LABEL[kind])}
                </button>
              );
            })}
          </div>
        </fieldset>

        {choices.length > 0 && (
          <Select
            label={state.kind === 'WALLET' ? tr('المحفظة') : tr('البنك')}
            value={state.institution}
            options={[
              { value: '', label: tr('اختار (اختياري)') },
              ...choices.map((institution) => ({
                value: institution.code,
                label: institution.name,
              })),
            ]}
            onChange={(event) => {
              pickInstitution(event.target.value as InstitutionCode | '');
            }}
          />
        )}

        <Input
          label={tr('اسم الحساب')}
          placeholder={tr('مثلاً: حساب المرتب')}
          value={state.name}
          error={errors.name}
          maxLength={40}
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={account ? tr('الرصيد الافتتاحي') : tr('الرصيد دلوقتي')}
            inputMode="decimal"
            placeholder="0"
            hint={state.kind === 'CREDIT_CARD' ? tr('لو عليك فلوس اكتبها بالسالب.') : undefined}
            value={state.openingBalance}
            error={errors.openingBalance}
            onChange={(event) => {
              set('openingBalance', event.target.value);
            }}
          />
          <Select
            label={tr('العملة')}
            value={state.currency}
            disabled={Boolean(account)}
            options={CURRENCIES.map((code) => ({ value: code, label: code }))}
            onChange={(event) => {
              set('currency', event.target.value);
            }}
          />
        </div>

        {state.kind !== 'CASH' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr('آخر 4 أرقام')}
              inputMode="numeric"
              placeholder={tr('اختياري')}
              maxLength={4}
              dir="ltr"
              value={state.last4}
              error={errors.last4}
              onChange={(event) => {
                set('last4', event.target.value.replace(/\D/g, ''));
              }}
            />
            {state.kind === 'CREDIT_CARD' && (
              <Input
                label={tr('الحد الائتماني')}
                inputMode="decimal"
                value={state.creditLimit}
                error={errors.creditLimit}
                onChange={(event) => {
                  set('creditLimit', event.target.value);
                }}
              />
            )}
          </div>
        )}

        {state.kind === 'CREDIT_CARD' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label={tr('يوم كشف الحساب')}
              inputMode="numeric"
              placeholder="1 - 28"
              value={state.statementDay}
              error={errors.statementDay}
              onChange={(event) => {
                set('statementDay', event.target.value);
              }}
            />
            <Input
              label={tr('يوم السداد')}
              inputMode="numeric"
              placeholder="1 - 28"
              value={state.dueDay}
              error={errors.dueDay}
              onChange={(event) => {
                set('dueDay', event.target.value);
              }}
            />
            <Input
              label={tr('الحد الأدنى للسداد')}
              inputMode="numeric"
              placeholder="5"
              addon="%"
              value={state.minPaymentPercent}
              error={errors.minPaymentPercent}
              onChange={(event) => {
                set('minPaymentPercent', event.target.value);
              }}
            />
          </div>
        )}

        <label className="flex items-center gap-3 text-body">
          <input
            type="checkbox"
            className="size-5 accent-brand-500"
            checked={state.excludeFromTotal}
            onChange={(event) => {
              set('excludeFromTotal', event.target.checked);
            }}
          />
          {tr('متحسبوش في إجمالي فلوسي')}
        </label>
        <ErrorNote message={mutation.error ? messageFor(mutation.error) : null} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
