import { createContext, useContext } from 'react';
import { translate } from '@/lib/i18n/translations';
import type { Locale } from '@/lib/i18n/translations';

const english: Record<string, string> = {
  'صافي الرصيد': 'Net balance',
  'ج.م': 'EGP',
  'دخل الشهر': 'Monthly income',
  المصروف: 'Spending',
  'اتسجلت · بنزين': 'Recorded · Fuel',
  'اتسجلت في ثانية': 'Recorded in a second',
  بنزين: 'Fuel',
  'تقدر تصرف النهارده': 'Available to spend today',
  'خطة ديسمبر': 'December plan',
  'من 600 ج.م': 'of 600 EGP',
  'روابط ناصح': 'Naseh links',
  'كل مميزات ناصح مجانًا. بريميوم للذكاء الاصطناعي بس.':
    'All Naseh features are free. Premium is for AI only.',
  'كل مميزات ناصح مجانًا': 'All Naseh features for free',
  'حسابات وعمليات وميزانيات وأهداف': 'Accounts, transactions, budgets and goals',
  'عيلة وديون وجمعيات واستثمارات': 'Family, debts, savings groups and investments',
  'ذكاء اصطناعي يساعدك أكتر': 'AI help when you need more',
  'اسأل ناصح بلا حدود': 'Unlimited Ask Naseh',
  'قراءة الإيصالات بالذكاء الاصطناعي': 'AI receipt reading',
  'تسجيل صوتي بالذكاء الاصطناعي': 'AI voice recording',
  'باقي مميزات ناصح مجانية للكل': 'All other Naseh features are free for everyone',
  'متاح للكل': 'Available to everyone',
  'اسأل ناصح والإيصالات والصوت': 'Ask Naseh, receipts and voice',

  المميزات: 'Features',
  'إزاي بيشتغل': 'How it works',
  الأمان: 'Security',
  الأسعار: 'Plans',
  الأسئلة: 'Questions',
  'أقسام الصفحة': 'Page sections',
  'حمّل التطبيق': 'Get the app',
  دخول: 'Sign in',
  'افتح القائمة': 'Open menu',
  'فلوسك بتتسجل': 'Your money gets tracked',
  'لوحدها.': 'automatically.',
  'ادفع زي ما انت متعود. على أندرويد، ناصح بيقرا رسايل البنوك اللي تختارها، يسجّل ويصنّف، ويقولك كل يوم تقدر تصرف كام لحد المرتب الجاي.':
    'Pay as usual. On Android, Naseh reads messages from the banks you choose, records and categorizes expenses, and shows your daily spending allowance.',
  'أو جرّبه على الويب': 'Or try the web app',
  'ناصح للمصريين': 'Made for Egyptians',
  '3 خطوات، وبعدها خلاص': 'Three simple steps',
  'مش محتاج تفتكر تكتب حاجة. ناصح بيشتغل في الخلفية وانت عايش حياتك.':
    'Naseh helps keep track while you go about your day.',
  'ادفع زي ما انت متعود': 'Pay as usual',
  'بالكارت، إنستاباي، فودافون كاش أو كاش.': 'By card, InstaPay, Vodafone Cash or cash.',
  'ناصح يسجّل ويصنّف': 'Naseh records and categorizes',
  'على أندرويد وبعد إذنك، بيقرا رسالة البنك ويسجّلها في ثانية.':
    'On Android and with your permission, it reads the bank message and records it.',
  'بنزين · مواصلات · −350 ج.م': 'Fuel · Transport · −350 EGP',
  'اعرف تقدر تصرف كام': 'Know what you can spend',
  'كل يوم رقم واحد واضح لحد المرتب.': 'One clear daily figure until payday.',
  'تقدر تصرف النهارده · 420 ج.م': 'Available today · 420 EGP',
  'كل فلوسك في مكان واحد': 'Your money in one place',
  'من المصروف اليومي لحد الدهب والجمعية والعيلة. وناصح بيفهمك بالمصري.':
    'From daily spending to gold, shared savings and family finances.',
  'اسأل ناصح، بالمصري': 'Ask Naseh',
  'اسأله عن مصاريفك وأهدافك. بيرد من أرقامك لما تفعّل الخدمة.':
    'Ask about your spending and goals using your own figures when the service is enabled.',
  'أقدر أشتري موبايل بـ 15 ألف؟': 'Can I buy a phone for 15,000?',
  'راجع القسط المناسب لأهدافك ومصاريف الطوارئ.':
    'Review a payment that fits your goals and emergency fund.',
  'ميزانيات بتنبّهك': 'Budgets that alert you',
  'تابع صرفك وقارن كل فئة بالحد اللي حددته.': 'Compare spending in each category with its limit.',
  'أكل وطلبات': 'Food and orders',
  مواصلات: 'Transport',
  ترفيه: 'Entertainment',
  'دهبك وثروتك': 'Gold and net worth',
  'تابع الدهب والأسهم والشهادات والأصول في مكان واحد.':
    'Track gold, stocks, certificates and assets in one place.',
  'ج.م صافي': 'EGP net',
  'الديون والجمعيات': 'Debts and savings groups',
  'سجّل السلف وراجع كشف الحساب.': 'Record loans and review statements.',
  'أهداف بتتحقق': 'Goals you can reach',
  'حدد الهدف وتابع اللي جمعته كل شهر.': 'Set a goal and track your monthly progress.',
  'مصيف الساحل': 'Summer holiday',
  'صندوق الطوارئ': 'Emergency fund',
  'صوّر الإيصال': 'Scan a receipt',
  'راجع الأصناف وصنّفها على الفئات.': 'Review items and categorize them.',
  'سجّل بصوتك': 'Record by voice',
  'حوّل كلامك لمسودة تراجعها.': 'Turn speech into a draft for review.',
  العيلة: 'Family',
  'ميزانية بيت مشتركة ومشاركة بإذنك.': 'A shared household budget with your permission.',
  'بوت تليجرام': 'Telegram bot',
  'اربط حسابك لما الخدمة تتفعّل.': 'Connect your account when the service is enabled.',
  'ناصح بيقرا بس.': 'Naseh only reads.',
  'عمره ما بيحرّك فلوسك.': 'It never moves your money.',
  'مفيش ربط بحسابك في البنك ومفيش باسورد. إنت بتختار البيانات اللي تسجلها.':
    'No bank account connection or bank password is needed. You choose what to record.',
  'مفيش باسورد بنك': 'No bank password',
  'عمرنا ما هنطلبه، ولا أي حد من طرفنا.': 'We will never ask for it.',
  'إنت بتختار البنوك': 'You choose the banks',
  'على أندرويد وبإذنك، بنقرا رسايل البنوك اللي تختارها بس، ومش بنحتفظ بنص الرسالة.':
    'On Android and with your permission, we read only the banks you choose and do not keep the message text.',
  'رمز وبصمة': 'PIN and biometrics',
  'اقفل التطبيق برمز أو ببصمة جهازك.': 'Lock the app with a PIN or device biometrics.',
  'امسح كل حاجة': 'Delete your account',
  'تقدر تطلب حذف حسابك وبياناتك من الإعدادات.': 'Request account and data deletion in settings.',
  'ابدأ ببلاش': 'Start for free',
  'كل الميزات المتاحة حاليًا مجانية.': 'All currently available features are free.',
  مجاني: 'Free',
  'تسجيل العمليات والميزانيات والأهداف': 'Transactions, budgets and goals',
  بريميوم: 'Premium',
  'أدوات التخطيط والتحليل الإضافية': 'Additional planning and analysis tools',
  'ميزانية مشتركة وصلاحيات لكل فرد': 'Shared budget and member permissions',
  'تجربة الخطة': 'Plan trial',
  'متاح حسب الخطة': 'Available by plan',
  'ابدأ على الويب': 'Start on the web',
  'أسئلة بتتسأل كتير': 'Frequently asked questions',
  'راجع إجابات الأسئلة الشائعة عن ناصح.': 'Find answers to common questions about Naseh.',
  'مركز المساعدة': 'Help center',
  'هل ناصح بيعرف باسورد البنك بتاعي؟': 'Does Naseh know my bank password?',
  'لأ. ناصح مش بيتربط بحسابك في البنك. قراءة رسائل البنك اختيارية وبتحتاج إذنك على أندرويد.':
    'No. Naseh does not connect to your bank account. Reading bank messages is optional and requires permission on Android.',
  'بيشتغل على آيفون؟': 'Does it work on iPhone?',
  'تقدر تستخدم ناصح من المتصفح على آيفون وتسجّل بإيدك. التسجيل لوحده من رسايل البنك على أندرويد بس.':
    'You can use Naseh in the iPhone browser and record by hand. Automatic recording from bank messages is on Android only.',
  'هل بياناتي بتتباع لحد؟': 'Is my data sold?',
  'بياناتك المالية بتستخدم لتشغيل الميزات اللي بتختارها. راجع صفحة الخصوصية للتفاصيل.':
    'Your financial data is used to provide the features you choose. See the privacy page for details.',
  'لو غيّرت موبايلي بياناتي هتروح؟': 'What happens if I change phones?',
  'سجّل دخولك بنفس الحساب عشان تشوف البيانات المحفوظة على السيرفر. المسودات المحلية على الجهاز القديم ممكن متتنقلش.':
    'Sign in with the same account to see server data. Local drafts may not transfer to your new device.',
  'أقدر أستخدمه مع مراتي/جوزي؟': 'Can I use it with my spouse?',
  'تقدر تستخدم ميزات العيلة وتحدد البيانات اللي تشاركها مع أفرادها من الإعدادات.':
    'Use family features and choose what you share with members.',
  'ابدأ الشهر الجاي': 'Start next month',
  'وانت عارف فلوسك راحت فين.': 'knowing where your money went.',
  'ابدأ مع ناصح ببلاش. الإعداد بياخد دقيقتين.': 'Start with Naseh for free.',
  'مستشارك المالي اللي بيتكلم مصري.': 'Your personal finance companion in Egyptian Arabic.',
  'الأسعار والخطط': 'Plans',
  'ناصح للويب': 'Naseh on the web',
  الخصوصية: 'Privacy',
  كلّمنا: 'Contact us',
  'شاشة ناصح على الموبايل: المتاح للصرف النهارده وعملية اتسجلت من رسالة البنك':
    'Naseh on a phone: what you can spend today and a transaction recorded from a bank message',
  الشروط: 'Terms',
  '© 2026 ناصح. كل الحقوق محفوظة.': '© 2026 Naseh. All rights reserved.',
  ناصح: 'Naseh',
  'على أندرويد، بيقرا رسايل البنوك والمحافظ المصرية':
    'On Android, reads messages from Egyptian banks and wallets',
  'البنك الأهلي': 'NBE',
  'بنك مصر': 'Banque Misr',
  إنستاباي: 'InstaPay',
  'فودافون كاش': 'Vodafone Cash',
  'أحمد سامي': 'Ahmed Sami',
  'كريم · الجمعية': 'Karim · savings group',
  'طريقة الدفع': 'Billing period',
  شهري: 'Monthly',
  سنوي: 'Yearly',
  وفّر: 'Save',
  'كل اللي تحتاجه عشان تفهم فلوسك وتمشي على خطة.':
    'Everything you need to understand your money and follow a plan.',
  'ج.م · على طول': 'EGP · forever',
  'ذكاء اصطناعي': 'AI',
  'كل حاجة في المجاني، ومعاها ناصح بيرد عليك ويقرا إيصالاتك وصوتك.':
    'Everything in Free, plus Naseh answers you and reads your receipts and voice.',
  'ج.م في الشهر': 'EGP a month',
  'ج.م في السنة': 'EGP a year',
  يعني: 'That is',
  'أول 7 أيام ببلاش، وتقدر تلغي في أي وقت.': 'First 7 days free, cancel any time.',
  'الأسعار بالجنيه المصري. بياناتك بتفضل بتاعتك في أي خطة.':
    'Prices in Egyptian pounds. Your data stays yours on any plan.',
  'جرّب 7 أيام ببلاش': 'Try 7 days free',
  'كل مميزات المجاني': 'Everything in Free',
  'مش موجود في الخطة دي:': 'Not in this plan:',
  'حسابات وعمليات بلا حدود': 'Unlimited accounts and transactions',
  'قراءة رسايل البنك والمحفظة تلقائي على أندرويد':
    'Automatic bank and wallet message reading on Android',
  'ميزانيات وأهداف وخطة يومية': 'Budgets, goals and a daily plan',
  'العيلة والديون والجمعيات': 'Family, debts and savings groups',
  'دهب وأسهم وشهادات في مكان واحد': 'Gold, stocks and certificates in one place',
  'استيراد كشف الحساب وتصدير بياناتك': 'Statement import and data export',
  'إجابات مبنية على أرقامك الحقيقية': 'Answers based on your real numbers',
};

export const LandingLocale = createContext<Locale>('ar');

export function useLandingText() {
  const locale = useContext(LandingLocale);
  return (value: string) =>
    locale === 'en' ? (english[value] ?? translate(locale, value)) : value;
}

/** The waitlist address, keeping the language picked on this page. */
export const useWaitlistPath = () =>
  useContext(LandingLocale) === 'en' ? '/waitlist?lang=en' : '/waitlist';
