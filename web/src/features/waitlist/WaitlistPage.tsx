import { Hourglass } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { BrandPanel } from '@/features/auth/BrandPanel';
import { WaitlistForm } from './WaitlistForm';

export const EXISTING_USER_SIGN_IN = '/signin?existing=1';

/** Shown instead of sign-in while the server is in waitlist mode. */
export function WaitlistPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh bg-bg-canvas lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:bg-bg-surface">
      <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col justify-between gap-8 px-6 py-6 lg:max-w-none lg:px-12 lg:pt-10 lg:pb-9 xl:px-[88px]">
        <header className="flex items-center justify-center py-5 lg:justify-end">
          <Logo lockup />
        </header>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-start">
            <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Hourglass className="size-6" aria-hidden />
            </span>
            <h1 className="text-[30px] leading-[1.3] font-bold lg:text-[44px] lg:leading-[1.1]">
              {t('ناصح هيفتح قريب')}
            </h1>
            <p className="max-w-[420px] text-body text-ink-600">
              {t('سجّل بياناتك في قايمة الانتظار وهنبعتلك أول ما نفتح.')}
            </p>
          </div>
          <WaitlistForm t={t} />
        </div>
        <footer className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-start">
          <p className="text-caption text-ink-600">
            {t('عندك حساب؟')}{' '}
            <Link
              to={EXISTING_USER_SIGN_IN}
              className="font-semibold text-brand-600 hover:underline"
            >
              {t('ادخل')}
            </Link>
          </p>
        </footer>
      </main>
      <BrandPanel />
    </div>
  );
}
