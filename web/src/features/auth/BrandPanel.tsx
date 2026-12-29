import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check, MessageSquareText } from 'lucide-react';
import { PhoneArt } from './PhoneArt';

const floating =
  'absolute flex animate-rise flex-col gap-1.5 rounded-[18px] bg-white p-3.5 shadow-float';

/** Illustration only: the figures are the design's example, not anyone's money. */
export function BrandPanel() {
  const { t: tr } = useTranslation();
  return (
    <div className="hidden p-4 lg:block">
      <aside className="theme-light relative h-full min-h-[760px] overflow-hidden rounded-[32px] bg-[linear-gradient(140deg,var(--color-brand-400)_0%,var(--color-brand-700)_71%)] text-white">
        <div
          aria-hidden
          className="absolute -top-[140px] -right-28 size-[520px] rounded-full bg-white/8"
        />
        <div
          aria-hidden
          className="absolute top-[560px] -left-[120px] size-[400px] rounded-full bg-white/8"
        />

        <div className="relative flex flex-col gap-4 px-8 pt-14 xl:px-14">
          <h2 className="text-[34px] leading-[1.25] font-bold tracking-[-0.02em] xl:text-[46px]">
            {tr('مصاريفك بتتسجل لوحدها،')}
            <br />
            {tr('وانت مطمّن.')}
          </h2>
          <p className="max-w-[460px] text-[16px] leading-[1.6] text-white/85">
            {tr(
              'على أندرويد، ناصح بيقرا رسايل البنك والمحفظة، وبيقولك كل يوم تقدر تصرف كام من غير ما تكتب حاجة.',
            )}
          </p>
        </div>

        <div
          aria-hidden
          dir="ltr"
          className="absolute top-[330px] left-1/2 h-[560px] w-[768px] origin-top -translate-x-1/2 scale-[0.68] xl:scale-90 min-[90rem]:scale-100"
        >
          <PhoneArt />
          <div dir="rtl" className={`${floating} top-[90px] left-9 w-[250px] text-ink-900`}>
            <p className="flex items-center gap-1.5 text-micro text-ink-600">
              <MessageSquareText className="size-3.5" />
              {tr('رسالة من CIB · دلوقتي')}
            </p>
            <p dir="ltr" className="text-caption-medium">
              Card 7713 charged EGP 185.00 at TALABAT
            </p>
          </div>
          <div
            dir="rtl"
            className="absolute top-[230px] left-[472px] flex animate-rise items-center gap-2.5 rounded-pill bg-ink-900 py-3 ps-3.5 pe-4 whitespace-nowrap shadow-float [animation-delay:120ms]"
          >
            <span className="grid size-6 place-items-center rounded-full bg-brand-500">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            <span className="text-body-strong">{tr('اتسجلت: طلبات · 185 ج.م')}</span>
            <span className="text-caption-medium text-brand-400">{tr('تراجع')}</span>
          </div>
          <div
            dir="rtl"
            className={`${floating} top-[310px] left-14 w-[200px] text-ink-900 [animation-delay:240ms]`}
          >
            <p className="text-caption-medium text-ink-600">{tr('تقدر تصرف النهارده')}</p>
            <p className="flex items-end gap-1">
              <span className="text-number-l">420</span>
              <span className="text-caption-medium text-ink-600">{tr('ج.م')}</span>
            </p>
            <span className="h-1.5 rounded-pill bg-bg-soft">
              <span className="block h-full w-[70%] rounded-pill bg-brand-500" />
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
