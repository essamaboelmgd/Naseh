import { useState } from 'react';
import { Gift } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getBillingOffer, postBillingOfferByIdClaim, unwrap } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Button } from '@/components/ui/Button';
import { ErrorNote } from '@/components/ui/Alert';
import { daysWord } from '@/features/recurring/recurring-labels';
import { billingError } from './billing-copy';
import { useRefreshBilling } from './hooks';

export function OfferCard() {
  const { t: tr, dates, locale } = useTranslation();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const refresh = useRefreshBilling();
  const query = useQuery({
    queryKey: ['billing', 'offer'],
    queryFn: () => unwrap(getBillingOffer()),
  });
  const claim = useMutation({
    mutationFn: (id: string) => unwrap(postBillingOfferByIdClaim({ path: { id } })),
    onSuccess: refresh,
  });
  if (query.isError)
    return (
      <div>
        <ErrorNote message={billingError(query.error, tr)} />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {tr('جرّب تاني')}
        </Button>
      </div>
    );
  const offer = query.data?.offer;
  if (!offer || dismissed === offer.id) return null;
  return (
    <section
      className="flex flex-col gap-3 rounded-md border border-brand-500 bg-brand-50 p-5"
      aria-label={tr('عرض ليك')}
    >
      <p className="flex items-center gap-2 text-caption-medium text-brand-600">
        <Gift className="size-[18px]" aria-hidden />
        {tr('عرض ليك')}
      </p>
      <h2 className="text-h2">{locale === 'en' ? offer.planNameEn : offer.planName}</h2>
      <p className="whitespace-pre-wrap break-words">{offer.message}</p>
      <p className="text-caption text-ink-600">
        {daysWord(offer.days)} · {tr('العرض متاح لحد')} {dates.date(offer.endsAt)}
      </p>
      <ErrorNote message={billingError(claim.error, tr)} />
      <div className="flex flex-wrap gap-2">
        <Button loading={claim.isPending} onClick={() => claim.mutate(offer.id)}>
          {tr('خد العرض')}
        </Button>
        <Button variant="ghost" disabled={claim.isPending} onClick={() => setDismissed(offer.id)}>
          {tr('إخفاء العرض')}
        </Button>
      </div>
    </section>
  );
}
