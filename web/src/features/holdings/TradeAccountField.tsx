import { useState } from 'react';
import { withRecordedAccount } from '@/features/finance/recorded-account';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Select } from '@/components/ui/Field';
import { useMe } from '@/features/auth/session-hooks';
import { useAccounts } from '@/features/finance/hooks';

/** Linking is optional and only EGP accounts can fund these trades. */
export function TradeAccountField({
  value,
  onChange,
  selling = false,
}: {
  value: string;
  onChange: (id: string) => void;
  selling?: boolean;
}) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts(true);
  const me = useMe();
  const profileIsEgp = me.data?.user.currency === 'EGP';
  const [recorded] = useState(value);
  const all = accounts.data?.accounts ?? [];
  const eligible = all.filter(
    (account) => profileIsEgp && account.currency === 'EGP' && !account.archived,
  );
  return (
    <Select
      label={
        selling ? tr('الحساب اللي هيدخله المبلغ (اختياري)') : tr('الحساب اللي دفعت منه (اختياري)')
      }
      value={value}
      disabled={accounts.isPending || accounts.isError || !profileIsEgp}
      options={[
        { value: '', label: tr('تسجيل الأصل بس من غير تحريك حساب') },
        ...withRecordedAccount(
          eligible,
          all.find((account) => account.id === recorded),
        ),
      ]}
      hint={
        accounts.isError
          ? tr('تعذر تحميل الحسابات.')
          : me.data && !profileIsEgp
            ? tr('ربط الحساب متاح لما تكون عملة ملفك الجنيه المصري.')
            : tr('لو اخترت حساب بالجنيه، رصيده هيتغير بالمبلغ.')
      }
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
}
