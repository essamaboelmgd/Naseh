import { useTranslation } from '@/lib/i18n/useTranslation';
import { Archive, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DetailShell } from '@/components/layout/DetailShell';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type Holding, type HoldingTrade } from '@/lib/api/client';
import { formatAmount, formatBp, formatDate, formatUnitPrice } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { ChangeBadge } from './ChangeBadge';
import { HoldingDialog } from './HoldingDialog';
import { TradeDialog } from './TradeDialog';
import { KIND_LABEL, holdingSubtitle, holdingTitle, quantityLabel } from './holding-labels';
import { useDeleteHolding, useHolding, useUpdateHolding } from './hooks';
import { PriceSource } from './PriceSource';

const PAYOUT_LABEL = {
  MONTHLY: 'كل شهر',
  QUARTERLY: 'كل 3 شهور',
  SEMI_ANNUAL: 'كل 6 شهور',
  ANNUAL: 'كل سنة',
  AT_MATURITY: 'في الآخر',
  DAILY: 'كل يوم',
} as const;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 text-body">
      <span className="text-ink-600">{label}</span>
      <span className="tabular text-body-strong">{value}</span>
    </div>
  );
}

function Facts({ holding }: { holding: Holding }) {
  const { t: tr, locale } = useTranslation();
  const terms = holding.certificate;
  return (
    <Card className="divide-y divide-line-default px-5 py-2">
      {holding.quantity !== null && (
        <Fact label={tr('الكمية')} value={quantityLabel(holding, locale)} />
      )}
      {holding.averageCost !== null && (
        <Fact
          label={tr('متوسط الشراء')}
          value={say(
            `${formatUnitPrice(holding.averageCost)} ج.م`,
            `${formatUnitPrice(holding.averageCost)} EGP`,
          )}
        />
      )}
      {holding.unitPrice !== null && (
        <Fact
          label={tr('السعر الحالي')}
          value={say(
            `${formatUnitPrice(holding.unitPrice)} ج.م`,
            `${formatUnitPrice(holding.unitPrice)} EGP`,
          )}
        />
      )}
      {holding.costBasis !== null && (
        <Fact
          label={tr('اللي دفعته')}
          value={say(
            `${formatAmount(holding.costBasis)} ج.م`,
            `${formatAmount(holding.costBasis)} EGP`,
          )}
        />
      )}
      {holding.realizedProfit !== 0 && (
        <Fact
          label={tr('ربح اتحقق بالبيع')}
          value={say(
            `${formatAmount(holding.realizedProfit)} ج.م`,
            `${formatAmount(holding.realizedProfit)} EGP`,
          )}
        />
      )}
      {terms && (
        <>
          <Fact label={tr('العائد السنوي')} value={formatBp(terms.annualRateBp)} />
          <Fact label={tr('بيصرف العائد')} value={tr(PAYOUT_LABEL[terms.payoutFrequency])} />
          <Fact label={say('من', 'From')} value={formatDate(terms.startDate)} />
          <Fact label={tr('لحد')} value={formatDate(terms.endDate)} />
          <Fact
            label={tr('فايدة اتكسبت لحد دلوقتي')}
            value={say(
              `${formatAmount(terms.accruedInterest)} ج.م`,
              `${formatAmount(terms.accruedInterest)} EGP`,
            )}
          />
          {terms.nextPayoutDate && (
            <Fact label={tr('الصرف الجاي')} value={formatDate(terms.nextPayoutDate)} />
          )}
        </>
      )}
    </Card>
  );
}

function TradeRow({ trade, holding }: { trade: HoldingTrade; holding: Holding }) {
  const { t: tr, locale } = useTranslation();
  const buy = trade.type === 'BUY';
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-body-strong">
          {tr(buy ? 'شراء' : 'بيع')}{' '}
          {quantityLabel({ ...holding, quantity: trade.quantity }, locale)}
        </span>
        <span className="text-caption text-ink-600">
          {say(
            `${formatDate(trade.occurredAt)} · سعر الوحدة ${formatUnitPrice(trade.unitPrice)}`,
            `${formatDate(trade.occurredAt)} · Unit price ${formatUnitPrice(trade.unitPrice)}`,
          )}
        </span>
      </div>
      <div className="flex flex-col items-start gap-1">
        <span className="tabular text-body-strong whitespace-nowrap">
          {say(
            `${buy ? '−' : '+'} ${formatAmount(trade.amount)} ج.م`,
            `${buy ? '−' : '+'} ${formatAmount(trade.amount)} EGP`,
          )}
        </span>
        {trade.realizedProfit !== null && (
          <span className="text-caption text-ink-600">
            {say(
              `ربح ${formatAmount(trade.realizedProfit)}`,
              `Profit ${formatAmount(trade.realizedProfit)}`,
            )}
          </span>
        )}
      </div>
    </li>
  );
}

