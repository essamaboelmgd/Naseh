import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import type { AccountService } from '../accounts/accounts.service.js';

const HOUR_MS = 60 * 60 * 1000;

type AccountReference = {
  id: string;
  name: string;
  kind: string;
  currency: string;
};

const presentAccountReference = (account: AccountReference | null) =>
  account
    ? {
        id: account.id,
        name: account.name,
        kind: account.kind,
        currency: account.currency,
      }
    : null;

export function createUserFinanceService({
  db,
  accounts,
}: {
  db: Database;
  accounts: AccountService;
}) {
  async function get(actorId: string, userId: string) {
    const now = new Date();
    return db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!user) throw new AppError('NOT_FOUND', 'User not found');

      const lockKey = `user.viewFinance:${actorId}:${userId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      const previousAudit = await tx.auditLog.findFirst({
        where: {
          actorId,
          targetUserId: userId,
          action: 'user.viewFinance',
          createdAt: { gt: new Date(now.getTime() - HOUR_MS) },
        },
        select: { id: true },
      });
      if (!previousAudit) {
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'user.viewFinance',
            targetUserId: userId,
            details: {},
            createdAt: now,
          },
        });
      }

      const [accountSnapshot, budgets, goals, debts, recurring, holdings, transactions] =
        await Promise.all([
          accounts.list(userId, true, tx),
          tx.budget.findMany({
            where: { userId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: {
              categories: { select: { category: { select: { id: true, name: true } } } },
            },
          }),
          tx.goal.findMany({
            where: { userId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          }),
          tx.debt.findMany({
            where: { userId },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            include: {
              person: { select: { id: true, name: true } },
              payments: { select: { amount: true } },
            },
          }),
          tx.recurringPayment.findMany({
            where: { userId },
            orderBy: [{ nextDueDate: 'asc' }, { id: 'asc' }],
          }),
          tx.holding.findMany({
            where: { userId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          }),
          tx.transaction.findMany({
            where: { userId },
            orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
            take: 50,
            include: {
              account: { select: { id: true, name: true, kind: true, currency: true } },
              toAccount: { select: { id: true, name: true, kind: true, currency: true } },
              category: { select: { id: true, name: true } },
            },
          }),
        ]);

      return {
        accounts: accountSnapshot.accounts,
        budgets: budgets.map((budget) => ({
          id: budget.id,
          name: budget.name,
          amount: toNumber(budget.amount),
          period: budget.period,
          alertPercent: budget.alertPercent,
          archived: budget.archivedAt !== null,
          categories: budget.categories.map(({ category }) => ({
            id: category.id,
            name: category.name,
          })),
        })),
        goals: goals.map((goal) => ({
          id: goal.id,
          kind: goal.kind,
          name: goal.name,
          targetAmount: toNumber(goal.targetAmount),
          monthlyContribution: toNumber(goal.monthlyContribution),
          deadline: goal.deadline?.toISOString() ?? null,
          priority: goal.priority,
          completedAt: goal.completedAt?.toISOString() ?? null,
          archived: goal.archivedAt !== null,
        })),
        debts: debts.map((debt) => {
          const paid = debt.payments.reduce((sum, payment) => sum + payment.amount, 0n);
          return {
            id: debt.id,
            direction: debt.direction,
            title: debt.title,
            amount: toNumber(debt.amount),
            paid: toNumber(paid),
            remaining: toNumber(debt.amount - paid),
            currency: debt.currency,
            occurredAt: debt.occurredAt.toISOString(),
            dueAt: debt.dueAt?.toISOString() ?? null,
            accountId: debt.accountId,
            person: debt.person,
          };
        }),
        recurring: recurring.map((item) => ({
          id: item.id,
          kind: item.kind,
          name: item.name,
          amount: toNumber(item.amount),
          currency: item.currency,
          accountId: item.accountId,
          categoryId: item.categoryId,
          frequency: item.frequency,
          nextDueDate: item.nextDueDate.toISOString(),
          totalInstallments: item.totalInstallments,
          archived: item.archivedAt !== null,
        })),
        holdings: holdings.map((holding) => ({
          id: holding.id,
          kind: holding.kind,
          name: holding.name,
          symbol: holding.symbol,
          quantity: holding.quantity?.toString() ?? null,
          costBasis: holding.costBasis === null ? null : toNumber(holding.costBasis),
          manualValue: holding.manualValue === null ? null : toNumber(holding.manualValue),
          principal: holding.principal === null ? null : toNumber(holding.principal),
          annualRateBp: holding.annualRateBp,
          startDate: holding.startDate?.toISOString() ?? null,
          endDate: holding.endDate?.toISOString() ?? null,
          payoutFrequency: holding.payoutFrequency,
          platform: holding.platform,
          yieldHandling: holding.yieldHandling,
          payoutAccountId: holding.payoutAccountId,
          closedAt: holding.closedAt?.toISOString() ?? null,
          createdAt: holding.createdAt.toISOString(),
        })),
        transactions: transactions.map((transaction) => ({
          id: transaction.id,
          type: transaction.type,
          amount: toNumber(transaction.amount),
          fee: toNumber(transaction.fee),
          toAmount: transaction.toAmount === null ? null : toNumber(transaction.toAmount),
          account: presentAccountReference(transaction.account),
          toAccount: presentAccountReference(transaction.toAccount),
          category: transaction.category,
          title: transaction.title,
          note: transaction.note,
          occurredAt: transaction.occurredAt.toISOString(),
          createdAt: transaction.createdAt.toISOString(),
        })),
      };
    });
  }

  return { get };
}

export type UserFinanceService = ReturnType<typeof createUserFinanceService>;
