import type { Database } from '../../lib/prisma.js';
import { sumMoney } from '../../lib/money.js';
import type { BudgetService } from '../budgets/budgets.service.js';
import type { DebtService } from '../debts/debts.service.js';
import type { Position, PositionService } from '../plan/position.js';
import { asLocale, labelText, reasonText, tipText } from './messages.js';
import { scoreHealth } from './scoring.js';

export const emergencySaved = (current: Position) =>
  sumMoney(
    current.goals.filter((goal) => goal.kind === 'EMERGENCY').map((goal) => goal.savedAmount),
  );

interface Dependencies {
  db: Database;
  position: PositionService;
  budgets: BudgetService;
  debts: DebtService;
}

export function createHealthService({ db, position, budgets, debts }: Dependencies) {
  async function forPosition(userId: string, current: Position) {
    const [budgetList, debtSummary] = await Promise.all([
      budgets.list(userId),
      debts.summary(userId),
    ]);
    const result = scoreHealth({
      income: current.history.windowIncome,
      spending: current.history.windowSpending,
      expectedIncome: current.income.expected,
      obligations: current.obligations.total,
      borrowed: debtSummary.borrowed,
      overdueDebts: debtSummary.overdueBorrowedCount,
      emergencySaved: emergencySaved(current),
      monthlySpending: current.history.monthlySpending,
      emergencyTargetMonths: current.settings.emergencyMonths,
      budgets: budgetList.budgets.map((budget) => budget.status),
    });

    const locale = asLocale(current.locale);
    const previous = await db.healthSnapshot.findFirst({
      where: { userId, periodStart: { lt: current.period.start } },
      orderBy: { periodStart: 'desc' },
    });
    if (result.score !== null) {
      await db.healthSnapshot.upsert({
        where: { userId_periodStart: { userId, periodStart: current.period.start } },
        create: { userId, periodStart: current.period.start, score: result.score },
        update: { score: result.score },
      });
    }

    return {
      score: result.score,
      label: result.label,
      labelText: result.label ? labelText(result.label, locale) : null,
      previousScore: previous?.score ?? null,
      delta: result.score !== null && previous ? result.score - previous.score : null,
      period: { start: current.period.start.toISOString(), end: current.period.end.toISOString() },
      components: result.components.map((entry) => ({
        ...entry,
        reason: { code: entry.reason.code, text: reasonText(entry.key, entry.reason, locale) },
      })),
      nextStep: result.focus
        ? { component: result.focus, message: tipText(result.focus, locale) }
        : null,
    };
  }

  async function overview(userId: string) {
    return forPosition(userId, await position.position(userId));
  }

  return { overview, forPosition };
}

export type HealthService = ReturnType<typeof createHealthService>;
