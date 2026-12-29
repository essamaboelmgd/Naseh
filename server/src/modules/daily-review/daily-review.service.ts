import { addLocalDays, dateKey, startOfToday } from '../../lib/period.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';

export function createDailyReviewService(db: Database) {
  async function get(userId: string, now = new Date()) {
    const today = startOfToday(now);
    const tomorrow = addLocalDays(today, 1);
    const date = dateKey(today);
    const [reviews, transactions, recordedDays] = await Promise.all([
      db.dailyReview.findMany({ where: { userId }, select: { day: true } }),
      db.transaction.findMany({
        where: {
          userId,
          occurredAt: { gte: today, lt: tomorrow, lte: now },
          type: { in: ['EXPENSE', 'INCOME', 'TRANSFER', 'REFUND'] },
        },
        select: {
          id: true,
          title: true,
          type: true,
          amount: true,
          account: { select: { currency: true, name: true } },
          toAccount: { select: { name: true } },
          category: { select: { name: true, icon: true, tone: true } },
        },
        orderBy: { occurredAt: 'desc' },
      }),
      db.transaction.findMany({
        where: {
          userId,
          occurredAt: { gte: addLocalDays(today, -365), lte: now },
          type: { in: ['EXPENSE', 'INCOME', 'TRANSFER', 'REFUND'] },
        },
        select: { occurredAt: true },
      }),
    ]);
    const reviewedDays = new Set(reviews.map((review) => review.day));
    const activeDays = new Set([
      ...reviewedDays,
      ...recordedDays.map((transaction) => dateKey(transaction.occurredAt)),
    ]);
    const reviewed = reviewedDays.has(date);
    let cursor = activeDays.has(date) ? today : addLocalDays(today, -1);
    let streak = 0;
    while (activeDays.has(dateKey(cursor))) {
      streak += 1;
      cursor = addLocalDays(cursor, -1);
    }
    return {
      date,
      streak,
      reviewed,
      days: Array.from({ length: 7 }, (_, index) => {
        const day = dateKey(addLocalDays(today, index - 6));
        return { date: day, reviewed: reviewedDays.has(day), active: activeDays.has(day) };
      }),
      transactions: transactions.map((row) => ({
        id: row.id,
        title: row.title,
        type: row.type,
        amount: toNumber(row.amount),
        currency: row.account.currency,
        accountName: row.account.name,
        toAccountName: row.toAccount?.name ?? null,
        categoryName: row.category?.name ?? null,
        categoryIcon: row.category?.icon ?? null,
        categoryTone: row.category?.tone ?? null,
      })),
    };
  }

  async function complete(userId: string) {
    const now = new Date();
    const day = dateKey(now);
    await db.dailyReview.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day },
      update: {},
    });
    return get(userId, now);
  }
  return { get, complete };
}

export type DailyReviewService = ReturnType<typeof createDailyReviewService>;
