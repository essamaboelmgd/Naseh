import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import {
  messageFor,
  patchAdminPromoCodesById,
  postAdminPromoCodes,
  unwrap,
  type CreatePromoCode,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { PromoCode } from './PromoCodesPage';
import { FormGrid, SwitchRow } from './parts/form';
import {
  fromLocalInput,
  piastresOf,
  poundsText,
  toLocalInput,
  wholeNumber,
} from './parts/form-values';
import { useAdminMutation, useAdminPlans } from './parts/queries';
import { generatePromoCode } from './promo-code';

const MAX_DAYS = 3660;
const MAX_USES = 1_000_000;

export function PromoForm({
  code,
  gift,
  onClose,
}: {
  code: PromoCode | null;
  gift: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const plans = useAdminPlans();
  const [name, setName] = useState(code?.code ?? '');
  const [kind, setKind] = useState<CreatePromoCode['kind']>(
    code?.kind ?? (gift ? 'SIGNUP_GIFT' : 'DISCOUNT_PERCENT'),
  );
  const [value, setValue] = useState(
    !code ? '' : code.kind === 'DISCOUNT_AMOUNT' ? poundsText(code.value) : String(code.value),
  );
  const [planCode, setPlanCode] = useState(code?.planCode ?? '');
  const [days, setDays] = useState(String(code?.days ?? 30));
  const [maxUses, setMaxUses] = useState(code?.maxUses?.toString() ?? '');
  const [startsAt, setStartsAt] = useState(toLocalInput(code?.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(code?.endsAt));
  const [active, setActive] = useState(code?.active ?? true);
  const [problem, setProblem] = useState<string | null>(null);
  const sellable = plans.data?.plans.filter((plan) => plan.code !== 'FREE') ?? [];
  const chosenPlan = planCode || (gift ? (sellable[0]?.code ?? '') : '');
  const used = Boolean(code && code.uses > 0);
  const save = useAdminMutation(
    (body: CreatePromoCode) =>
      code
        ? unwrap(patchAdminPromoCodesById({ path: { id: code.id }, body }))
        : unwrap(postAdminPromoCodes({ body })),
    onClose,
  );
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount =
      kind === 'SIGNUP_GIFT'
        ? 0
        : kind === 'DISCOUNT_PERCENT'
          ? wholeNumber(value, 1, 100)
          : piastresOf(value);
    const dayCount = gift ? wholeNumber(days, 1, MAX_DAYS) : null;
    const uses = maxUses ? wholeNumber(maxUses, 1, MAX_USES) : null;
    const from = fromLocalInput(startsAt);
    const to = fromLocalInput(endsAt);
    if (amount === null || (kind === 'DISCOUNT_AMOUNT' && amount === 0)) {
      setProblem(t(kind === 'DISCOUNT_PERCENT' ? 'النسبة من 1 لـ 100.' : 'اكتب مبلغ صحيح'));
      return;
    }
    if ((gift && dayCount === null) || (maxUses && uses === null)) {
      setProblem(t('راجع عدد الأيام وعدد الاستخدامات.'));
      return;
    }
    if (from && to && from >= to) {
      setProblem(t('النهاية لازم تكون بعد البداية.'));
      return;
    }
    setProblem(null);
    save.mutate({
      code: name.trim(),
      kind,
      value: amount,
      planCode: chosenPlan || null,
      days: dayCount,
      maxUses: uses,
      startsAt: from,
      endsAt: to,
      active,
    });
  };
  const title = code ? 'عدّل الكود' : gift ? 'كوبون تسجيل جديد' : 'كود خصم جديد';
  return (
    <Dialog open onClose={onClose} title={t(title)}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              label={t('الكود')}
              dir="ltr"
              required
              minLength={3}
              maxLength={32}
              autoComplete="off"
              disabled={Boolean(code)}
              value={name}
              onChange={(event) => setName(event.target.value.toUpperCase())}
            />
          </div>
          {!code && (
            <Button variant="secondary" onClick={() => setName(generatePromoCode())}>
              {t('ولّد كود')}
            </Button>
          )}
        </div>
        {!gift && !code && (
          <Segmented
            label={t('نوع الخصم')}
            block
            value={kind}
            onChange={setKind}
            options={[
              { value: 'DISCOUNT_PERCENT', label: t('نسبة %') },
              { value: 'DISCOUNT_AMOUNT', label: t('مبلغ ثابت') },
            ]}
          />
        )}
        <FormGrid>
          {gift ? (
            <Input
              label={t('أيام الهدية')}
              inputMode="numeric"
              required
              disabled={used}
              value={days}
              onChange={(event) => setDays(event.target.value)}
            />
          ) : (
            <Input
              label={t('الخصم')}
              inputMode="decimal"
              required
              disabled={used}
              addon={kind === 'DISCOUNT_PERCENT' ? '%' : t('ج.م')}
              hint={used ? t('الكود اتستخدم، فقيمته ثابتة.') : ''}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          )}
          <Select
            label={t('الباقة')}
            value={chosenPlan}
            disabled={used}
            onChange={(event) => setPlanCode(event.target.value)}
            options={[
              ...(gift ? [] : [{ value: '', label: t('أي باقة') }]),
              ...sellable.map((plan) => ({ value: plan.code, label: plan.name })),
            ]}
          />
          <Input
            label={t('يبدأ (اختياري)')}
            type="datetime-local"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
          <Input
            label={t('ينتهي (اختياري)')}
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
          />
          <Input
            label={t('كام شخص يقدر يستخدمه')}
            inputMode="numeric"
            placeholder={t('بلا حد')}
            value={maxUses}
            onChange={(event) => setMaxUses(event.target.value)}
          />
        </FormGrid>
        <SwitchRow label={t('الكود شغال')} checked={active} onChange={setActive} />
        <ErrorNote message={problem ?? (save.error ? messageFor(save.error) : null)} />
        <Button type="submit" block loading={save.isPending} disabled={save.isPending}>
          {t('احفظ')}
        </Button>
      </form>
    </Dialog>
  );
}
