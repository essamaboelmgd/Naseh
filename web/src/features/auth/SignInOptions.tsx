import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Dialog } from '@/components/ui/Dialog';
import { ApiError, messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { googleLogin, type SignInMethods } from './auth-methods-api';
import type { CredentialMethod } from './CredentialsStep';
import { FactorPrompt } from './FactorPrompt';
import { googleSignInEnabled } from './google-config';
import { GoogleButton } from './GoogleButton';
import { useCompleteSignIn } from './use-complete-sign-in';

function GoogleSignIn() {
  const { t } = useTranslation();
  const complete = useCompleteSignIn();
  const [factorToken, setFactorToken] = useState<string | null>(null);
  const google = useMutation({
    mutationFn: async (idToken: string) => complete(await googleLogin({ idToken })),
    onError: (error, idToken) => {
      if (error instanceof ApiError && error.code === 'TOTP_REQUIRED') setFactorToken(idToken);
    },
  });
  const close = () => {
    setFactorToken(null);
    google.reset();
  };
  return (
    <>
      <GoogleButton onCredential={(idToken) => google.mutate(idToken)} />
      <ErrorNote message={google.error && !factorToken ? t(messageFor(google.error)) : null} />
      {factorToken && (
        <Dialog open title={t('كود التحقق بخطوتين')} onClose={close}>
          <FactorPrompt
            onBack={close}
            onSubmit={async (totp) => complete(await googleLogin({ idToken: factorToken, totp }))}
          />
        </Dialog>
      )}
    </>
  );
}

/** The quick ways in. One that is not set up on the server or in this build is not shown at all. */
export function SignInOptions({
  methods,
  passwordShown,
  onMethod,
}: {
  methods: SignInMethods | undefined;
  /** The main form already asks for a password, so a second way to it would only confuse. */
  passwordShown: boolean;
  onMethod: (method: CredentialMethod) => void;
}) {
  const { t } = useTranslation();
  const google = googleSignInEnabled && methods?.google === true;
  const email = methods?.email === true;
  if (!google && !email && passwordShown) return null;

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <div className="flex items-center gap-3.5 text-caption-medium text-ink-600">
        <span className="h-px flex-1 bg-line-default" />
        {t('أو')}
        <span className="h-px flex-1 bg-line-default" />
      </div>
      {google && <GoogleSignIn />}
      {email && (
        <button
          type="button"
          onClick={() => onMethod('email')}
          className="flex h-[52px] items-center justify-center gap-2 rounded-field bg-brand-50 text-body-strong text-brand-600 hover:bg-brand-50/70"
        >
          <Mail className="size-[18px]" aria-hidden />
          {t('كمّل بالإيميل')}
        </button>
      )}
      {!passwordShown && (
        <button
          type="button"
          onClick={() => onMethod('password')}
          className="self-start text-body-strong text-brand-600 hover:underline"
        >
          {t('الدخول بكلمة المرور')}
        </button>
      )}
    </div>
  );
}
