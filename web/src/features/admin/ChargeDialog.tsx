import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { chipClass } from '@/components/ui/chip-style';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { daysWord } from '@/features/recurring/recurring-labels';
import { messageFor, postAdminOrders, unwrap, type CustomCharge } from '@/lib/api/client';
import { formatPiastres } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { PersonPicker, type ChargePerson } from './parts/PersonPicker';
import { FormGrid } from './parts/form';
import { piastresOf, wholeNumber } from './parts/form-values';
import { useAdminMutation, useAdminPlans } from './parts/queries';

const QUICK_DAYS = [7, 30, 90, 365];
const MAX_DAYS = 3660;

/** Gives one person a plan by hand: any length, any amount, or free. */
export function ChargeDialog({
  onClose,
  person: fixedPerson,
}: {
  onClose: () => void;
  person?: ChargePerson;
}) {
  const { t } = useTranslation();
  const [id] = useState(() => crypto.randomUUID());
  const [person, setPerson] = useState<ChargePerson | null>(fixedPerson ?? null);
  const [planCode, setPlanCode] = useState('');
  const [days, setDays] = useState('30');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [note, setNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const plans = useAdminPlans();
  const sellable = plans.data?.plans.filter((plan) => plan.code !== 'FREE') ?? [];
  const plan = sellable.find((item) => item.code === planCode) ?? sellable[0];
  const dayCount = wholeNumber(days, 1, MAX_DAYS);
  const piastres = piastresOf(amount);
  const charge = useAdminMutation(
    (body: CustomCharge) => unwrap(postAdminOrders({ body })),
    onClose,
  );
  const ready = person && plan && dayCount !== null && piastres !== null;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || charge.isPending) return;
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    charge.mutate({
      id,
      userId: person.id,
      planCode: plan.code,
      days: dayCount,
      amount: piastres,
      ...(method.trim() ? { method: method.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
  };
  return (
    <Dialog open onClose={onClose} title={t('شحن مخصص')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {reviewing && ready ? (
          <p role="status" className="rounded-field bg-brand-50 p-4 text-body-strong">
            {`${t('هتفعّل باقة')} ${plan.name} ${t('لـ')} ${person.label} ${t('لمدة')} ${daysWord(dayCount)}، `}
            {piastres === 0
              ? t('هدية من غير فلوس.')
              : `${t('وهتسجّل إيراد')} ${formatPiastres(piastres)}.`}
          </p>
        ) : (
          <>
            {!fixedPerson && <PersonPicker person={person} onPick={setPerson} />}
            <Select
              label={t('الباقة')}
              value={plan?.code ?? ''}
              onChange={(event) => setPlanCode(event.target.value)}
              options={sellable.map((item) => ({ value: item.code, label: item.name }))}
            />
            <ErrorNote message={plans.error ? messageFor(plans.error) : null} />
            <div className="flex flex-col gap-2">
              <Input
                label={t('عدد الأيام')}
                inputMode="numeric"
                value={days}
                onChange={(event) => setDays(event.target.value)}
                error={dayCount === null ? t('اكتب عدد من 1 لـ 3660') : undefined}
              />
              <div className="flex flex-wrap gap-2">
                {QUICK_DAYS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={chipClass(days === String(value))}
                    aria-pressed={days === String(value)}
                    onClick={() => setDays(String(value))}
                  >
                    {daysWord(value)}
                  </button>
                ))}
              </div>
            </div>
            <FormGrid>
              <Input
                label={t('المبلغ اللي وصلك')}
                inputMode="decimal"
                addon={t('ج.م')}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                hint={t('اكتب 0 لو هدية.')}
              />
              <Input
                label={t('وصلك إزاي (اختياري)')}
                maxLength={60}
                value={method}
                onChange={(event) => setMethod(event.target.value)}
              />
            </FormGrid>
            <Input
              label={t('ملاحظة (اختياري)')}
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </>
        )}
        <ErrorNote message={charge.error ? messageFor(charge.error) : null} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={charge.isPending} disabled={!ready || charge.isPending}>
            {t(reviewing ? 'أكّد وفعّل' : 'راجع قبل التفعيل')}
          </Button>
          {reviewing && (
            <Button variant="ghost" disabled={charge.isPending} onClick={() => setReviewing(false)}>
              {t('عدّل')}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
