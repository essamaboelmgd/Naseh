import { useTranslation } from '@/lib/i18n/useTranslation';
import { Globe, Shield } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Logo, LogoMark } from '@/components/ui/Logo';
import { BrandPanel } from './BrandPanel';
import { CodeStep } from './CodeStep';
import { CredentialsStep, type CredentialMethod } from './CredentialsStep';
import { loadSignInMethods } from './auth-methods-api';
import { PhonePasswordStep } from './PhonePasswordStep';
import { PhoneStep } from './PhoneStep';
import { SignInOptions } from './SignInOptions';

type Step =
  | { name: 'phone' }
  | { name: 'code'; phone: string; resendAt: number }
  | { name: 'credentials'; method: CredentialMethod };

/** A green welcome card on phones, a plain heading beside the brand panel on desktop. */
function Welcome() {
  const { t: tr } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4 rounded-[32px] bg-hero px-6 py-7 text-center text-white lg:items-start lg:rounded-none lg:bg-none lg:p-0 lg:text-start lg:text-ink-900">
      <LogoMark inverted className="size-20 lg:hidden" />
      <h1 className="text-[30px] leading-[1.3] font-bold lg:text-[44px] lg:leading-[1.1] lg:tracking-[-0.02em]">
        {tr('أهلاً بيك')}
        <span className="lg:hidden">{tr('في ناصح')}</span>
      </h1>
      <p className="max-w-[300px] text-body text-white/90 lg:hidden">
        {tr('مستشارك المالي اللي بيتكلم مصري. سجل دخولك وابدأ في دقيقة.')}
      </p>
      <p className="hidden text-body text-ink-600 lg:block">
        {tr('سجّل برقم موبايلك وكمّل من مكان ما وقفت على التليفون.')}
      </p>
    </div>
  );
}

export function SignInPage() {
  const { t: tr } = useTranslation();
  const [step, setStep] = useState<Step>({ name: 'phone' });
  const [useCode, setUseCode] = useState(false);
  const methods = useQuery({ queryKey: ['auth-providers'], queryFn: loadSignInMethods });
  const passwordOnly = methods.data?.phoneSignUp === 'password' && !useCode;

  return (
    <div className="min-h-dvh bg-bg-canvas lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:bg-bg-surface">
      <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col justify-between gap-8 px-6 py-6 lg:max-w-none lg:px-12 lg:pt-10 lg:pb-9 xl:px-[88px]">
        <header className="hidden items-center justify-end gap-6 py-5 lg:flex">
          <Logo lockup />
          <Link
            to="/soon/english"
            className="flex items-center gap-1.5 text-caption-medium text-ink-600 hover:text-ink-900"
          >
            <Globe className="size-4" aria-hidden />
            <span lang="en">English</span>
          </Link>
        </header>

        {step.name === 'phone' ? (
          <div className="flex flex-col gap-6">
            <Welcome />
            <div className="lg:mt-4">
              {passwordOnly ? (
                <div className="flex flex-col gap-3">
                  <PhonePasswordStep />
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
                    setStep({ name: 'code', phone, resendAt: Date.now() + resendInSeconds * 1000 });
                  }}
                />
              )}
            </div>
            <div className="lg:-mt-2">
              <SignInOptions onMethod={(method) => setStep({ name: 'credentials', method })} />
            </div>
          </div>
        ) : step.name === 'credentials' ? (
          <CredentialsStep
            key={step.method}
            method={step.method}
            onBack={() => setStep({ name: 'phone' })}
          />
        ) : (
          <div className="flex flex-col gap-8">
            <Logo className="self-center lg:hidden" />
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

        <footer className="flex flex-col gap-3.5">
          <p className="hidden items-center gap-2.5 rounded-[16px] bg-bg-soft px-4 py-3.5 text-caption lg:flex">
            <Shield className="size-5 shrink-0 text-brand-600" aria-hidden />
            عمرنا ما هنطلب باسورد البنك. ناصح بيقرا الرسايل بس ومش بيحرّك فلوس.
          </p>
          <p className="text-center text-micro text-ink-600 lg:text-start lg:text-ink-400">
            <span className="lg:hidden">
              لما تكمّل انت موافق على شروط الاستخدام وسياسة الخصوصية. بياناتك متشفرة ومش بنبيعها لحد.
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
