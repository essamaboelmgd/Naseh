import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Check, Minus, Sparkles } from 'lucide-react';
import { useLandingText, useWaitlistPath } from './landing-copy';
import './landing-plans.css';

type Billing = 'monthly' | 'yearly';

interface PremiumPrice {
  monthly: number;
  yearly: number;
}

const FREE_FEATURES = [
  'حسابات وعمليات بلا حدود',
  'قراءة رسايل البنك والمحفظة تلقائي على أندرويد',
  'ميزانيات وأهداف وخطة يومية',
  'العيلة والديون والجمعيات',
  'دهب وأسهم وشهادات في مكان واحد',
  'استيراد كشف الحساب وتصدير بياناتك',
];

const AI_FEATURES = [
  'اسأل ناصح بلا حدود',
  'قراءة الإيصالات بالذكاء الاصطناعي',
  'تسجيل صوتي بالذكاء الاصطناعي',
];

const PREMIUM_EXTRAS = ['إجابات مبنية على أرقامك الحقيقية'];

/** The landing page is prerendered, so prices are read after mount; a failed read hides them. */
function usePremiumPrice() {
  const [price, setPrice] = useState<PremiumPrice | null>(null);
  useEffect(() => {
    let current = true;
    import('@/lib/api/client')
      .then(({ getPlans, unwrap }) => unwrap(getPlans()))
      .then(({ plans }) => {
        const premium = plans.find((plan) => plan.code === 'PREMIUM');
        if (current && premium) {
          setPrice({ monthly: premium.monthlyPrice / 100, yearly: premium.yearlyPrice / 100 });
        }
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);
  return price;
}

const pounds = (value: number) => Math.round(value).toLocaleString('en-US');

function FeatureList({ items, included }: { items: string[]; included: boolean }) {
  const t = useLandingText();
  const Icon = included ? Check : Minus;
  return (
    <ul className="landing-plan-features">
      {items.map((item) => (
        <li key={item} data-included={included}>
          <Icon size={16} strokeWidth={2.5} aria-hidden />
          <span>
            {!included && <span className="sr-only">{t('مش موجود في الخطة دي:')} </span>}
            {t(item)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function PlanAction({ waitlist, featured }: { waitlist: boolean; featured: boolean }) {
  const waitlistPath = useWaitlistPath();
  const t = useLandingText();
  const className = `landing-plan-cta ${featured ? 'landing-plan-cta-light' : ''}`;
  if (waitlist) {
    return (
      <Link className={className} to={waitlistPath}>
        {t('انضم لقايمة الانتظار')}
      </Link>
    );
  }
  return (
    <Link className={className} to="/signin">
      {t(featured ? 'جرّب 7 أيام ببلاش' : 'ابدأ ببلاش')}
    </Link>
  );
}

export function LandingPlans({ waitlist }: { waitlist: boolean }) {
  const t = useLandingText();
  const [billing, setBilling] = useState<Billing>('monthly');
  const price = usePremiumPrice();
  const saving = price ? Math.round((1 - price.yearly / (price.monthly * 12)) * 100) : null;
  const shown = price ? (billing === 'monthly' ? price.monthly : price.yearly) : null;

  return (
    <section id="plans" className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('ابدأ ببلاش')}</h2>
        <p>{t('كل مميزات ناصح مجانًا. بريميوم للذكاء الاصطناعي بس.')}</p>
      </div>

      <div className="landing-billing" role="group" aria-label={t('طريقة الدفع')}>
        {(['monthly', 'yearly'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={billing === option}
            onClick={() => setBilling(option)}
          >
            {t(option === 'monthly' ? 'شهري' : 'سنوي')}
            {option === 'yearly' && saving !== null && saving > 0 && (
              <span className="landing-billing-save">
                {t('وفّر')} {saving}%
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="landing-plan-grid">
        <article className="landing-plan">
          <header>
            <h3>{t('مجاني')}</h3>
            <p>{t('كل اللي تحتاجه عشان تفهم فلوسك وتمشي على خطة.')}</p>
          </header>
          <p className="landing-plan-price">
            <strong>0</strong>
            <span>{t('ج.م · على طول')}</span>
          </p>
          <PlanAction waitlist={waitlist} featured={false} />
          <FeatureList items={FREE_FEATURES} included />
          <FeatureList items={AI_FEATURES} included={false} />
        </article>

        <article className="landing-plan landing-plan-featured">
          <header>
            <h3>
              {t('بريميوم')}
              <span className="landing-plan-badge">
                <Sparkles size={14} aria-hidden /> {t('ذكاء اصطناعي')}
              </span>
            </h3>
            <p>{t('كل حاجة في المجاني، ومعاها ناصح بيرد عليك ويقرا إيصالاتك وصوتك.')}</p>
          </header>
          <p className="landing-plan-price" aria-live="polite">
            <strong>{shown === null ? '—' : pounds(shown)}</strong>
            <span>{t(billing === 'monthly' ? 'ج.م في الشهر' : 'ج.م في السنة')}</span>
          </p>
          {price && billing === 'yearly' && (
            <p className="landing-plan-note">
              {t('يعني')} {pounds(price.yearly / 12)} {t('ج.م في الشهر')}
            </p>
          )}
          <PlanAction waitlist={waitlist} featured />
          <p className="landing-plan-note">{t('أول 7 أيام ببلاش، وتقدر تلغي في أي وقت.')}</p>
          <FeatureList items={['كل مميزات المجاني', ...AI_FEATURES, ...PREMIUM_EXTRAS]} included />
        </article>
      </div>
      <p className="landing-plan-footnote">
        {t('الأسعار بالجنيه المصري. بياناتك بتفضل بتاعتك في أي خطة.')}
      </p>
    </section>
  );
}
