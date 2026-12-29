import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Bell, Coins, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { Toggle } from '@/components/ui/Toggle';
import { AlertDialog } from '@/features/alerts/AlertDialog';
import { alertSentence, alertTitle } from '@/features/alerts/alert-text';
import { formatSigned } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { AssetTile } from '@/features/holdings/AssetTile';
import { ChangeBadge } from '@/features/holdings/ChangeBadge';
import { HoldingDialog } from '@/features/holdings/HoldingDialog';
import { TradeDialog } from '@/features/holdings/TradeDialog';
import { holdingSubtitle, quantityLabel } from '@/features/holdings/holding-labels';
import { useGold, useUpdateAlert } from '@/features/holdings/hooks';
import { messageFor, type GoldOverview, type Holding } from '@/lib/api/client';
import { formatAmount, formatQuantity, formatSignedBp } from '@/lib/format';
import { PriceSource } from '@/features/holdings/PriceSource';

const GOLD_GRADIENT = 'linear-gradient(160deg, #FFD97A 0%, #F5B83D 100%)';

const gramsText = (grams: string, unit: string) => `${formatQuantity(grams)} ${unit}`;

function GoldHero({ gold }: { gold: GoldOverview }) {
  const { t: tr } = useTranslation();
  return (
    <section
      aria-label={tr('قيمة دهبك')}
      className="flex flex-col gap-3 rounded-lg p-6 text-[#111827] lg:p-7"
      style={{ backgroundImage: GOLD_GRADIENT }}
    >
      <p className="text-body-strong">{tr('قيمة دهبك النهارده')}</p>
      <p className="tabular flex items-baseline gap-2.5 font-bold">
        <span dir="ltr" className="text-[48px] leading-[1.1] tracking-[-0.02em] lg:text-[56px]">
          {formatAmount(gold.value)}
        </span>
        <span className="text-h2 text-[#1f2937]">{tr('ج.م')}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-pill bg-ink-900/10 px-3 py-1.5 text-caption-medium">
          {gramsText(gold.totalGrams, tr('جرام'))}
        </span>
        {gold.weekChangeBp !== null && (
          <span className="flex items-center gap-1 rounded-pill bg-ink-900/10 px-3 py-1.5 text-caption-medium">
            <span dir="ltr">{formatSignedBp(gold.weekChangeBp)}</span>
            {tr('الأسبوع ده')}
          </span>
        )}
        {gold.cost > 0 && (
          <span className="rounded-pill bg-ink-900/10 px-3 py-1.5 text-caption-medium">
            {tr('الربح')} {formatSigned(gold.profit)} {tr('ج.م')}
          </span>
        )}
      </div>
    </section>
  );
}

function PriceRow({
  title,
  caption,
  price,
  dayChange,
}: {
  title: string;
  caption: string;
  price: number | null;
  dayChange: { amount: number } | null;
}) {
  const { t: tr } = useTranslation();
  return (
    <li className="flex items-center gap-3 py-3.5">
      <AssetTile icon={Coins} tone="amber" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body-strong">{title}</span>
        <span className="text-caption text-ink-600">{caption}</span>
      </span>
      <span className="flex flex-col items-start gap-0.5">
        {price === null ? (
          <span className="text-body text-ink-600">{tr('لسه مفيش سعر')}</span>
        ) : (
          <Money value={price} size="s" />
        )}
        {dayChange && (
          <span
            className={
              dayChange.amount < 0
                ? 'text-caption-medium text-danger-600'
                : 'text-caption-medium text-brand-600'
            }
          >
            {say(
              `${formatSigned(dayChange.amount)} النهارده`,
              `${formatSigned(dayChange.amount)} today`,
            )}
          </span>
        )}
      </span>
    </li>
  );
}

function PricesCard({ gold }: { gold: GoldOverview }) {
  const { t: tr, dates } = useTranslation();
  return (
    <Card className="px-5 py-5">
      <CardHeader
        title={tr('سعر الجرام النهارده')}
        description={
          gold.asOf
            ? `${tr('آخر تحديث')} ${dates.time(gold.asOf)}${gold.stale ? ` · ${tr('قديم')}` : ''}`
            : undefined
        }
      />
      <ul className="mt-2 divide-y divide-line-default">
        {gold.karats.map((karat) => (
          <PriceRow
            key={karat.karat}
            title={`${tr('عيار')} ${karat.karat}`}
            caption={
              Number(karat.grams) > 0
                ? `${tr('معاك')} ${gramsText(karat.grams, tr('جرام'))}`
                : tr('مفيش معاك منه')
            }
            price={karat.pricePerGram}
            dayChange={karat.dayChange}
          />
        ))}
        <PriceRow
          title={tr('جنيه دهب')}
          caption={
            Number(gold.pound.pieces) > 0
              ? `${tr('معاك')} ${formatQuantity(gold.pound.pieces)}`
              : tr('مفيش معاك منه')
          }
          price={gold.pound.pricePerPound}
          dayChange={gold.pound.dayChange}
        />
      </ul>
      <PriceSource of="gold" />
    </Card>
  );
}

