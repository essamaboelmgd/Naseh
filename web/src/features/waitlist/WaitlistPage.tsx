import { MessageSquareText, Shield, Sparkles, Wallet } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { PageSpinner } from '@/components/ui/Spinner';
import { BrandPanel } from '@/features/auth/BrandPanel';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useWaitlistMode } from './hooks';
import { WaitlistForm } from './WaitlistForm';

const PERKS = [
  { icon: MessageSquareText, text: 'مصاريفك بتتسجل لوحدها من رسايل البنك' },
  { icon: Wallet, text: 'فلوسك كلها في مكان واحد' },
  { icon: Sparkles, text: 'خطة تقولك كل يوم تقدر تصرف كام' },
];

/** The waitlist has its own page; when waitlist mode is off it sends visitors to sign-in. */
export function WaitlistRoute() {
  const { pending, waitlist } = useWaitlistMode();
  if (pending) return <PageSpinner />;
  return waitlist ? <WaitlistPage /> : <Navigate to="/signin" replace />;
}

export function WaitlistPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh bg-bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-8 px-4 py-6 sm:px-5 lg:max-w-none lg:items-center lg:px-6 lg:py-10">
        <div className="flex w-full max-w-[420px] flex-1 flex-col gap-8">
          <header className="flex items-center justify-between gap-4 py-3">
            <Logo lockup />
            <Link to="/signin" className="py-2 text-caption-medium text-ink-600 hover:text-ink-900">
              {t('عندك حساب؟')} <span className="text-brand-600">{t('ادخل')}</span>
            </Link>
          </header>

          <section aria-labelledby="waitlist-title" className="flex flex-col items-start gap-4">
            <span className="inline-flex items-center gap-2 rounded-pill bg-brand-50 px-3 py-1.5 text-caption-medium text-brand-600">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-500 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-brand-500" />
              </span>
              {t('بنفتح قريب')}
            </span>
            <h1
              id="waitlist-title"
              className="text-[clamp(30px,6vw,44px)] leading-[1.2] font-bold tracking-[-0.02em] text-balance"
            >
              {t('احجز مكانك في ناصح قبل ما نفتح.')}
            </h1>
            <p className="text-body text-ink-600">
              {t('سجّل بياناتك في قايمة الانتظار وهنبعتلك أول ما نفتح.')}
            </p>
          </section>

          <ul className="grid gap-2.5">
            {PERKS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-body-strong">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-bg-soft text-brand-600">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                {t(text)}
              </li>
            ))}
          </ul>

          <div className="rounded-[24px] border border-line-default bg-bg-canvas p-5 shadow-float sm:p-6">
            <WaitlistForm t={t} standalone />
          </div>
        </div>

        <footer className="flex w-full max-w-[420px] items-start gap-2.5 rounded-[16px] bg-bg-soft px-4 py-3.5 text-caption text-ink-600">
          <Shield className="size-5 shrink-0 text-brand-600" aria-hidden />
          {t('عمرنا ما هنطلب باسورد البنك. ناصح بيقرا الرسايل بس ومش بيحرّك فلوس.')}
        </footer>
      </main>
      <BrandPanel />
    </div>
  );
}
