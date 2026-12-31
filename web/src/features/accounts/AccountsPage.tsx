import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowLeftRight, Plus, WalletCards } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Checkbox } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { useAccounts } from '@/features/finance/hooks';
import { useRecord } from '@/features/transactions/record-context';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { ACCOUNT_NOUN, countNoun } from '@/lib/plural';
import { AccountDialog } from './AccountDialog';
import { AccountOrderDialog } from './AccountOrderDialog';
import { PaymentMethodsPanel } from './PaymentMethodsPanel';
import { AccountsOverview } from './AccountsOverview';

export function AccountsPage() {
  const { t: tr } = useTranslation();
  const record = useRecord();
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const accounts = useAccounts(showArchived);
  const desktop = useMediaQuery('(min-width: 1024px)');

  if (accounts.isPending) return <PageSpinner />;
  if (accounts.isError) return <PageError message={messageFor(accounts.error)} />;
  const { accounts: list } = accounts.data;
  const add = () => {
    setAdding(true);
  };

  return (
    <>
      <div>
        <PageHeader
          title={tr('حساباتك')}
          description={list.length > 0 ? countNoun(list.length, ACCOUNT_NOUN) : undefined}
          deskDescription
          className="max-lg:mb-0"
          action={
            desktop && (
              <>
                {list.length > 1 && (
                  <Button
                    variant="secondary"
                    icon={<ArrowLeftRight />}
                    onClick={() => {
                      record({ type: 'TRANSFER' });
                    }}
                  >
                    {tr('تحويل بين حساباتك')}
                  </Button>
                )}
                <Button data-tour="accounts" icon={<Plus />} onClick={add}>
                  {tr('حساب جديد')}
                </Button>
              </>
            )
          }
        />
        {!desktop && (
          <button
            type="button"
            data-tour="accounts"
            aria-label={tr('حساب جديد')}
            onClick={add}
            className="ms-auto mb-4 grid size-10 place-items-center rounded-full bg-ink-900 text-white"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<WalletCards className="size-6" />}
            title={tr('ضيف أول حساب')}
            body={tr('حساب البنك اللي بييجي عليه المرتب، أو فودافون كاش، أو الكاش اللي في جيبك.')}
          />
        </Card>
      ) : (
        <AccountsOverview data={accounts.data} desktop={desktop} />
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {list.filter((account) => !account.archived).length > 1 && (
          <Button variant="secondary" onClick={() => setOrdering(true)}>
            {tr('ترتيب الحسابات')}
          </Button>
        )}
        <Checkbox
          label={tr('اعرض الحسابات المؤرشفة')}
          checked={showArchived}
          onChange={(event) => {
            setShowArchived(event.target.checked);
          }}
        />
      </div>
      <PaymentMethodsPanel
        accounts={list.filter((account) => !account.archived && account.kind === 'BANK')}
      />
      {ordering && <AccountOrderDialog accounts={list} onClose={() => setOrdering(false)} />}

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
