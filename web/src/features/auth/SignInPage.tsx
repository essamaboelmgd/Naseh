import { setGuestLocale } from '@/lib/i18n/guest-locale';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Globe, Shield } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Logo } from '@/components/ui/Logo';
import { PageSpinner } from '@/components/ui/Spinner';
import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { ApiError, messageFor } from '@/lib/api/client';
import { BrandPanel } from './BrandPanel';
import { CodeStep } from './CodeStep';
import { CredentialsStep, type CredentialMethod } from './CredentialsStep';
import { loadSignInMethods } from './auth-methods-api';
import { PhonePasswordStep } from './PhonePasswordStep';
import { PhoneStep } from './PhoneStep';
import { useSession } from './session-hooks';
import { SignInOptions } from './SignInOptions';

type Step =
  | { name: 'phone' }
  | { name: 'code'; phone: string; resendAt: number }
  | { name: 'credentials'; method: CredentialMethod };

function Welcome({ withPassword }: { withPassword: boolean }) {
  const { t: tr } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-3 text-start">
      <h1 className="text-h1 font-bold">{tr('أهلاً بيك في ناصح')}</h1>
      <p className="text-body text-ink-600">
        {tr(
          withPassword
            ? 'ادخل برقم موبايلك أو إيميلك وكلمة المرور.'
            : 'سجّل برقم موبايلك وكمّل من مكان ما وقفت على التليفون.',
        )}
      </p>
    </div>
  );
}

function JoinWaitlistNote() {
  const { t } = useTranslation();
  return (
    <p className="rounded-field bg-bg-soft px-4 py-3 text-body text-ink-600">
      {t('معندكش حساب؟')}{' '}
      <Link to="/waitlist" className="text-body-strong text-brand-600 hover:underline">
        {t('انضم لقايمة الانتظار')}
      </Link>
    </p>
  );
}

/** `newAccounts` is false in waitlist mode: only people who already have an account can get in. */
export function SignInPage({ newAccounts = true }: { newAccounts?: boolean }) {
  const { t: tr, locale } = useTranslation();
  const { suspended } = useSession();
  const otherLocale = locale === 'en' ? 'ar' : 'en';
  usePrivatePage(tr('تسجيل الدخول'));
  const [step, setStep] = useState<Step>({ name: 'phone' });
  const [useCode, setUseCode] = useState(false);
  const methods = useQuery({ queryKey: ['auth-providers'], queryFn: loadSignInMethods });
  const passwordOnly = methods.data?.phoneSignUp === 'password' && !useCode;

  if (methods.isPending) return <PageSpinner />;

  return (
    <div className="min-h-dvh bg-bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-between gap-8 px-4 py-6 sm:px-5 lg:max-w-none lg:items-center lg:px-6 lg:py-10">
        <div className="flex w-full max-w-[400px] flex-col gap-10">
          <header className="flex items-center justify-between gap-6 py-3">
            <Logo lockup />
            {step.name === 'phone' && (
              <button
                type="button"
                onClick={() => setGuestLocale(otherLocale)}
                className="flex min-h-11 items-center gap-1.5 text-caption-medium text-ink-600 hover:text-ink-900"
              >
                <Globe className="size-4" aria-hidden />
                <span lang={otherLocale}>{otherLocale === 'en' ? 'English' : 'العربية'}</span>
              </button>
            )}
          </header>

          {step.name === 'phone' ? (
            <div className="flex flex-col gap-6">
              <Welcome withPassword={passwordOnly} />
              {suspended && (
                <ErrorNote message={messageFor(new ApiError(403, 'ACCOUNT_SUSPENDED', ''))} />
              )}
              <div>
                {passwordOnly ? (
                  <div className="flex flex-col gap-3">
                    <PhonePasswordStep newAccounts={newAccounts} />
                    {methods.data?.phone && (
                      <button
                        type="button"
                        onClick={() => setUseCode(true)}
                        className="self-start text-caption-medium text-brand-600 hover:underline"
                      >
                        {tr('عندي كود دخول')}
                      </button>
                    )}
                  </div>
                ) : (
                  <PhoneStep
                    onSent={(phone, resendInSeconds) => {
                      setStep({
                        name: 'code',
                        phone,
                        resendAt: Date.now() + resendInSeconds * 1000,
                      });
                    }}
                  />
                )}
              </div>
              {!newAccounts && <JoinWaitlistNote />}
              <SignInOptions
                methods={methods.data}
                passwordShown={passwordOnly}
                onMethod={(method) => setStep({ name: 'credentials', method })}
              />
            </div>
          ) : step.name === 'credentials' ? (
            <CredentialsStep
              key={step.method}
              method={step.method}
              onBack={() => setStep({ name: 'phone' })}
            />
          ) : (
            <div className="flex flex-col gap-8">
              <CodeStep
                phone={step.phone}
                resendAt={step.resendAt}
                onBack={() => {
                  setStep({ name: 'phone' });
                }}
                onResent={(resendInSeconds) => {
                  setStep({ ...step, resendAt: Date.now() + resendInSeconds * 1000 });
                }}
              />
            </div>
          )}
        </div>
        <footer className="flex w-full max-w-[400px] flex-col gap-3.5">
          <p className="hidden items-center gap-2.5 rounded-[16px] bg-bg-soft px-4 py-3.5 text-caption lg:flex">
            <Shield className="size-5 shrink-0 text-brand-600" aria-hidden />
            {tr('عمرنا ما هنطلب باسورد البنك. ناصح بيقرا الرسايل بس ومش بيحرّك فلوس.')}
          </p>
          <p className="text-center text-micro text-ink-600 lg:text-start lg:text-ink-400">
            <span className="lg:hidden">
              {tr(
                'لما تكمّل انت موافق على شروط الاستخدام وسياسة الخصوصية. بياناتك متشفرة ومش بنبيعها لحد.',
              )}
            </span>
            <span className="hidden lg:inline">
              {tr('بدخولك انت موافق على الشروط وسياسة الخصوصية.')}
            </span>
          </p>
        </footer>
      </main>
      <BrandPanel />
    </div>
  );
}
