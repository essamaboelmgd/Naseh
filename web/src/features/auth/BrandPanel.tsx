import { Check, MessageSquareText } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden rounded-[32px] bg-linear-135 from-brand-400 to-brand-700 p-12 text-white lg:flex lg:flex-col">
      <div aria-hidden className="absolute -top-24 -left-24 size-80 rounded-full bg-white/10" />
      <div aria-hidden className="absolute -right-20 -bottom-32 size-96 rounded-full bg-white/5" />

      <Logo tone="light" className="relative" />

      <div className="relative mt-auto flex flex-col gap-4">
        <h2 className="text-[44px] leading-[1.2] font-bold text-balance">
          مصاريفك بتتسجل لوحدها،
          <br />
          وانت مطمّن.
        </h2>
        <p className="max-w-md text-[17px] leading-relaxed text-white/80">
          ناصح بيقرا رسايل البنك، يسجّل ويصنّف، ويقولك كل يوم تقدر تصرف كام لحد المرتب.
        </p>
      </div>

      <div className="relative mt-10 flex max-w-sm flex-col gap-3" aria-hidden>
        <div className="flex animate-rise items-start gap-3 rounded-md bg-white p-4 text-ink-900 shadow-float">
          <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-info-50 text-info-500">
            <MessageSquareText className="size-4" />
          </span>
          <div dir="ltr" className="text-left">
            <p className="text-micro text-ink-600">CIB · SMS</p>
            <p className="text-caption-medium">Card 7713 charged EGP 185.00 at TALABAT</p>
          </div>
        </div>
        <div className="flex animate-rise items-center gap-2.5 self-start rounded-pill bg-ink-900 py-2.5 ps-3 pe-4 [animation-delay:120ms]">
          <span className="grid size-6 place-items-center rounded-full bg-brand-500">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          <span className="text-caption-medium">اتسجلت: طلبات · 185 ج.م</span>
        </div>
        <div className="flex animate-rise items-center justify-between rounded-md bg-accent-500 px-5 py-4 text-ink-900 shadow-float [animation-delay:240ms]">
          <span className="text-body-strong">تقدر تصرف النهارده</span>
          <span className="tabular text-number-m">420 ج.م</span>
        </div>
      </div>
    </aside>
  );
}