export function HoldingDetailPage() {
  const { t: tr, locale: uiLocale } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useHolding(id);
  const update = useUpdateHolding();
  const remove = useDeleteHolding();
  const [editing, setEditing] = useState(false);
  const [trade, setTrade] = useState<'BUY' | 'SELL' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const { holding, trades } = detail.data;
  const back = holding.kind === 'GOLD' ? '/gold' : '/investments';
  const leave = { onSuccess: () => void navigate(back) };
  const tradable = holding.kind === 'GOLD' || holding.kind === 'STOCK' || holding.kind === 'CRYPTO';
  const closable =
    holding.kind === 'CERTIFICATE' || holding.kind === 'REAL_ESTATE' || holding.kind === 'OTHER';

  return (
    <>
      <DetailShell
        backTo={back}
        backLabel={holding.kind === 'GOLD' ? tr('دهب') : tr('استثماراتك')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Pencil />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل')}
            </Button>
            {closable && (
              <Button
                variant="secondary"
                icon={<Archive />}
                loading={update.isPending}
                onClick={() => {
                  update.mutate({ id: holding.id, body: { closed: !holding.closed } }, leave);
                }}
              >
                {holding.closed ? tr('رجّعه') : tr('اقفله')}
              </Button>
            )}
            <Button
              variant={confirmDelete ? 'danger' : 'secondary'}
              className="text-danger-600"
              icon={<Trash2 />}
              loading={remove.isPending}
              onClick={() => {
                if (confirmDelete) remove.mutate(holding.id, leave);
                else setConfirmDelete(true);
              }}
            >
              {confirmDelete ? tr('أكيد؟ هيتمسح بكل حركاته') : tr('امسح')}
            </Button>
          </>
        }
        main={
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h2 sm:text-h1">{holdingTitle(holding, uiLocale)}</h1>
              <Badge tone="neutral">{tr(KIND_LABEL[holding.kind])}</Badge>
              {holding.closed && <Badge tone="warning">{tr('مقفول')}</Badge>}
            </div>
            <section className="flex flex-col gap-2 rounded-lg bg-ink-900 p-6 text-white">
              <p className="text-caption-medium text-white/70">{holdingSubtitle(holding, uiLocale)}</p>
              <Money value={holding.value} size="xl" className="[&_span]:text-white" />
              <div className="flex items-center gap-2">
                <ChangeBadge bp={holding.profitBp} icon />
                {holding.profit !== null && (
                  <span className="text-caption text-white/70">
                    {say(
                      `${holding.profit < 0 ? '−' : '+'} ${formatAmount(Math.abs(holding.profit))} ج.م`,
                      `${holding.profit < 0 ? '−' : '+'} ${formatAmount(Math.abs(holding.profit))} EGP`,
                    )}
                  </span>
                )}
              </div>
            </section>
            {tradable && !holding.closed && (
              <div className="grid grid-cols-2 gap-3.5">
                <Button
                  size="lg"
                  onClick={() => {
                    setTrade('BUY');
                  }}
                >
                  {tr('اشتريت')}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={() => {
                    setTrade('SELL');
                  }}
                >
                  {tr('بعت')}
                </Button>
              </div>
            )}
            <Facts holding={holding} />
            {holding.kind === 'CRYPTO' && <PriceSource of="crypto" />}
            {holding.note && <p className="text-body text-ink-600">{holding.note}</p>}
          </>
        }
        aside={
          tradable ? (
            <Card className="p-6">
              <CardHeader title={tr('الحركات')} />
              {trades.length === 0 ? (
                <p className="py-6 text-body text-ink-600">{tr('لسه مفيش شراء أو بيع مسجل.')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-line-default">
                  {trades.map((item) => (
                    <TradeRow key={item.id} trade={item} holding={holding} />
                  ))}
                </ul>
              )}
            </Card>
          ) : undefined
        }
        footer={<MutationError error={update.error ?? remove.error} />}
      />
      {editing && (
        <HoldingDialog
          holding={holding}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {trade && (
        <TradeDialog
          holding={holding}
          type={trade}
          onClose={() => {
            setTrade(null);
          }}
        />
      )}
    </>
  );
}
