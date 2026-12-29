import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { isEgyptianMobile, isEmail } from '@/lib/contact-validation';
import { ApiError, messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { passwordLogin, registerWithPassword } from './auth-methods-api';
import { FactorPrompt } from './FactorPrompt';
import { useCompleteSignIn } from './use-complete-sign-in';

const MIN_IDENTIFIER_LENGTH = 6;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 128;

const needsFactor = (error: unknown) => error instanceof ApiError && error.code === 'TOTP_REQUIRED';

function SignInForm() {
  const { t } = useTranslation();
  const complete = useCompleteSignIn();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const credentials = { identifier: identifier.trim(), password };
  const login = useMutation({
    mutationFn: async () => complete(await passwordLogin(credentials)),
  });

  if (needsFactor(login.error))
    return (
      <FactorPrompt
        onBack={() => login.reset()}
        onSubmit={async (totp) => complete(await passwordLogin({ ...credentials, totp }))}
      />
    );

  return (
    <form
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        login.mutate();
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <Input
        label={t('رقم الموبايل أو الإيميل')}
        name="username"
        dir="ltr"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={MAX_EMAIL_LENGTH}
        value={identifier}
        onChange={(event) => setIdentifier(event.target.value)}
        required
      />
      <PasswordInput
        label={t('كلمة المرور')}
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <ErrorNote message={login.error ? t(messageFor(login.error)) : null} />
      <Button
        type="submit"
        variant="brand"
        size="lg"
        block
        loading={login.isPending}
        disabled={
          credentials.identifier.length < MIN_IDENTIFIER_LENGTH || !password || login.isPending
        }
      >
        {t('ادخل')}
      </Button>
    </form>
  );
}

function CreateAccountForm() {
  const { t } = useTranslation();
  const complete = useCompleteSignIn();
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const register = useMutation({
    mutationFn: async () =>
      complete(await registerWithPassword({ phone: phone.trim(), email: email.trim(), password })),
  });
  const phoneOk = isEgyptianMobile(phone);
  const emailOk = isEmail(email);
  const passwordOk = password.length >= MIN_PASSWORD_LENGTH;
  const problem = (ok: boolean, message: string) => (checked && !ok ? t(message) : undefined);

  return (
    <form
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        setChecked(true);
        if (phoneOk && emailOk && passwordOk) register.mutate();
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <Input
        label={t('رقم الموبايل')}
        name="phone"
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="tel-national"
        placeholder="010 1234 5678"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        error={problem(
          phoneOk,
          t('اكتب رقم موبايل مصري صحيح: 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.'),
        )}
        required
      />
      <Input
        label={t('الإيميل')}
        name="email"
        type="email"
        inputMode="email"
        dir="ltr"
        autoComplete="email"
        placeholder="name@gmail.com"
        maxLength={MAX_EMAIL_LENGTH}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={problem(emailOk, t('اكتب إيميل صحيح، زي name@gmail.com.'))}
        required
      />
      <PasswordInput
        label={t('كلمة المرور')}
        name="new-password"
        autoComplete="new-password"
        maxLength={MAX_PASSWORD_LENGTH}
        hint={t('10 حروف أو أرقام على الأقل.')}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={problem(passwordOk, t('10 حروف أو أرقام على الأقل.'))}
        required
      />
      <ErrorNote message={register.error ? t(messageFor(register.error)) : null} />
      <Button type="submit" variant="brand" size="lg" block loading={register.isPending}>
        {t('اعمل الحساب')}
      </Button>
    </form>
  );
}

/** Sign-in by phone or email with a password, and sign-up with all three while SMS codes are off. */
export function PhonePasswordStep({ newAccounts = true }: { newAccounts?: boolean }) {
  const { t } = useTranslation();
  const [creating, setCreating] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      {newAccounts && (
        <div role="group" className="grid grid-cols-2 gap-1 rounded-field bg-bg-soft p-1">
          {[false, true].map((mode) => (
            <button
              key={String(mode)}
              type="button"
              aria-pressed={creating === mode}
              onClick={() => setCreating(mode)}
              className={`h-10 rounded-field text-body-strong ${creating === mode ? 'bg-bg-surface text-ink-900' : 'text-ink-600'}`}
            >
              {t(mode ? 'حساب جديد' : 'عندي حساب')}
            </button>
          ))}
        </div>
      )}
      {creating ? <CreateAccountForm /> : <SignInForm />}
    </div>
  );
}
