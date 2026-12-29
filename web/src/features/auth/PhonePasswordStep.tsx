import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { passwordLogin, registerWithPhone } from './auth-methods-api';
import { useCompleteSignIn } from './use-complete-sign-in';

const MIN_PASSWORD_LENGTH = 10;

/** Phone sign-in while SMS codes are off: the number and a password, to sign in or to create the account. */
export function PhonePasswordStep({ newAccounts = true }: { newAccounts?: boolean }) {
  const { t } = useTranslation();
  const complete = useCompleteSignIn();
  const [creating, setCreating] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const submit = useMutation({
    mutationFn: async () =>
      complete(
        creating
          ? await registerWithPhone(phone.trim(), password)
          : await passwordLogin({ identifier: phone.trim(), password }),
      ),
  });
  const ready =
    phone.trim().length >= 10 &&
    (creating ? password.length >= MIN_PASSWORD_LENGTH : password.length > 0);

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate();
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {newAccounts && (
        <div role="group" className="grid grid-cols-2 gap-1 rounded-field bg-bg-soft p-1">
          {[false, true].map((mode) => (
            <button
              key={String(mode)}
              type="button"
              aria-pressed={creating === mode}
              onClick={() => {
                setCreating(mode);
                submit.reset();
              }}
              className={`h-10 rounded-field text-body-strong ${creating === mode ? 'bg-bg-surface text-ink-900' : 'text-ink-600'}`}
            >
              {t(mode ? 'حساب جديد' : 'عندي حساب')}
            </button>
          ))}
        </div>
      )}
      <Input
        label={t('رقم الموبايل')}
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="username"
        placeholder="010 1234 5678"
        icon={
          <span dir="ltr" className="text-caption-medium text-ink-600">
            +20
          </span>
        }
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        required
      />
      <Input
        label={t('كلمة المرور')}
        type="password"
        autoComplete={creating ? 'new-password' : 'current-password'}
        hint={creating ? t('10 حروف أو أرقام على الأقل.') : undefined}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <ErrorNote message={submit.error ? t(messageFor(submit.error)) : null} />
      <Button
        type="submit"
        variant="brand"
        size="lg"
        block
        loading={submit.isPending}
        disabled={!ready || submit.isPending}
      >
        {t(creating ? 'اعمل الحساب' : 'ادخل')}
      </Button>
    </form>
  );
}
