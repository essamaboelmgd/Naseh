import { useTranslation } from '@/lib/i18n/useTranslation';
import {
  ArrowDownLeft,
  BatteryFull,
  Bell,
  ChevronDown,
  Flame,
  Landmark,
  Signal,
  Wallet,
  Wifi,
} from 'lucide-react';

const TABS = ['نظرة عامة', 'الدخل', 'صافي الثروة', 'المدفوعات'];

const ACCOUNTS = [
  {
    name: 'المرتب · CIB',
    note: '*** 4821',
    amount: '8,200',
    icon: Landmark,
    tone: 'bg-info-50 text-info-500',
  },
  {
    name: 'إنستاباي',
    note: '*** 1937',
    amount: '9,800',
    icon: Wallet,
    tone: 'bg-brand-50 text-brand-600',
  },
  {
    name: 'نقدي',
    note: 'في المحفظة',
    amount: '3,200',
    icon: Wallet,
    tone: 'bg-bg-soft text-ink-900',
  },
];

const CHART = 'M0 66 L40 70 L70 58 L110 54 L140 56 L175 40 L210 34 L245 36 L280 24 L320 18 L352 12';

function Hero() {
  const { t: tr } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3.5 bg-hero px-5 pt-4 pb-12 text-white">
      <p
        dir="ltr"
        className="flex w-full items-center justify-between px-3 text-[15px] font-semibold"
      >
        <span className="flex items-center gap-1.5">
          <Signal className="size-4" />
          <Wifi className="size-4" />
          <BatteryFull className="size-5" />
        </span>
        9:41
      </p>
      <div className="flex w-full items-center justify-between">
        <span className="grid size-10 place-items-center rounded-full bg-white/20 text-body-strong">
          ع
        </span>
        <span className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-1 text-caption-medium">
            <Flame className="size-3.5" />
            {tr('12 يوم')}
          </span>
          <span className="grid size-10 place-items-center rounded-full bg-white/20">
            <Bell className="size-5" />
          </span>
        </span>
      </div>
      <div className="flex w-full justify-between">
        {TABS.map((tab, index) => (
          <span
            key={tab}
            className={
              index === 0
                ? 'rounded-pill bg-white px-4 py-2 text-body-strong text-brand-600'
                : 'px-3 py-2 text-caption-medium'
            }
          >
            {tr(tab)}
          </span>
        ))}
      </div>
      <p className="flex items-center gap-1 text-body-strong">
        {tr('صرفك الشهر ده')}
        <ChevronDown className="size-4" />
      </p>
      <p className="flex items-end gap-2 font-bold">
        <span className="text-[48px] leading-[1.1] tracking-[-0.02em]">8,420</span>
        <span className="text-[16px]">{tr('ج.م')}</span>
      </p>
      <p className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-1 text-caption-medium">
        {tr('12% أقل من نوفمبر')}
        <ArrowDownLeft className="size-3.5" />
      </p>
      <svg viewBox="0 0 352 84" className="w-full">
        <path d={`${CHART} L352 84 L0 84 Z`} fill="white" fillOpacity="0.18" />
        <path d={CHART} fill="none" stroke="white" strokeWidth="2.5" />
        <circle
          cx="348"
          cy="12"
          r="5"
          fill="var(--color-brand-500)"
          stroke="white"
          strokeWidth="2.5"
        />
      </svg>
      <p className="flex w-full justify-between text-micro">
        <span>{tr('25 نوفمبر')}</span>
        <span>{tr('14 ديسمبر')}</span>
      </p>
    </div>
  );
}

function Sheet() {
  const { t: tr } = useTranslation();
  return (
    <div className="relative -mt-7 flex flex-col gap-4 rounded-t-[28px] bg-bg-canvas px-5 pt-2.5 text-ink-900">
      <span className="h-1 w-10 self-center rounded-xs bg-line-default" />
      <p className="flex items-center justify-between">
        <span className="text-h3">{tr('حساباتك')}</span>
        <span className="text-caption-medium text-brand-600">{tr('عرض الكل')}</span>
      </p>
      <div className="flex gap-3">
        {ACCOUNTS.map(({ name, note, amount, icon: Icon, tone }) => (
          <div
            key={name}
            className="flex w-40 shrink-0 flex-col items-start gap-1.5 rounded-md border border-line-default bg-bg-surface p-3.5"
          >
            <span className={`grid size-10 place-items-center rounded-sm ${tone}`}>
              <Icon className="size-5" />
            </span>
            <span className="text-body-strong">{tr(name)}</span>
            <span className="text-caption text-ink-600">{tr(note)}</span>
            <span className="text-number-m">{amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A miniature of the phone app's home screen, drawn at 390 wide and shown at 80%. */
export function PhoneArt() {
  return (
    <div className="absolute top-0 left-[198px] rounded-[50px] bg-ink-900 p-2.5 shadow-[0_30px_60px_rgb(5_51_31/0.35)]">
      <div className="relative h-[675px] w-[312px] overflow-hidden rounded-[40px] bg-bg-canvas">
        <div dir="rtl" className="absolute top-0 left-0 w-[390px] origin-top-left scale-80">
          <Hero />
          <Sheet />
        </div>
      </div>
    </div>
  );
}
