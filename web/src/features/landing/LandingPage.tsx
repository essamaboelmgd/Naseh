import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpLeft,
  Camera,
  Check,
  ChevronDown,
  Download,
  Fingerprint,
  LockKeyhole,
  Menu,
  MessageSquare,
  Shield,
  Smartphone,
  Trash2,
  Users,
  Mic,
  Send,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { formatSigned } from '@/features/finance/labels';
import type { Locale } from '@/lib/i18n/translations';
import { LandingLocale, useLandingText } from './landing-copy';
import { useWaitlistFlag } from './use-waitlist-flag';
import './landing.css';

const WaitlistForm = lazy(() =>
  import('@/features/waitlist/WaitlistForm').then((module) => ({ default: module.WaitlistForm })),
);

const links = [
  ['المميزات', 'features'],
  ['إزاي بيشتغل', 'how'],
  ['الأمان', 'security'],
  ['الأسعار', 'plans'],
  ['الأسئلة', 'faq'],
] as const;

const questions = [
  [
    'هل ناصح بيعرف باسورد البنك بتاعي؟',
    'لأ. ناصح مش بيتربط بحسابك في البنك. قراءة رسائل البنك اختيارية وبتحتاج إذنك على أندرويد.',
  ],
  ['بيشتغل على آيفون؟', 'تقدر تستخدم الويب. توفر نسخة آيفون بيعتمد على نشرها في متجر التطبيقات.'],
  [
    'هل بياناتي بتتباع لحد؟',
    'بياناتك المالية بتستخدم لتشغيل الميزات اللي بتختارها. راجع صفحة الخصوصية للتفاصيل.',
  ],
  [
    'لو غيّرت موبايلي بياناتي هتروح؟',
    'سجّل دخولك بنفس الحساب عشان تشوف البيانات المحفوظة على السيرفر. المسودات المحلية على الجهاز القديم ممكن متتنقلش.',
  ],
  [
    'أقدر أستخدمه مع مراتي/جوزي؟',
    'تقدر تستخدم ميزات العيلة وتحدد البيانات اللي تشاركها مع أفرادها من الإعدادات.',
  ],
] as const;

const security = [
  [LockKeyhole, 'مفيش باسورد بنك', 'عمرنا ما هنطلبه، ولا أي حد من طرفنا.'],
  [Smartphone, 'القراية على موبايلك', 'قراءة رسائل البنك بتبدأ بإذنك على الجهاز.'],
  [Fingerprint, 'رمز وبصمة', 'اقفل التطبيق برمز أو ببصمة جهازك.'],
  [Trash2, 'امسح كل حاجة', 'تقدر تطلب حذف حسابك وبياناتك من الإعدادات.'],
] as const;

const miniFeatures = [
  [Camera, 'صوّر الإيصال', 'راجع الأصناف وصنّفها على الفئات.'],
  [Mic, 'سجّل بصوتك', 'حوّل كلامك لمسودة تراجعها.'],
  [Users, 'العيلة', 'ميزانية بيت مشتركة ومشاركة بإذنك.'],
  [Send, 'بوت تليجرام', 'اربط حسابك لما الخدمة تتفعّل.'],
] as const;

function StoreLinks({ light = false }: { light?: boolean }) {
  return (
    <div className={`landing-stores ${light ? 'landing-stores-light' : ''}`}>
      <Link to="/download?platform=ios">
        <img src="/landing/app-store.svg" alt="" />
        <span dir="ltr">
          <small>Download on the</small>App Store
        </span>
      </Link>
      <Link to="/download?platform=android">
        <img src="/landing/google-play.svg" alt="" />
        <span dir="ltr">
          <small>GET IT ON</small>Google Play
        </span>
      </Link>
    </div>
  );
}

function WaitlistButton({ light = false }: { light?: boolean }) {
  const t = useLandingText();
  return (
    <a
      className={`landing-waitlist-button ${light ? 'landing-waitlist-light' : ''}`}
      href="#waitlist"
    >
      {t('انضم لقايمة الانتظار')}
    </a>
  );
}