function AlertsCard({ gold, onNew }: { gold: GoldOverview; onNew: () => void }) {
  const { t: tr } = useTranslation();
  const update = useUpdateAlert();
  return (
    <Card className="px-5 py-5">
      <CardHeader
        title={tr('تنبيهات الدهب')}
        action={
          <Button size="sm" variant="secondary" icon={<Plus />} onClick={onNew}>
            {tr('تنبيه')}
          </Button>
        }
      />
      {gold.alerts.length === 0 ? (
        <p className="py-4 text-body text-ink-600">
          {tr('مفيش تنبيهات. حدد سعر وهننبهك لما يوصله.')}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line-default">
          {gold.alerts.map((alert) => (
            <li key={alert.id} className="flex items-center gap-3 py-3">
              <Toggle
                label={`${alertTitle(alert)}: ${alertSentence(alert)}`}
                checked={alert.status === 'ACTIVE'}
                onChange={(enabled) => {
                  update.mutate({ id: alert.id, body: { enabled } });
                }}
              />
              <span className="flex-1 text-body">
                {alertSentence(alert)} <span className="text-ink-600">({alertTitle(alert)})</span>
              </span>
              <Bell className="size-[18px] text-ink-400" aria-hidden />
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/price-alerts"
        className="mt-2 inline-block text-caption-medium text-brand-600 hover:underline"
      >
        {tr('كل التنبيهات')}
      </Link>
    </Card>
  );
}

function HoldingsCard({
  holdings,
  onBuy,
  onSell,
}: {
  holdings: readonly Holding[];
  onBuy: (holding: Holding) => void;
  onSell: (holding: Holding) => void;
}) {
  const { t: tr, locale } = useTranslation();
  return (
    <Card className="px-5 py-5">
      <CardHeader title={tr('دهبك')} />
      <ul className="mt-2 divide-y divide-line-default">
        {holdings.map((holding) => (
          <li key={holding.id} className="flex flex-wrap items-center gap-3 py-3.5">
            <Link to={`/holdings/${holding.id}`} className="flex min-w-0 flex-1 flex-col">
              <span className="text-body-strong">{quantityLabel(holding, locale)}</span>
              <span className="text-caption text-ink-600">{holdingSubtitle(holding, locale)}</span>
            </Link>
            <span className="flex flex-col items-start gap-1">
              <Money value={holding.value} size="s" />
              <ChangeBadge bp={holding.profitBp} />
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onBuy(holding);
              }}
            >
              {tr('اشتريت')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onSell(holding);
              }}
            >
              {tr('بعت')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function GoldPage() {
  const { t: tr } = useTranslation();
  const overview = useGold();
  const [adding, setAdding] = useState(false);
  const [alerting, setAlerting] = useState(false);
  const [trade, setTrade] = useState<{ holding: Holding; type: 'BUY' | 'SELL' } | null>(null);

  if (overview.isPending) return <PageSpinner />;
  if (overview.isError) return <PageError message={messageFor(overview.error)} />;
  const gold = overview.data;
  const add = () => {
    setAdding(true);
  };

  return (
    <>
      <PageHeader
        title={tr('دهب')}
        description={tr('الدهب بسعر النهارده، بالعيار')}
        action={
          <>
            <Link to="/price-alerts" className={buttonClass({ variant: 'secondary' })}>
              {tr('تنبيهات الأسعار')}
              <Bell aria-hidden />
            </Link>
            <Button icon={<Plus />} onClick={add}>
              {tr('اشتريت دهب')}
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-5">
        {!gold.hasPrice && (
          <p className="rounded-field bg-warning-50 px-4 py-3 text-caption-medium text-warning-700">
            {tr('لسه مفيش سعر متسجل للدهب. القيمة على أساس اللي دفعته لحد ما السعر يتسجل.')}
          </p>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-5">
            <GoldHero gold={gold} />
            {gold.holdings.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<Coins className="size-6" />}
                  title={tr('لسه معندكش دهب مسجل')}
                  body={tr('سجّل الجرامات أو الجنيهات اللي اشتريتها وشوف قيمتها بسعر النهارده.')}
                  action={<Button onClick={add}>{tr('اشتريت دهب')}</Button>}
                />
              </Card>
            ) : (
              <HoldingsCard
                holdings={gold.holdings}
                onBuy={(holding) => {
                  setTrade({ holding, type: 'BUY' });
                }}
                onSell={(holding) => {
                  setTrade({ holding, type: 'SELL' });
                }}
              />
            )}
          </div>
          <div className="flex flex-col gap-5">
            <PricesCard gold={gold} />
            <AlertsCard
              gold={gold}
              onNew={() => {
                setAlerting(true);
              }}
            />
          </div>
        </div>
      </div>
      {adding && (
        <HoldingDialog
          initialKind="GOLD"
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
      {alerting && (
        <AlertDialog
          preset={{ kind: 'GOLD', symbol: '21' }}
          onClose={() => {
            setAlerting(false);
          }}
        />
      )}
      {trade && (
        <TradeDialog
          holding={trade.holding}
          type={trade.type}
          onClose={() => {
            setTrade(null);
          }}
        />
      )}
    </>
  );
}
