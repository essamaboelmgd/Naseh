import { CalendarClock, HandCoins, PiggyBank } from 'lucide-react';
import type { SoonLink } from './ComingSoonPage';

export interface SoonTopic {
  title: string;
  body: string;
  links?: SoonLink[];
}

export const SOON_TOPICS = {
  plan: {
    title: 'الخطة',
    body: 'الأهداف وخطة الشهر و«تقدر تصرف كام» جايين. لحد ما يوصلوا، دي أدوات التخطيط الموجودة.',
    links: [
      { to: '/budgets', label: 'الميزانيات', icon: PiggyBank },
      { to: '/recurring', label: 'المدفوعات', icon: CalendarClock },
      { to: '/debts', label: 'الديون', icon: HandCoins },
    ],
  },
  netWorth: {
    title: 'صافي الثروة',
    body: 'الدهب والأسهم والشهادات والعقارات هتتجمع هنا في رقم واحد.',
  },
  naseh: { title: 'اسأل ناصح', body: 'هتقدر تسأل ناصح عن فلوسك ويرد عليك بالمصري.' },
  notifications: { title: 'التنبيهات', body: 'هنفكّرك بالفواتير والميزانيات من هنا.' },
  export: { title: 'تصدير Excel', body: 'هتنزّل عملياتك في ملف Excel.' },
  import: { title: 'استيراد كشف', body: 'هترفع كشف حساب البنك وناصح يسجّله.' },
  capture: { title: 'التسجيل الذكي', body: 'التسجيل بالصوت أو الإيصال أو رسالة البنك جاي.' },
  apple: { title: 'الدخول بـ Apple', body: 'لحد ما يشتغل، ادخل برقم موبايلك.' },
  google: { title: 'الدخول بـ Google', body: 'لحد ما يشتغل، ادخل برقم موبايلك.' },
  email: { title: 'الدخول بالإيميل', body: 'لحد ما يشتغل، ادخل برقم موبايلك.' },
  english: { title: 'English', body: 'النسخة الإنجليزي جاية. لحد وقتها ناصح بالعربي.' },
} satisfies Record<string, SoonTopic>;