function WaitlistSection() {
  const t = useLandingText();
  return (
    <section id="waitlist" className="landing-section landing-wrap">
      <div className="landing-waitlist">
        <div className="landing-heading">
          <h2>{t('ناصح هيفتح قريب')}</h2>
          <p>{t('سجّل بياناتك في قايمة الانتظار وهنبعتلك أول ما نفتح.')}</p>
        </div>
        <div className="landing-waitlist-card">
          <Suspense fallback={null}>
            <WaitlistForm t={t} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

function LandingNav({
  locale,
  changeLocale,
  waitlist,
}: {
  locale: Locale;
  changeLocale: () => void;
  waitlist: boolean;
}) {
  const t = useLandingText();
  return (
    <header className="landing-nav landing-wrap">
      <Link to="/welcome" aria-label={t('ناصح')}>
        <Logo lockup />
      </Link>
      <nav className="landing-nav-links" aria-label={t('أقسام الصفحة')}>
        {links.map(([label, id]) => (
          <a key={id} href={`#${id}`}>
            {t(label)}
          </a>
        ))}
      </nav>
      <div className="landing-nav-actions">
        {waitlist ? (
          <a className="landing-dark-button" href="#waitlist">
            {t('انضم لقايمة الانتظار')}
          </a>
        ) : (
          <Link className="landing-dark-button" to="/download?platform=android">
            <Download size={16} /> {t('حمّل التطبيق')}
          </Link>
        )}
        <Link className="landing-outline-button" to={waitlist ? '/signin?existing=1' : '/signin'}>
          {t('دخول')}
        </Link>
        <button type="button" className="landing-language" onClick={changeLocale}>
          {locale === 'ar' ? 'English' : 'العربية'}
        </button>
        <details className="landing-menu">
          <summary aria-label={t('افتح القائمة')}>
            <Menu size={20} />
          </summary>
          <nav>
            {links.map(([label, id]) => (
              <a key={id} href={`#${id}`}>
                {t(label)}
              </a>
            ))}
            <button type="button" onClick={changeLocale}>
              {locale === 'ar' ? 'English' : 'العربية'}
            </button>
          </nav>
        </details>
      </div>
    </header>
  );
}

function Hero({ waitlist }: { waitlist: boolean }) {
  const t = useLandingText();
  return (
    <section className="landing-hero landing-wrap">
      <div className="landing-hero-copy">
        <h1>
          {t('فلوسك بتتسجل')}
          <br />
          <mark>{t('لوحدها.')}</mark>
        </h1>
        <p>
          {t(
            'ادفع زي ما انت متعود. ناصح بيقرا رسايل البنك، يسجّل ويصنّف، ويقولك كل يوم تقدر تصرف كام لحد المرتب الجاي.',
          )}
        </p>
        {waitlist ? (
          <WaitlistButton />
        ) : (
          <>
            <StoreLinks />
            <Link className="landing-web-link" to="/signin">
              {t('أو جرّبه على الويب')} <ArrowUpLeft size={16} />
            </Link>
          </>
        )}
        <p className="landing-rating">
          <span>★★★★★</span> <b>{t('ناصح للمصريين')}</b>
        </p>
      </div>
      <div className="landing-hero-art" aria-hidden="true">
        <div className="landing-hero-wave" />
        <div className="landing-phone">
          <div className="landing-phone-top"><span>9:41</span><span>●●●</span></div>
          <div className="landing-phone-greeting">{t('ناصح')} <span>◉</span></div>
          <div className="landing-phone-balance">
            <small>{t('صافي الرصيد')}</small><strong>8,420 <small>{t('ج.م')}</small></strong>
            <span className="landing-phone-line" />
          </div>
          <div className="landing-phone-stats"><span>{t('دخل الشهر')} <b>12,000</b></span><span>{t('المصروف')} <b>3,580</b></span></div>
          <div className="landing-phone-list"><span>{t('أكل وطلبات')}</span><bdi>{formatSigned(-35000)} {t('ج.م')}</bdi></div>
          <div className="landing-phone-list"><span>{t('مواصلات')}</span><bdi>{formatSigned(-12000)} {t('ج.م')}</bdi></div>
          <div className="landing-phone-bottom">⌂ <span>＋</span> ◷</div>
        </div>
        <div className="landing-float landing-float-sms" dir="ltr"><small>CIB</small><b>Card 7713 charged EGP 350.00 at WATANIA PETROL</b></div>
        <div className="landing-float landing-float-done">✓ {t('اتسجلت · بنزين')}</div>
        <div className="landing-float landing-float-income">{t('دخل الشهر')} <strong>12,000 {t('ج.م')}</strong></div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const t = useLandingText();
  const steps = [
    [
      'ادفع زي ما انت متعود',
      'بالكارت، إنستاباي، فودافون كاش أو كاش.',
    ],
    [
      'ناصح يسجّل ويصنّف',
      'يقرا الرسالة على موبايلك بعد إذنك، ويسجّلها في ثانية.',
    ],
    ['اعرف تقدر تصرف كام', 'كل يوم رقم واحد واضح لحد المرتب.'],
  ] as const;
  return (
    <section id="how" className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('3 خطوات، وبعدها خلاص')}</h2>
        <p>{t('مش محتاج تفتكر تكتب حاجة. ناصح بيشتغل في الخلفية وانت عايش حياتك.')}</p>
      </div>
      <div className="landing-grid-three">
        {steps.map(([title, description], i) => (
          <article className="landing-tile" key={title}>
            <div className="landing-step-title">
              <span>{i + 1}</span>
              <h3>{t(title)}</h3>
            </div>
            <p>{t(description)}</p>
            <div className="landing-example">
              {i === 0 && <div className="landing-step-sms" dir="ltr"><span>CIB <small>9:41</small></span><p>Card 7713 charged EGP 350.00 at WATANIA PETROL</p></div>}
              {i === 1 && <div className="landing-step-transaction"><div className="landing-step-transaction-row"><span className="landing-step-icon">⛽</span><span><b>{t('بنزين')}</b><small>{t('مواصلات')} · CIB</small></span><bdi>{formatSigned(-35000)} {t('ج.م')}</bdi></div><div className="landing-step-confirm">{t('اتسجلت في ثانية')} ✓</div></div>}
              {i === 2 && <div className="landing-step-allowance"><div><span>{t('تقدر تصرف النهارده')}</span><small>{t('خطة ديسمبر')}</small></div><strong>420</strong><small>{t('من 600 ج.م')}</small><span className="landing-step-progress"><i /></span></div>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Features() {
  const t = useLandingText();
  return (
    <section id="features" className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('كل فلوسك في مكان واحد')}</h2>
        <p>{t('من المصروف اليومي لحد الدهب والجمعية والعيلة. وناصح بيفهمك بالمصري.')}</p>
      </div>
      <div className="landing-feature-top">
        <article className="landing-tile landing-assistant">
          <h3>{t('اسأل ناصح، بالمصري')}</h3>
          <p>{t('اسأله عن مصاريفك وأهدافك. بيرد من أرقامك لما تفعّل الخدمة.')}</p>
          <div className="landing-chat">{t('أقدر أشتري موبايل بـ 15 ألف؟')}</div>
          <div className="landing-chat-reply">
            {t('راجع القسط المناسب لأهدافك ومصاريف الطوارئ.')}
          </div>
        </article>
        <article className="landing-tile">
          <h3>{t('ميزانيات بتنبّهك')}</h3>
          <p>{t('تابع صرفك وقارن كل فئة بالحد اللي حددته.')}</p>
          <div className="landing-bars">
            {(
              [
                ['أكل وطلبات', '2,050 / 2,500'],
                ['مواصلات', '1,080 / 1,000'],
                ['ترفيه', '380 / 850'],
              ] as const
            ).map(([label, amount]) => (
              <div key={label}>
                <span>{t(label)}</span>
                <small dir="ltr">{amount}</small>
                <i />
              </div>
            ))}
          </div>
        </article>
      </div>
      <div className="landing-grid-three landing-feature-cards">
        <article className="landing-tile landing-gold">
          <h3>{t('دهبك وثروتك')}</h3>
          <p>{t('تابع الدهب والأسهم والشهادات والأصول في مكان واحد.')}</p>
          <b>
            186,400 <small>{t('ج.م صافي')}</small>
          </b>
        </article>
        <article className="landing-tile">
          <h3>{t('الديون والجمعيات')}</h3>
          <p>{t('سجّل السلف وراجع كشف الحساب.')}</p>
          <div className="landing-mini-row">
            {t('أحمد سامي')} <bdi>{formatSigned(250000)} {t('ج.م')}</bdi>
          </div>
          <div className="landing-mini-row">
            {t('كريم · الجمعية')} <bdi>{formatSigned(-120000)} {t('ج.م')}</bdi>
          </div>
        </article>
        <article className="landing-tile landing-mint">
          <h3>{t('أهداف بتتحقق')}</h3>
          <p>{t('حدد الهدف وتابع اللي جمعته كل شهر.')}</p>
          <div className="landing-goal-line">
            {t('مصيف الساحل')} <b>81%</b>
          </div>
          <div className="landing-goal-line">
            {t('صندوق الطوارئ')} <b>60%</b>
          </div>
        </article>
      </div>
      <div className="landing-grid-four landing-feature-cards">
        {miniFeatures.map(([Icon, title, description]) => (
          <article key={title} className="landing-tile">
            <Icon size={23} />
            <h3>{t(title)}</h3>
            <p>{t(description)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function Security() {
  const t = useLandingText();
  return (
    <section id="security" className="landing-security">
      <div className="landing-wrap landing-security-inner">
        <div>
          <Shield size={30} />
          <h2>
            {t('ناصح بيقرا بس.')}
            <br />
            {t('عمره ما بيحرّك فلوسك.')}
          </h2>
          <p>{t('مفيش ربط بحسابك في البنك ومفيش باسورد. إنت بتختار البيانات اللي تسجلها.')}</p>
        </div>
        <div className="landing-security-grid">
          {security.map(([Icon, title, desc]) => (
            <article key={title}>
              <Icon size={20} />
              <h3>{t(title)}</h3>
              <p>{t(desc)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Reviews() {
  const t = useLandingText();
  const [selected, setSelected] = useState(0);
  const reviews = [
    ['أول مرة أعرف فلوسي بتروح فين من غير ما أقعد أكتب كل حاجة.', 'منى خ.'],
    ['موضوع تقدر تصرف كام النهارده غيّر طريقتي في الصرف.', 'أحمد س.'],
    ['الجمعية والسلف مع صحابي كانت دايمًا لخبطة.', 'كريم م.'],
  ] as const;
  return (
    <section className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('الناس بتقول إيه')}</h2>
        <p>{t('أمثلة توضيحية لتجربة الاستخدام.')}</p>
      </div>
      <div className="landing-grid-three landing-reviews">
        {reviews.map(([quote, name], i) => (
          <article className="landing-tile" data-selected={i === selected} key={name}>
            <span className="landing-stars">★★★★★</span>
            <p>«{t(quote)}»</p>
            <b>{t(name)}</b>
          </article>
        ))}
      </div>
      <div className="landing-review-dots">
        {reviews.map(([, name], i) => (
          <button
            key={name}
            type="button"
            aria-label={`${t('عرض المثال')} ${i + 1}`}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
          />
        ))}
      </div>
    </section>
  );
}

function Plans({ waitlist }: { waitlist: boolean }) {
  const t = useLandingText();
  const plans = [
    { title: 'مجاني', description: 'كل مميزات ناصح مجانًا', points: ['حسابات وعمليات وميزانيات وأهداف', 'عيلة وديون وجمعيات واستثمارات'], featured: false },
    { title: 'بريميوم', description: 'ذكاء اصطناعي يساعدك أكتر', points: ['اسأل ناصح بلا حدود', 'قراءة الإيصالات بالذكاء الاصطناعي', 'تسجيل صوتي بالذكاء الاصطناعي', 'باقي مميزات ناصح مجانية للكل'], featured: true },
  ] as const;
  return (
    <section id="plans" className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('ابدأ ببلاش')}</h2>
        <p>{t('كل مميزات ناصح مجانًا. بريميوم للذكاء الاصطناعي بس.')}</p>
      </div>
      <div className="landing-pricing">
        {plans.map(({ title, description, points, featured }) => (
          <article className={`landing-tile landing-price-card ${featured ? 'landing-assistant' : ''}`} key={title}>
            <h3>{t(title)}</h3>
            <p>{t(description)}</p>
            <ul>{points.map((point) => <li key={point}><Check size={16} aria-hidden />{t(point)}</li>)}</ul>
            {waitlist ? <a className="landing-price-action" href="#waitlist">{t('انضم لقايمة الانتظار')}</a> : <Link className="landing-price-action" to="/signin">{t('ابدأ على الويب')}</Link>}
          </article>
        ))}
      </div>
    </section>
  );
}

function FAQ() {
  const t = useLandingText();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="landing-faq">
      <div className="landing-wrap landing-faq-inner">
        <div>
          <h2>{t('أسئلة بتتسأل كتير')}</h2>
          <p>{t('راجع إجابات الأسئلة الشائعة عن ناصح.')}</p>
          <Link className="landing-outline-button" to="/help">
            <MessageSquare size={16} /> {t('مركز المساعدة')}
          </Link>
        </div>
        <div className="landing-questions">
          {questions.map(([q, a], i) => (
            <article key={q}>
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? null : i)}
              >
                {t(q)}
                <span>{open === i ? '×' : '+'}</span>
              </button>
              {open === i && <p>{t(a)}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  return (
    <LandingLocale.Provider value={locale}>
      <LandingContent
        locale={locale}
        changeLocale={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
      />
    </LandingLocale.Provider>
  );
}

function LandingContent({ locale, changeLocale }: { locale: Locale; changeLocale: () => void }) {
  const t = useLandingText();
  const waitlist = useWaitlistFlag();
  return (
    <main className="landing" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
      <LandingNav locale={locale} changeLocale={changeLocale} waitlist={waitlist} />
      <Hero waitlist={waitlist} />
      <section className="landing-banks landing-wrap">
        <p>{t('بيقرأ رسايل البنوك والمحافظ المصرية')}</p>
        <div>
          {['CIB', 'البنك الأهلي', 'بنك مصر', 'QNB', 'إنستاباي', 'فودافون كاش'].map((bank) => (
            <b key={bank}>{t(bank)}</b>
          ))}
        </div>
      </section>
      <HowItWorks />
      <Features />
      <Security />
      <Reviews />
      {waitlist && <WaitlistSection />}
      <Plans waitlist={waitlist} />
      <FAQ />
      <section className="landing-wrap landing-final-wrap">
        <div className="landing-final">
          <div>
            <h2>
              {t('ابدأ الشهر الجاي')}
              <br />
              {t('وانت عارف فلوسك راحت فين.')}
            </h2>
            <p>{t('ابدأ مع ناصح ببلاش. الإعداد بياخد دقيقتين.')}</p>
            {waitlist ? (
              <WaitlistButton light />
            ) : (
              <>
                <StoreLinks light />
                <Link className="landing-final-link" to="/signin">
                  {t('ابدأ على الويب')} <ChevronDown size={16} />
                </Link>
              </>
            )}
          </div>
          <div className="landing-final-phone" aria-hidden="true"><div className="landing-phone"><div className="landing-phone-top"><span>9:41</span><span>●●●</span></div><div className="landing-phone-greeting">{t('ناصح')} <span>◉</span></div><div className="landing-phone-balance"><small>{t('تقدر تصرف النهارده')}</small><strong>420 <small>{t('ج.م')}</small></strong><span className="landing-phone-line" /></div><div className="landing-phone-stats"><span>{t('دخل الشهر')} <b>12,000</b></span><span>{t('المصروف')} <b>3,580</b></span></div><div className="landing-phone-list"><span>{t('أكل وطلبات')}</span><bdi>{formatSigned(-35000)} {t('ج.م')}</bdi></div><div className="landing-phone-list"><span>{t('مواصلات')}</span><bdi>{formatSigned(-12000)} {t('ج.م')}</bdi></div><div className="landing-phone-bottom">⌂ <span>＋</span> ▷</div></div></div>
        </div>
      </section>
      <footer className="landing-footer">
        <div className="landing-wrap">
          <div className="landing-footer-main">
            <div>
              <Logo lockup />
              <p>{t('مستشارك المالي اللي بيتكلم مصري.')}</p>
            </div>
            <nav aria-label={t('روابط ناصح')}>
              <a href="#features">{t('المميزات')}</a>
              <a href="#plans">{t('الأسعار والخطط')}</a>
              <Link to="/signin">{t('ناصح للويب')}</Link>
              <Link to="/help">{t('مركز المساعدة')}</Link>
              <Link to="/privacy">{t('الخصوصية')}</Link>
            </nav>
          </div>
          <div className="landing-footer-bottom">
            {t('© 2026 ناصح. كل الحقوق محفوظة.')} <Link to="/terms">{t('الشروط')}</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
