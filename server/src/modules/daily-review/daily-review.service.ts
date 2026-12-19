import { addLocalDays, dateKey, startOfToday } from '../../lib/period.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';

export function createDailyReviewService(db: Database) {
  async function get(userId: string, now = new Date()) {
    const today = startOfToday(now);
    const tomorrow = addLocalDays(today, 1);
    const date = dateKey(today);
    const [reviews, transactions] = await Promise.all([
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
          category: { select: { name: true } },
        },
        orderBy: { occurredAt: 'desc' },
      }),
    ]);
    const reviewedDays = new Set(reviews.map((review) => review.day));
    const reviewed = reviewedDays.has(date);
    let cursor = reviewed ? today : addLocalDays(today, -1);
    let streak = 0;
    while (reviewedDays.has(dateKey(cursor))) {
      streak += 1;
      cursor = addLocalDays(cursor, -1);
    }
    return {
      date,
      streak,
      reviewed,
      days: Array.from({ length: 7 }, (_, index) => {
        const day = dateKey(addLocalDays(today, index - 6));
        return { date: day, reviewed: reviewedDays.has(day) };
      }),
      transactions: transactions.map((row) => ({
        id: row.id,
        title: row.title,
        type: row.type,
        amount: toNumber(row.amount),
        currency: row.account.currency,
        accountName: row.account.name,
        categoryName: row.category?.name ?? null,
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
