import { useQuery } from '@tanstack/react-query';
import { Gift, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { daysWord } from '@/features/recurring/recurring-labels';
import { getAdminOffers, unwrap, type Offers } from '@/lib/api/client';
import { countNoun, PERSON_NOUN } from '@/lib/plural';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { DeleteOfferDialog } from './DeleteOfferDialog';
import { OfferForm } from './OfferForm';
import { audienceOf } from './offer-audiences';
import { QueryView } from './parts/QueryView';
import { useAdminPlans } from './parts/queries';

export type AdminOffer = Offers['offers'][number];

function offerState(offer: AdminOffer, now: number) {
  if (!offer.active) return { label: 'مقفول', tone: 'neutral' } as const;
  if (now < Date.parse(offer.startsAt)) return { label: 'لسه مبدأش', tone: 'info' } as const;
  if (now > Date.parse(offer.endsAt)) return { label: 'خلص', tone: 'neutral' } as const;
  return { label: 'شغال', tone: 'brand' } as const;
}

export function OffersPage() {
  const { t, dates } = useTranslation();
  const plans = useAdminPlans();
  const [editing, setEditing] = useState<AdminOffer | 'new' | null>(null);
  const [removing, setRemoving] = useState<AdminOffer | null>(null);
  const [now] = useState(() => Date.now());
  const offers = useQuery({
    queryKey: ['admin', 'offers'],
    queryFn: () => unwrap(getAdminOffers()),
  });
  const planName = (code: string) =>
    plans.data?.plans.find((plan) => plan.code === code)?.name ?? code;
  return (
    <>
      <PageHeader
        title={t('العروض الترويجية')}
        description={t('العرض بيظهر للشخص في صفحة الاشتراك، ويفعّله بضغطة من غير كود ولا دفع.')}
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            {t('عرض جديد')}
          </Button>
        }
      />
      <QueryView query={offers}>
        {(data) =>
          data.offers.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Gift aria-hidden />}
                title={t('مفيش عروض لسه')}
                body={t('اختار مين يشوف العرض، والباقة والأيام، وهيظهرلهم لوحده.')}
              />
            </Card>
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {data.offers.map((offer) => {
                const state = offerState(offer, now);
                return (
                  <Card key={offer.id} className="flex flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-h3">{offer.name}</h2>
                      <Badge tone={state.tone}>{t(state.label)}</Badge>
                    </div>
                    <p className="text-body whitespace-pre-wrap">{offer.message}</p>
                    <dl className="grid grid-cols-2 gap-3 rounded-field bg-bg-soft p-4">
                      <Fact label={t('الهدية')}>
                        {`${planName(offer.planCode)} · ${daysWord(offer.days)}`}
                      </Fact>
                      <Fact label={t('مين يشوفه')}>{t(audienceOf(offer.audience).label)}</Fact>
                      <Fact label={t('المدة')}>
                        {`${dates.date(offer.startsAt)} ${t('لحد')} ${dates.date(offer.endsAt)}`}
                      </Fact>
                      <Fact label={t('أخدوه')}>
                        {offer.claims ? countNoun(offer.claims, PERSON_NOUN) : t('لسه محدش')}
                      </Fact>
                    </dl>
                    <div className="flex flex-wrap gap-2.5">
                      <Button variant="secondary" onClick={() => setEditing(offer)}>
                        <Pencil aria-hidden />
                        {t('عدّل العرض')}
                      </Button>
                      <Button variant="danger" onClick={() => setRemoving(offer)}>
                        <Trash2 aria-hidden />
                        {t('امسح العرض')}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        }
      </QueryView>
      {removing && <DeleteOfferDialog offer={removing} onClose={() => setRemoving(null)} />}
      {editing && (
        <OfferForm offer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-caption text-ink-600">{label}</dt>
      <dd className="text-body-strong">{children}</dd>
    </div>
  );
}
