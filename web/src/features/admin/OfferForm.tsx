import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import {
  messageFor,
  patchAdminOffersById,
  postAdminOffers,
  unwrap,
  type CreateOffer,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { AdminOffer } from './OffersPage';
import { AUDIENCES, audienceOf } from './offer-audiences';
import { FormGrid, SwitchRow } from './parts/form';
import { fromLocalInput, toLocalInput, wholeNumber } from './parts/form-values';
import { useAdminMutation, useAdminPlans } from './parts/queries';

const MAX_DAYS = 3660;
const DEFAULT_RUN_MS = 30 * 86_400_000;

export function OfferForm({ offer, onClose }: { offer: AdminOffer | null; onClose: () => void }) {
  const { t } = useTranslation();
  const plans = useAdminPlans();
  const [name, setName] = useState(offer?.name ?? '');
  const [message, setMessage] = useState(offer?.message ?? '');
  const [audience, setAudience] = useState<CreateOffer['audience']>(offer?.audience ?? 'ALL_FREE');
  const [planCode, setPlanCode] = useState(offer?.planCode ?? '');
  const [days, setDays] = useState(String(offer?.days ?? 30));
  const [startsAt, setStartsAt] = useState(() =>
    toLocalInput(offer?.startsAt ?? new Date().toISOString()),
  );
  const [endsAt, setEndsAt] = useState(() =>
    toLocalInput(offer?.endsAt ?? new Date(Date.now() + DEFAULT_RUN_MS).toISOString()),
  );
  const [active, setActive] = useState(offer?.active ?? true);
  const [problem, setProblem] = useState<string | null>(null);
  const sellable = plans.data?.plans.filter((plan) => plan.code !== 'FREE') ?? [];
  const chosenPlan = planCode || (sellable[0]?.code ?? '');
  const save = useAdminMutation(
    (body: CreateOffer) =>
      offer
        ? unwrap(patchAdminOffersById({ path: { id: offer.id }, body }))
        : unwrap(postAdminOffers({ body })),
    onClose,
  );
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dayCount = wholeNumber(days, 1, MAX_DAYS);
    const from = fromLocalInput(startsAt);
    const to = fromLocalInput(endsAt);
    if (dayCount === null) {
      setProblem(t('اكتب عدد من 1 لـ 3660'));
      return;
    }
    if (!from || !to || from >= to) {
      setProblem(t('النهاية لازم تكون بعد البداية.'));
      return;
    }
    setProblem(null);
    save.mutate({
      name: name.trim(),
      message: message.trim(),
      audience,
      planCode: chosenPlan,
      days: dayCount,
      startsAt: from,
      endsAt: to,
      active,
    });
  };
  return (
    <Dialog open onClose={onClose} title={t(offer ? 'عدّل العرض' : 'عرض جديد')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label={t('اسم العرض')}
          hint={t('ليك إنت بس، الناس مش بتشوفه.')}
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          label={t('الرسالة اللي هيقراها الشخص')}
          required
          maxLength={300}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <Select
          label={t('مين يشوف العرض')}
          hint={t(audienceOf(audience).explanation)}
          value={audience}
          onChange={(event) => setAudience(event.target.value as CreateOffer['audience'])}
          options={AUDIENCES.map((value) => ({ value, label: t(audienceOf(value).label) }))}
        />
        <FormGrid>
          <Select
            label={t('الباقة')}
            value={chosenPlan}
            onChange={(event) => setPlanCode(event.target.value)}
            options={sellable.map((plan) => ({ value: plan.code, label: plan.name }))}
          />
          <Input
            label={t('أيام الهدية')}
            inputMode="numeric"
            required
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
          <Input
            label={t('يبدأ')}
            type="datetime-local"
            required
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
          <Input
            label={t('ينتهي')}
            type="datetime-local"
            required
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
          />
        </FormGrid>
        <SwitchRow label={t('العرض شغال')} checked={active} onChange={setActive} />
        <ErrorNote message={problem ?? (save.error ? messageFor(save.error) : null)} />
        <Button type="submit" block loading={save.isPending} disabled={save.isPending}>
          {t('احفظ العرض')}
        </Button>
      </form>
    </Dialog>
  );
}
