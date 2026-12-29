import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/ui/CodeInput';
import { Input } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { ApiError, messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { passwordLogin, requestEmailCode, verifyEmailCode } from './auth-methods-api';
import { useCompleteSignIn } from './use-complete-sign-in';

export type CredentialMethod = 'password' | 'email';

export function CredentialsStep({
  method,
  onBack,
}: {
  method: CredentialMethod;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const complete = useCompleteSignIn();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [factor, setFactor] = useState('');
  const [sent, setSent] = useState(false);
  const login = useMutation({
    mutationFn: async () =>
      complete(
        await passwordLogin({
          identifier: identifier.trim(),
          password,
          ...(needsTotp ? { totp: code } : {}),
        }),
      ),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'TOTP_REQUIRED') {
        setNeedsTotp(true);
        setCode('');
      }
    },
  });
  const request = useMutation({
    mutationFn: () => requestEmailCode(identifier.trim()),
    onSuccess: () => {
      setSent(true);
      setCode('');
      verify.reset();
    },
  });
  const verify = useMutation({
    mutationFn: async () =>
      complete(await verifyEmailCode(identifier.trim(), code, factor || undefined)),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'TOTP_REQUIRED') setNeedsTotp(true);
    },
  });
  const totpRequired = login.error instanceof ApiError && login.error.code === 'TOTP_REQUIRED';
  const emailTotpRequired =
    verify.error instanceof ApiError && verify.error.code === 'TOTP_REQUIRED';
  const error =
    method === 'password'
      ? totpRequired
        ? null
        : login.error
      : emailTotpRequired
        ? null
        : (verify.error ?? request.error);
  const pending = login.isPending || request.isPending || verify.isPending;
  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={onBack}
        className="self-start text-caption-medium text-ink-600 hover:text-ink-900"
      >
        {t('رجوع')}
      </button>
      <h1 className="text-h1">
        {t(method === 'password' ? 'الدخول بكلمة المرور' : 'الدخول بالإيميل')}
      </h1>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (method === 'password') login.mutate();
          else if (sent) verify.mutate();
          else request.mutate();
        }}
      >
        {!sent && !needsTotp && (
          <Input
            label={t(method === 'password' ? 'الإيميل أو رقم الموبايل' : 'الإيميل')}
            type={method === 'email' ? 'email' : 'text'}
            autoComplete="username"
            dir="ltr"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            required
          />
        )}
        {method === 'password' && !needsTotp && (
          <PasswordInput
            label={t('كلمة المرور')}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        )}
        {method === 'email' && needsTotp ? (
          <Input
            label={t('كود التحقق أو الاسترداد')}
            dir="ltr"
            autoComplete="one-time-code"
            value={factor}
            onChange={(event) => setFactor(event.target.value)}
          />
        ) : needsTotp && recovery ? (
          <Input
            label={t('كود الاسترداد')}
            dir="ltr"
            value={code}
            autoComplete="one-time-code"
            onChange={(event) => setCode(event.target.value)}
          />
        ) : (
          (needsTotp || sent) && (
            <CodeInput
              label={t(needsTotp ? 'كود التحقق بخطوتين' : 'كود الدخول')}
              value={code}
              onChange={setCode}
              disabled={pending}
            />
          )
        )}
        {sent && (
          <p className="text-body text-ink-600">
            {t('اكتب الكود اللي وصلك على الإيميل.')} <bdi>{identifier}</bdi>
          </p>
        )}
        <ErrorNote message={error ? t(messageFor(error)) : null} />
        <Button
          type="submit"
          block
          size="lg"
          loading={pending}
          disabled={
            pending ||
            (method === 'email' && needsTotp
              ? !/^(\d{6}|[a-fA-F0-9]{16})$/.test(factor.trim())
              : needsTotp && recovery
                ? code.trim().length !== 16
                : needsTotp || sent
                  ? code.length !== 6
                  : !identifier.trim() || (method === 'password' && !password))
          }
        >
          {t(method === 'email' && !sent ? 'ابعت الكود' : 'ادخل')}
        </Button>
      </form>
      {sent && (
        <Button variant="secondary" disabled={pending} onClick={() => request.mutate()}>
          {t('ابعت كود جديد')}
        </Button>
      )}
      {method === 'password' && needsTotp && (
        <button
          type="button"
          className="self-start text-caption-medium text-brand-600"
          onClick={() => {
            setRecovery(!recovery);
            setCode('');
          }}
        >
          {t(recovery ? 'استخدم تطبيق التحقق' : 'استخدم كود الاسترداد')}
        </button>
      )}
      {(sent || needsTotp) && (
        <button
          type="button"
          className="self-start text-caption-medium text-brand-600"
          onClick={() => {
            setSent(false);
            setNeedsTotp(false);
            setRecovery(false);
            setCode('');
            setFactor('');
            login.reset();
            verify.reset();
            request.reset();
          }}
        >
          {t('غيّر بيانات الدخول')}
        </button>
      )}
    </div>
  );
}
