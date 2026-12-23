import { CircleCheck } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { WaitlistForm } from './WaitlistForm';

export const EXISTING_USER_SIGN_IN = '/signin?existing=1';

export function WaitlistPage() {
  const { t } = useTranslation();
  return <main className="min-h-dvh bg-bg-canvas px-4 py-6 md:px-8 lg:py-10">
    <div className="mx-auto max-w-[1160px]"><Logo lockup />
      <div className="grid items-center gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-16 lg:py-24">
        <div className="flex min-w-0 flex-col items-start gap-5">
          <span className="rounded-pill bg-brand-50 px-3 py-1 text-caption-medium text-brand-600">{t('بنفتح قريب')}</span>
          <h1 className="max-w-[620px] text-[clamp(32px,4vw,56px)] leading-[1.2] font-bold">{t('احجز مكانك في ناصح قبل ما نفتح.')}</h1>
          <p className="max-w-[520px] text-body text-ink-600">{t('سجّل بياناتك في قايمة الانتظار وهنبعتلك أول ما نفتح.')}</p>
          <ul className="grid gap-3 text-body-strong">{['فلوسك كلها في مكان واحد', 'خطة تناسب يومك', 'ناصح يساعدك تفهم فلوسك'].map((text) => <li key={text} className="flex items-center gap-2"><CircleCheck className="size-5 text-brand-600" />{t(text)}</li>)}</ul>
        </div>
        <div className="min-w-0 rounded-md border border-line-default bg-bg-surface p-5 shadow-float md:p-8">
          <WaitlistForm t={t} standalone />
          <p className="mt-5 text-center text-caption text-ink-600">{t('عندك حساب؟')} <Link to={EXISTING_USER_SIGN_IN} className="font-semibold text-brand-600 hover:underline">{t('ادخل')}</Link></p>
        </div>
      </div>
    </div>
  </main>;
}
