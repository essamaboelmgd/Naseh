import { useTranslation } from '@/lib/i18n/useTranslation';
import { CreditCard, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { AccountDialog } from '@/features/accounts/AccountDialog';
import { useAccounts, useCardSummary } from '@/features/finance/hooks';
import { AdvisorSoon } from '@/features/home/SoonCards';
import { messageFor, type Account } from '@/lib/api/client';
import { CardDetail } from './CardDetail';
import { CardTile } from './CardTile';

function TileWithSummary(props: {
  account: Account;
  slot: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const summary = useCardSummary(props.account.id, true);
  return <CardTile {...props} summary={summary.data} />;
}

export function CardsPage() {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  if (accounts.isPending) return <PageSpinner />;
  if (accounts.isError) return <PageError message={messageFor(accounts.error)} />;
  const cards = accounts.data.accounts.filter(
    (account) => account.kind === 'CREDIT_CARD' && !account.archived,
  );
  const selected = cards.find((card) => card.id === params.get('c')) ?? cards[0];

  return (
    <>
      <PageHeader
        title={tr('بطاقات الائتمان')}
        description={tr('ناصح بيحسب ميعاد السداد والحد الأدنى من بيانات البطاقة')}
        deskDescription
        action={
          <Button
            icon={<Plus />}
            onClick={() => {
              setAdding(true);
            }}
          >
            {tr('ضيف بطاقة')}
          </Button>
        }
      />
      {!selected ? (
        <Card>
          <EmptyState
            icon={<CreditCard className="size-6" />}
            title={tr('لسه مفيش بطاقات ائتمان')}
            body={tr('ضيف بطاقتك وهنحسب لك ميعاد السداد والحد الأدنى.')}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="-mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-1 lg:order-last lg:mx-0 lg:w-[420px] lg:shrink-0 lg:snap-none lg:flex-col lg:overflow-visible lg:p-0">
            {cards.map((card, slot) => (
              <TileWithSummary
                key={card.id}
                account={card}
                slot={slot}
                selected={card.id === selected.id}
                onSelect={() => {
                  setParams({ c: card.id }, { replace: true });
                }}
              />
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <CardDetail key={selected.id} account={selected} />
            <AdvisorSoon />
          </div>
        </div>
      )}
      {adding && (
        <AccountDialog
          open
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
