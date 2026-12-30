import { useQuery } from '@tanstack/react-query';
import { Copy, Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { daysWord } from '@/features/recurring/recurring-labels';
import {
  deleteAdminPromoCodesById,
  getAdminPromoCodes,
  unwrap,
  type PromoCodes,
} from '@/lib/api/client';
import { formatPiastres } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { PromoForm } from './PromoForm';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FilterTabs } from './parts/FilterTabs';
import { QueryView } from './parts/QueryView';
import { useAdminMutation, useAdminPlans } from './parts/queries';

export type PromoCode = PromoCodes['codes'][number];
type Tab = 'discount' | 'gift';

const COPY: Record<Tab, { add: string; empty: string; body: string }> = {
  discount: {
    add: 'كود خصم جديد',
    empty: 'مفيش أكواد خصم لسه',
    body: 'كود الخصم بيتكتب وقت الشراء وبينزّل السعر.',
  },
  gift: {
    add: 'كوبون تسجيل جديد',
    empty: 'مفيش كوبونات تسجيل لسه',
    body: 'الكوبون بيدي الشخص أيام مجانية من غير ما يدفع. كل شخص بياخد كوبون واحد بس.',
  },
};

export function PromoCodesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'gift' ? 'gift' : 'discount';
  const [editing, setEditing] = useState<PromoCode | 'new' | null>(null);
  const [removing, setRemoving] = useState<PromoCode | null>(null);
  const codes = useQuery({
    queryKey: ['admin', 'promo-codes'],
    queryFn: () => unwrap(getAdminPromoCodes()),
  });
  const remove = useAdminMutation(
    (id: string) => unwrap(deleteAdminPromoCodesById({ path: { id } })),
    () => setRemoving(null),
  );
  const inTab = (code: PromoCode, wanted: Tab) =>
    (code.kind === 'SIGNUP_GIFT') === (wanted === 'gift');
  const countOf = (wanted: Tab) => codes.data?.codes.filter((code) => inTab(code, wanted)).length;
  return (
    <>
      <PageHeader
        title={t('الأكواد والكوبونات')}
        description={t(COPY[tab].body)}
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            {t(COPY[tab].add)}
          </Button>
        }
      />
      <div className="mb-5">
        <FilterTabs
          label={t('النوع')}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
          tabs={[
            { value: 'discount', label: t('أكواد خصم'), count: countOf('discount') },
            { value: 'gift', label: t('كوبونات تسجيل'), count: countOf('gift') },
          ]}
        />
      </div>
      <QueryView query={codes}>
        {(data) => {
          const shown = data.codes.filter((code) => inTab(code, tab));
          return (
            <Card className="overflow-hidden">
              {shown.length === 0 ? (
                <EmptyState
                  icon={<TicketPercent aria-hidden />}
                  title={t(COPY[tab].empty)}
                  body={t(COPY[tab].body)}
                />
              ) : (
                <ul className="divide-y divide-line-default">
                  {shown.map((code) => (
                    <CodeRow
                      key={code.id}
                      code={code}
                      onEdit={() => setEditing(code)}
                      onRemove={() => {
                        remove.reset();
                        setRemoving(code);
                      }}
                    />
                  ))}
                </ul>
              )}
            </Card>
          );
        }}
      </QueryView>
      {editing && (
        <PromoForm
          code={editing === 'new' ? null : editing}
          gift={tab === 'gift'}
          onClose={() => setEditing(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t('امسح الكود')}
          confirmLabel={t('امسح الكود')}
          busy={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        >
          <bdi dir="ltr" className="text-body-strong text-ink-900">
            {removing.code}
          </bdi>{' '}
          {t('محدش استخدمه، فهيتمسح نهائيًا.')}
        </ConfirmDialog>
      )}
    </>
  );
}

function codeState(code: PromoCode, now: number) {
  if (!code.active) return { label: 'مقفول', tone: 'neutral' } as const;
  if (code.endsAt && Date.parse(code.endsAt) <= now)
    return { label: 'خلص', tone: 'neutral' } as const;
  if (code.startsAt && Date.parse(code.startsAt) > now)
    return { label: 'لسه مبدأش', tone: 'info' } as const;
  if (code.maxUses !== null && code.uses >= code.maxUses)
    return { label: 'العدد خلص', tone: 'warning' } as const;
  return { label: 'شغال', tone: 'brand' } as const;
}

function CodeRow({
  code,
  onEdit,
  onRemove,
}: {
  code: PromoCode;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t, dates } = useTranslation();
  const plans = useAdminPlans();
  const [now] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const state = codeState(code, now);
  const gives =
    code.kind === 'SIGNUP_GIFT'
      ? `${daysWord(code.days ?? 0)} ${t('هدية')}`
      : `${t('خصم')} ${code.kind === 'DISCOUNT_PERCENT' ? `${code.value}%` : formatPiastres(code.value)}`;
  const planName = code.planCode
    ? (plans.data?.plans.find((plan) => plan.code === code.planCode)?.name ?? code.planCode)
    : t('أي باقة');
  return (
    <li className="grid items-center gap-x-6 gap-y-3 px-5 py-4 md:grid-cols-[1.3fr_1.2fr_1.2fr_auto]">
      <div className="flex items-center gap-2">
        <bdi dir="ltr" className="text-h3 break-all">
          {code.code}
        </bdi>
        <button
          type="button"
          aria-label={`${t('انسخ الكود')} ${code.code}`}
          className="grid size-11 place-items-center rounded-full text-ink-600 hover:bg-bg-soft hover:text-ink-900"
          onClick={() => {
            navigator.clipboard
              .writeText(code.code)
              .then(() => setCopied(true))
              .catch(() => setCopied(false));
          }}
        >
          <Copy className="size-[18px]" aria-hidden />
        </button>
        {copied && (
          <span role="status" className="text-caption text-brand-600">
            {t('اتنسخ')}
          </span>
        )}
      </div>
      <div>
        <p className="text-body-strong">{gives}</p>
        <p className="text-caption text-ink-600">{planName}</p>
      </div>
      <div>
        <p className="flex items-center gap-2 text-body">
          <Badge tone={state.tone}>{t(state.label)}</Badge>
          {`${t('اتستخدم')} ${code.uses}${code.maxUses === null ? '' : ` ${t('من')} ${code.maxUses}`}`}
        </p>
        <p className="text-caption text-ink-600">
          {code.endsAt ? `${t('لحد')} ${dates.date(code.endsAt)}` : t('من غير نهاية')}
          {code.discounted > 0 && ` · ${t('وفّر للناس')} ${formatPiastres(code.discounted)}`}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onEdit}>
          <Pencil aria-hidden />
          {t('عدّل')}
        </Button>
        {code.deletable && (
          <Button
            variant="danger"
            size="icon"
            aria-label={`${t('امسح الكود')} ${code.code}`}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
    </li>
  );
}
