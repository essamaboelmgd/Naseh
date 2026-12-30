import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import {
  messageFor,
  patchAdminPlansByCode,
  postAdminPlans,
  unwrap,
  type CreateSubscriptionPlan,
  type PlanLimits,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { AdminPlan } from './PlansPage';
import { FormGrid, FormSection, SwitchRow } from './parts/form';
import { piastresOf, poundsText, wholeNumber } from './parts/form-values';
import { useAdminMutation } from './parts/queries';

type CountKey =
  | 'accounts'
  | 'budgets'
  | 'goals'
  | 'holdings'
  | 'bankSenders'
  | 'aiQuestionsPerMonth'
  | 'familyMembers';
type FlagKey = Exclude<keyof PlanLimits, CountKey>;

const COUNTS: { key: CountKey; label: string }[] = [
  { key: 'aiQuestionsPerMonth', label: 'أسئلة لناصح في الشهر' },
  { key: 'accounts', label: 'الحسابات' },
  { key: 'budgets', label: 'الميزانيات' },
  { key: 'goals', label: 'الأهداف' },
  { key: 'holdings', label: 'الاستثمارات' },
  { key: 'bankSenders', label: 'البنوك اللي بتتقري رسايلها' },
  { key: 'familyMembers', label: 'أفراد العيلة' },
];
const FLAGS: { key: FlagKey; label: string }[] = [
  { key: 'receiptScan', label: 'قراية الإيصالات بالذكاء الاصطناعي' },
  { key: 'statementImport', label: 'استيراد كشف حساب' },
  { key: 'exports', label: 'تصدير البيانات' },
  { key: 'fullHistory', label: 'كل السجل القديم' },
];
/** Every feature is free except the AI ones, so a new plan starts open. */
const OPEN_LIMITS: PlanLimits = {
  accounts: null,
  budgets: null,
  goals: null,
  holdings: null,
  bankSenders: null,
  aiQuestionsPerMonth: 100,
  familyMembers: null,
  statementImport: true,
  receiptScan: true,
  exports: true,
  fullHistory: true,
};
const MAX_DAYS = 3660;
const MAX_LIMIT = 100_000;

const textOf = (limits: PlanLimits) =>
  Object.fromEntries(COUNTS.map(({ key }) => [key, limits[key]?.toString() ?? ''])) as Record<
    CountKey,
    string
  >;

export function PlanForm({ plan, onClose }: { plan: AdminPlan | null; onClose: () => void }) {
  const { t } = useTranslation();
  const start = plan?.limits ?? OPEN_LIMITS;
  const [text, setText] = useState({
    name: plan?.name ?? '',
    nameEn: plan?.nameEn ?? '',
    description: plan?.description ?? '',
    descriptionEn: plan?.descriptionEn ?? '',
    monthly: poundsText(plan?.monthlyPrice ?? 0),
    yearly: poundsText(plan?.yearlyPrice ?? 0),
    customDays: plan?.customDays?.toString() ?? '',
    customPrice: plan?.customPrice ? poundsText(plan.customPrice) : '',
    sortOrder: String(plan?.sortOrder ?? 10),
  });
  const [counts, setCounts] = useState(() => textOf(start));
  const [flags, setFlags] = useState(start);
  const [active, setActive] = useState(plan?.active ?? false);
  const [highlighted, setHighlighted] = useState(plan?.highlighted ?? false);
  const [problem, setProblem] = useState<string | null>(null);
  const free = plan?.code === 'FREE';

  const field = (key: keyof typeof text) => ({
    value: text[key],
    onChange: (event: { target: { value: string } }) =>
      setText((previous) => ({ ...previous, [key]: event.target.value })),
  });

  const save = useAdminMutation(
    ({ sortOrder, ...body }: CreateSubscriptionPlan & { sortOrder: number }) =>
      plan
        ? unwrap(patchAdminPlansByCode({ path: { code: plan.code }, body: { ...body, sortOrder } }))
        : unwrap(postAdminPlans({ body })),
    onClose,
  );

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const monthlyPrice = piastresOf(text.monthly);
    const yearlyPrice = piastresOf(text.yearly);
    const customDays = text.customDays ? wholeNumber(text.customDays, 1, MAX_DAYS) : null;
    const customPrice = text.customPrice ? piastresOf(text.customPrice) : null;
    const sortOrder = wholeNumber(text.sortOrder, 0, 1000);
    const limits = { ...flags };
    for (const { key } of COUNTS) {
      const value = counts[key] === '' ? null : wholeNumber(counts[key], 0, MAX_LIMIT);
      if (counts[key] !== '' && value === null) {
        setProblem(t('الحدود لازم تكون أرقام صحيحة، أو فاضية.'));
        return;
      }
      limits[key] = value;
    }
    if (monthlyPrice === null || yearlyPrice === null || sortOrder === null) {
      setProblem(t('راجع الأسعار والترتيب: لازم أرقام صحيحة.'));
      return;
    }
    if (
      Boolean(text.customDays) !== Boolean(text.customPrice) ||
      (text.customDays && !customDays)
    ) {
      setProblem(t('المدة الخاصة محتاجة عدد أيام وسعر مع بعض.'));
      return;
    }
    setProblem(null);
    save.mutate({
      name: text.name.trim(),
      nameEn: text.nameEn.trim(),
      description: text.description.trim(),
      descriptionEn: text.descriptionEn.trim(),
      monthlyPrice,
      yearlyPrice,
      customDays,
      customPrice,
      sortOrder,
      active,
      highlighted,
      limits,
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={plan ? `${t('عدّل باقة')} ${plan.name}` : t('باقة جديدة')}
      className="sm:w-[min(720px,calc(100vw-24px))]"
    >
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <FormGrid>
          <Input label={t('الاسم بالعربي')} required maxLength={40} {...field('name')} />
          <Input
            label={t('الاسم بالإنجليزي')}
            required
            dir="ltr"
            maxLength={40}
            {...field('nameEn')}
          />
          <Input label={t('الوصف بالعربي')} maxLength={160} {...field('description')} />
          <Input
            label={t('الوصف بالإنجليزي')}
            dir="ltr"
            maxLength={160}
            {...field('descriptionEn')}
          />
        </FormGrid>
        {!free && (
          <FormSection title={t('السعر والمدة')}>
            <p className="-mt-2 text-caption text-ink-600">
              {t('السعر 0 معناه إن المدة دي مش بتتباع.')}
            </p>
            <FormGrid>
              <Input
                label={t('سعر الشهر')}
                inputMode="decimal"
                addon={t('ج.م')}
                {...field('monthly')}
              />
              <Input
                label={t('سعر السنة')}
                inputMode="decimal"
                addon={t('ج.م')}
                {...field('yearly')}
              />
              <Input
                label={t('مدة خاصة بالأيام (اختياري)')}
                inputMode="numeric"
                {...field('customDays')}
              />
              <Input
                label={t('سعر المدة الخاصة')}
                inputMode="decimal"
                addon={t('ج.م')}
                {...field('customPrice')}
              />
            </FormGrid>
          </FormSection>
        )}
        <FormSection title={t('اللي الباقة بتديه')}>
          <p className="-mt-2 text-caption text-ink-600">{t('سيب الخانة فاضية = بلا حد.')}</p>
          <FormGrid>
            {COUNTS.map(({ key, label }) => (
              <Input
                key={key}
                label={t(label)}
                inputMode="numeric"
                placeholder={t('بلا حد')}
                value={counts[key]}
                onChange={(event) =>
                  setCounts((previous) => ({ ...previous, [key]: event.target.value }))
                }
              />
            ))}
          </FormGrid>
          {FLAGS.map(({ key, label }) => (
            <SwitchRow
              key={key}
              label={t(label)}
              checked={flags[key]}
              onChange={(value) => setFlags((previous) => ({ ...previous, [key]: value }))}
            />
          ))}
        </FormSection>
        {!free && (
          <FormSection title={t('العرض')}>
            <SwitchRow
              label={t('ظاهرة للبيع')}
              hint={t('الناس تقدر تشوفها وتشتريها.')}
              checked={active}
              onChange={setActive}
            />
            <SwitchRow
              label={t('مميزة')}
              hint={t('بتظهر بإطار أخضر وزرار واضح.')}
              checked={highlighted}
              onChange={setHighlighted}
            />
            {plan && (
              <Input
                label={t('الترتيب')}
                hint={t('الرقم الأصغر بيظهر الأول.')}
                inputMode="numeric"
                {...field('sortOrder')}
              />
            )}
          </FormSection>
        )}
        <ErrorNote message={problem ?? (save.error ? messageFor(save.error) : null)} />
        <Button type="submit" block loading={save.isPending} disabled={save.isPending}>
          {t('احفظ الباقة')}
        </Button>
      </form>
    </Dialog>
  );
}
