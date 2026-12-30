import { Check, Minus } from 'lucide-react';
import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Plan, QuoteRequest } from '@/lib/api/client';
import { planHighlights, soldTerms, yearlySaving } from '@/features/subscription/plan-copy';
import { FALLBACK_PLANS } from './fallback-plans';
import { LandingLocale, useLandingText, useWaitlistPath } from './landing-copy';
import './landing-plans.css';

type Term = QuoteRequest['term'];

const TERMS: Record<Term, string> = { MONTH: 'شهري', YEAR: 'سنوي', CUSTOM: 'مدة خاصة' };
const TERM_ORDER: readonly Term[] = ['MONTH', 'YEAR', 'CUSTOM'];

const pounds = (piastres: number) => Math.round(piastres / 100).toLocaleString('en-US');

/** The landing page is prerendered, so prices are read after mount; a failed read hides them. */
function usePlans() {
  const [plans, setPlans] = useState<readonly Plan[]>(FALLBACK_PLANS);
  useEffect(() => {
    let current = true;
    import('@/lib/api/client')
      .then(({ getPlans, unwrap }) => unwrap(getPlans()))
      .then((data) => {
        if (current && data.plans.length > 0) setPlans(data.plans);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);
  return plans;
}

export function LandingPlans({ waitlist }: { waitlist: boolean }) {
  const t = useLandingText();
  const plans = usePlans();
  const [term, setTerm] = useState<Term>('MONTH');
  const sold = new Set(plans.flatMap((plan) => soldTerms(plan).map(({ value }) => value)));
  const terms =
    sold.size > 0 ? TERM_ORDER.filter((value) => sold.has(value)) : TERM_ORDER.slice(0, 2);
  const shown = terms.includes(term) ? term : (terms[0] ?? 'MONTH');
  const saving = Math.max(0, ...plans.map(yearlySaving));
  const everything = [...new Set(plans.flatMap((plan) => planHighlights(plan.limits, t)))];

  return (
    <section id="plans" className="landing-section landing-wrap">
      <div className="landing-heading">
        <h2>{t('ابدأ ببلاش')}</h2>
        <p>{t('ادفع بس لو عايز الذكاء الاصطناعي.')}</p>
      </div>
      {terms.length > 1 && (
        <div className="landing-billing" role="group" aria-label={t('مدة الاشتراك')}>
          {terms.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={shown === value}
              onClick={() => setTerm(value)}
            >
              {t(TERMS[value])}
              {value === 'YEAR' && saving > 0 && (
                <span className="landing-billing-save">
                  {t('وفّر')} {saving}%
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="landing-plan-grid" data-plans={Math.min(plans.length, 3)}>
        {plans.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            term={shown}
            waitlist={waitlist}
            missing={
              plan.code === 'FREE'
                ? everything.filter((line) => !planHighlights(plan.limits, t).includes(line))
                : []
            }
          />
        ))}
      </div>
      <p className="landing-plan-footnote">
        {t('الأسعار بالجنيه المصري. بياناتك بتفضل بتاعتك في أي باقة.')}
      </p>
    </section>
  );
}

function PlanCard({
  plan,
  term,
  waitlist,
  missing,
}: {
  plan: Plan;
  term: Term;
  waitlist: boolean;
  missing: readonly string[];
}) {
  const t = useLandingText();
  const english = useContext(LandingLocale) === 'en';
  const waitlistPath = useWaitlistPath();
  const free = plan.code === 'FREE';
  const trial = plan.code === 'PREMIUM';
  return (
    <article className={`landing-plan ${plan.highlighted ? 'landing-plan-featured' : ''}`}>
      <header>
        <h3>{english ? plan.nameEn : plan.name}</h3>
        <p>{english ? plan.descriptionEn : plan.description}</p>
      </header>
      <PlanPrice plan={plan} term={term} />
      <Link
        className={`landing-plan-cta ${plan.highlighted ? 'landing-plan-cta-light' : ''}`}
        to={waitlist ? waitlistPath : '/signin'}
      >
        {t(
          waitlist
            ? 'انضم لقايمة الانتظار'
            : free
              ? 'ابدأ ببلاش'
              : trial
                ? 'جرّب 7 أيام ببلاش'
                : 'اشترك',
        )}
      </Link>
      {trial && <p className="landing-plan-note">{t('أول 7 أيام ببلاش، ومفيش تجديد تلقائي.')}</p>}
      <FeatureList items={planHighlights(plan.limits, t)} included />
      {missing.length > 0 && <FeatureList items={missing} included={false} />}
    </article>
  );
}

function PlanPrice({ plan, term }: { plan: Plan; term: Term }) {
  const t = useLandingText();
  if (plan.code === 'FREE')
    return (
      <p className="landing-plan-price">
        <strong>0</strong>
        <span>{t('ج.م · على طول')}</span>
      </p>
    );
  const sold = soldTerms(plan);
  const price = sold.find(({ value }) => value === term)?.price;
  if (price === undefined && sold.length > 0)
    return <p className="landing-plan-price">{t('مش متاحة بالمدة دي')}</p>;
  const unit =
    term === 'MONTH'
      ? t('ج.م في الشهر')
      : term === 'YEAR'
        ? t('ج.م في السنة')
        : `${t('ج.م لمدة')} ${plan.customDays} ${t('يوم')}`;
  return (
    <>
      <p className="landing-plan-price" aria-live="polite">
        <strong>{price === undefined ? '—' : pounds(price)}</strong>
        <span>{unit}</span>
      </p>
      {term === 'YEAR' && price !== undefined && (
        <p className="landing-plan-note">
          {t('يعني')} {pounds(price / 12)} {t('ج.م في الشهر')}
        </p>
      )}
    </>
  );
}

function FeatureList({ items, included }: { items: readonly string[]; included: boolean }) {
  const t = useLandingText();
  const Icon = included ? Check : Minus;
  return (
    <ul className="landing-plan-features">
      {items.map((item) => (
        <li key={item} data-included={included}>
          <Icon size={16} strokeWidth={2.5} aria-hidden />
          <span>
            {!included && <span className="sr-only">{t('مش موجود في الباقة دي:')} </span>}
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}
