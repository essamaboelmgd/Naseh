import { useState, type ReactNode } from 'react';
import { Select } from '@/components/ui/Field';
import { currencyLabel } from '@/features/finance/labels';
import { useBalancesHidden } from '@/features/settings/preferences';
import type { PaymentMethod } from '@/features/accounts/account-management-api';
import type { Account } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface Props {
  label: string;
  accounts: Account[];
  methods: PaymentMethod[];
  value: string;
  onChange: (accountId: string) => void;
  icon?: ReactNode;
  addon?: ReactNode;
  error?: string | undefined;
}

/** Payment methods are display choices for their linked account. */
export function LinkedAccountSelect({
  label,
  accounts,
  methods,
  value,
  onChange,
  icon,
  addon,
  error,
}: Props) {
  const { t } = useTranslation();
  const hidden = useBalancesHidden();
  const [selectedMethod, setSelectedMethod] = useState('');
  const eligible = methods.filter((method) =>
    accounts.some((account) => account.id === method.accountId),
  );
  const selected = eligible.find(
    (method) => method.id === selectedMethod && method.accountId === value,
  );
  return (
    <Select
      label={label}
      icon={icon}
      addon={addon}
      error={error}
      value={selected ? `method:${selected.id}` : value}
      options={[
        ...(!value ? [{ value: '', label: t('اختار حساب') }] : []),
        ...accounts.map((account) => ({
          value: account.id,
          label: `${account.name}${account.archived ? ` (${t('مؤرشف')})` : ''} · ${hidden ? '••••' : formatAmount(account.balance)} ${currencyLabel(account.currency)}`,
        })),
      ]}
      groups={[
        {
          label: t('وسائل الدفع المرتبطة'),
          options: eligible.map((method) => ({
            value: `method:${method.id}`,
            label: `${method.name} · ${accounts.find((account) => account.id === method.accountId)?.name ?? ''}`,
          })),
        },
      ]}
      onChange={(event) => {
        const choice = event.target.value;
        const method = eligible.find((item) => `method:${item.id}` === choice);
        setSelectedMethod(method?.id ?? '');
        onChange(method?.accountId ?? choice);
      }}
    />
  );
}
