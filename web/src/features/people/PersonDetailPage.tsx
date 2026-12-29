import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { FileText, GitMerge, HandCoins, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { buttonClass } from '@/components/ui/button-style';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { DetailShell } from '@/components/layout/DetailShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { DebtDialog } from '@/features/debts/DebtDialog';
import { DebtRow } from '@/features/debts/DebtRow';
import { useDebts, useDeletePerson, usePerson, useSettlePerson } from '@/features/debts/hooks';
import { SettleDialog } from '@/features/debts/SettleDialog';
import { DIRECTION_LABEL, type DebtDirection } from '@/features/debts/debt-labels';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type DebtBalance } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { MergeDialog } from './MergeDialog';
import { PersonDialog } from './PersonDialog';

function BalanceRow({
  balance,
  primary,
}: {
  balance: Pick<DebtBalance, 'lent' | 'borrowed' | 'net' | 'currency'>;
  primary: boolean;
}) {
  const { t: tr } = useTranslation();
  return (
    <div className={primary ? 'grid grid-cols-3 gap-4' : 'grid grid-cols-3 gap-4 opacity-80'}>
      <div className="flex flex-col gap-1">
        <span className="text-caption text-ink-600">{tr('ليك')}</span>
        <Money
          value={balance.lent}
          currency={balance.currency}
          size={primary ? 'm' : 's'}
          className="text-brand-600"
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-caption text-ink-600">{tr('عليك')}</span>
        <Money
          value={balance.borrowed}
          currency={balance.currency}
          size={primary ? 'm' : 's'}
          className="text-danger-600"
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-caption text-ink-600">{tr('الصافي')}</span>
        <Money value={balance.net} currency={balance.currency} size={primary ? 'm' : 's'} signed />
      </div>
    </div>
  );
}

export function PersonDetailPage() {
  const { t: tr } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const person = usePerson(id);
  const debts = useDebts({ personId: id });
  const remove = useDeletePerson();
  const settle = useSettlePerson();
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);
  const [lending, setLending] = useState(false);
  const [settling, setSettling] = useState<DebtDirection | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (person.isPending) return <PageSpinner />;
  if (person.isError) return <PageError message={messageFor(person.error)} />;
  const data = person.data;
  const balances = [data.balance, ...data.balance.otherCurrencies];
  const owedToMe = balances.some((entry) => entry.lent > 0);
  const owedByMe = balances.some((entry) => entry.borrowed > 0);

  return (
    <>
      <DetailShell
        backTo="/people"
        backLabel={tr('الناس')}
        actions={
          <>
            <Link
              to={`/people/${data.id}/statement`}
              className={buttonClass({ variant: 'secondary' })}
            >
              <FileText className="size-5" aria-hidden />
              {tr('كشف حساب')}
            </Link>
            <Button
              variant="secondary"
              icon={<Pencil className="size-5" />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل')}
            </Button>
            <Button
              variant="secondary"
              icon={<GitMerge className="size-5" />}
              onClick={() => {
                setMerging(true);
              }}
            >
              {tr('ادمجه في شخص تاني')}
            </Button>
            <Button
              variant={confirmDelete ? 'danger' : 'secondary'}
              className="text-danger-600"
              loading={remove.isPending}
              icon={<Trash2 className="size-5" />}
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                remove.mutateAsync(data.id).then(
                  () => navigate('/people'),
                  () => undefined,
                );
              }}
            >
              {tr(confirmDelete ? 'أكيد؟ هيتمسح' : 'امسح الشخص')}
            </Button>
          </>
        }
        main={
          <>
            <Card className="flex flex-col gap-5 p-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-50 text-h2 text-brand-600"
                >
                  {data.name.trim().charAt(0)}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h1 className="truncate text-h2">{data.name}</h1>
                  {data.phone && (
                    <span className="flex items-center gap-1.5 text-caption text-ink-600" dir="ltr">
                      <Phone className="size-3.5" aria-hidden />
                      {formatPhone(data.phone)}
                    </span>
                  )}
                </div>
              </div>
              {data.aliases.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label={tr('الأسماء التانية')}>
                  {data.aliases.map((alias) => (
                    <li
                      key={alias}
                      className="inline-flex h-8 items-center rounded-pill bg-bg-soft px-3 text-caption-medium"
                    >
                      {alias}
                    </li>
                  ))}
                </ul>
              )}
              {data.note && <p className="text-body text-ink-600">{data.note}</p>}
              <div className="flex flex-col gap-4 border-t border-line-default pt-5">
                {balances.map((balance, index) => (
                  <BalanceRow key={balance.currency} balance={balance} primary={index === 0} />
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {owedToMe && (
                  <Button
                    size="sm"
                    icon={<HandCoins className="size-4" />}
                    onClick={() => {
                      setSettling('LENT');
                    }}
                  >
                    {tr('سدد كل اللي ليك')}
                  </Button>
                )}
                {owedByMe && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<HandCoins className="size-4" />}
                    onClick={() => {
                      setSettling('BORROWED');
                    }}
                  >
                    {tr('سدد كل اللي عليك')}
                  </Button>
                )}
              </div>
            </Card>
          </>
        }
        aside={
          <>
            <Card className="p-6">
              <CardHeader
                title={tr('الديون')}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Plus className="size-4" />}
                    onClick={() => {
                      setLending(true);
                    }}
                  >
                    {tr('دين جديد')}
                  </Button>
                }
              />
              {debts.isPending ? (
                <p className="mt-4 text-body text-ink-600">{tr('جاري التحميل…')}</p>
              ) : debts.isError ? (
                <div className="mt-4">
                  <ErrorNote message={messageFor(debts.error)} />
                </div>
              ) : debts.data.items.length === 0 ? (
                <p className="mt-4 text-body text-ink-600">
                  {say(`مفيش ديون مع ${data.name} لسه.`, `No debts with ${data.name} yet.`)}
                </p>
              ) : (
                <ul className="-mx-4 mt-2 divide-y divide-line-default">
                  {debts.data.items.map((debt) => (
                    <DebtRow key={debt.id} debt={debt} />
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
        footer={<MutationError error={remove.error} />}
      />

      {editing && (
        <PersonDialog
          person={data}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {merging && (
        <MergeDialog
          person={data}
          onMerged={(into) => {
            setMerging(false);
            void navigate(`/people/${into.id}`);
          }}
          onClose={() => {
            setMerging(false);
          }}
        />
      )}
      {lending && (
        <DebtDialog
          preset={{ personId: data.id, personName: data.name }}
          onClose={() => {
            setLending(false);
          }}
        />
      )}
      {settling && (
        <SettleDialog
          title={say(
            `سدد كل اللي ${tr(DIRECTION_LABEL[settling])}`,
            `Settle everything ${tr(DIRECTION_LABEL[settling])}`,
          )}
          body={say(
            `هتتسجل سداد كامل لكل ديون ${data.name} اللي ${tr(DIRECTION_LABEL[settling])}.`,
            `This will record full settlement for all debts ${data.name} ${tr(DIRECTION_LABEL[settling])}.`,
          )}
          confirmLabel={tr('سدّد الكل')}
          pending={settle.isPending}
          error={settle.error}
          onSubmit={(accountId) => {
            settle.mutate(
              { id: data.id, body: { direction: settling, accountId } },
              {
                onSuccess: () => {
                  setSettling(null);
                },
              },
            );
          }}
          onClose={() => {
            setSettling(null);
            settle.reset();
          }}
        />
      )}
    </>
  );
}
