import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Money } from '@/features/finance/Money';
import { ACCOUNT_KIND_LABEL, TYPE_LABEL, maskedNumber } from '@/features/finance/labels';
import { getAdminUsersByIdFinance, unwrap, type AdminUserFinance } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { QueryView } from '../parts/QueryView';
import { ListCard } from './UserBilling';

const FREQUENCY = {
  WEEKLY: 'كل أسبوع',
  MONTHLY: 'كل شهر',
  QUARTERLY: 'كل 3 شهور',
  YEARLY: 'كل سنة',
} as const;
const HOLDINGS: Record<string, string> = {
  GOLD: 'ذهب',
  CERTIFICATE: 'شهادة',
  STOCK: 'أسهم',
  CRYPTO: 'كريبتو',
};
const INFLOWS = new Set(['INCOME', 'REFUND', 'DEBT_IN']);

/** Read only when opened: the server writes down every admin who looks at someone's money. */
export function UserFinance({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const finance = useQuery({
    queryKey: ['admin-user-finance', userId],
    queryFn: () => unwrap(getAdminUsersByIdFinance({ path: { id: userId } })),
  });
  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-field bg-info-50 px-4 py-3 text-body">
        {t('للعرض بس. فتح القسم ده بيتسجّل باسمك في سجل العمليات.')}
      </p>
      <QueryView query={finance}>{(data) => <FinanceLists finance={data} />}</QueryView>
    </div>
  );
}

function FinanceLists({ finance }: { finance: AdminUserFinance }) {
  const { t, dates } = useTranslation();
  const archived = (flag: boolean) => (flag ? t('مؤرشف') : null);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ListCard
        title={t('الحسابات')}
        empty={t('مضافش حسابات.')}
        rows={finance.accounts.map((account) => ({
          key: account.id,
          title: account.name,
          note: [
            t((ACCOUNT_KIND_LABEL as Record<string, string>)[account.kind] ?? account.kind),
            maskedNumber(account.last4),
            archived(account.archived),
          ],
          end: <Money value={account.balance} currency={account.currency} />,
        }))}
      />
      <ListCard
        title={t('آخر العمليات')}
        empty={t('مسجّلش عمليات.')}
        rows={finance.transactions.map((item) => ({
          key: item.id,
          title: item.title ?? item.category?.name ?? t(TYPE_LABEL[item.type]),
          note: [t(TYPE_LABEL[item.type]), item.account?.name, dates.date(item.occurredAt)],
          end: (
            <Money
              value={INFLOWS.has(item.type) ? item.amount : -item.amount}
              currency={item.account?.currency ?? 'EGP'}
            />
          ),
        }))}
      />
      <ListCard
        title={t('الميزانيات')}
        empty={t('معملش ميزانيات.')}
        rows={finance.budgets.map((budget) => ({
          key: budget.id,
          title: budget.name,
          note: [
            t(FREQUENCY[budget.period]),
            budget.categories.map((category) => category.name).join('، '),
            archived(budget.archived),
          ],
          end: <Money value={budget.amount} />,
        }))}
      />
      <ListCard
        title={t('الأهداف')}
        empty={t('معملش أهداف.')}
        rows={finance.goals.map((goal) => ({
          key: goal.id,
          title: goal.name,
          note: [
            goal.deadline && `${t('لحد')} ${dates.date(goal.deadline)}`,
            goal.completedAt && t('اتحقق'),
            archived(goal.archived),
          ],
          end: <Money value={goal.targetAmount} />,
        }))}
      />
      <ListCard
        title={t('الديون والسلف')}
        empty={t('مفيش ديون ولا سلف.')}
        rows={finance.debts.map((debt) => ({
          key: debt.id,
          title: debt.person.name,
          note: [t(debt.direction === 'LENT' ? 'سلّفه' : 'مستلف منه'), debt.title],
          end: (
            <>
              <Money value={debt.remaining} currency={debt.currency} />
              {debt.remaining === 0 && <Badge tone="brand">{t('خلصان')}</Badge>}
            </>
          ),
        }))}
      />
      <ListCard
        title={t('الالتزامات والاشتراكات')}
        empty={t('مفيش التزامات.')}
        rows={finance.recurring.map((item) => ({
          key: item.id,
          title: item.name,
          note: [
            t(FREQUENCY[item.frequency]),
            `${t('الجاية')} ${dates.date(item.nextDueDate)}`,
            archived(item.archived),
          ],
          end: <Money value={item.amount} currency={item.currency} />,
        }))}
      />
      <ListCard
        title={t('الاستثمارات')}
        empty={t('مضافش استثمارات.')}
        rows={finance.holdings.map((holding) => ({
          key: holding.id,
          title: holding.name ?? holding.symbol ?? t(HOLDINGS[holding.kind] ?? holding.kind),
          note: [t(HOLDINGS[holding.kind] ?? holding.kind), holding.quantity, holding.platform],
          end: <HoldingCost holding={holding} />,
        }))}
      />
    </div>
  );
}

function HoldingCost({ holding }: { holding: AdminUserFinance['holdings'][number] }) {
  const { t } = useTranslation();
  const paid = holding.costBasis ?? holding.principal;
  if (paid === null) return null;
  return (
    <span className="flex items-baseline gap-2 text-caption text-ink-600">
      {t('دفع فيها')} <Money value={paid} className="text-ink-900" />
    </span>
  );
}
