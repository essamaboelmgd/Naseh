import type { Prisma } from '../../generated/prisma/client.js';
import { addMs, DAY } from '../../lib/time.js';

interface PaidOrder {
  userId: string | null;
  planCode: string;
  days: number;
  subscriptionId: string | null;
}

/**
 * Takes back the days of an order that were not used yet. Every later order on the same plan starts
 * that much earlier, so its own days stay whole. The caller holds the user's row lock.
 */
export async function takeBackUnusedDays(
  tx: Prisma.TransactionClient,
  { userId, planCode, days, subscriptionId }: PaidOrder,
) {
  if (!userId || !subscriptionId) return;
  const own = await tx.subscription.findUnique({ where: { id: subscriptionId } });
  if (!own) return;

  const now = new Date();
  const remaining = own.currentPeriodEnd.getTime() - now.getTime();
  const unused = Math.min(Math.max(remaining, 0), days * DAY);
  if (unused === 0) return;

  const later = await tx.subscription.findMany({
    where: { userId, createdAt: { gt: own.createdAt } },
    orderBy: { createdAt: 'asc' },
  });
  // Another plan in between replaced these days already.
  const replacedAt = later.findIndex((subscription) => subscription.planCode !== planCode);
  const chain = [own, ...(replacedAt === -1 ? later : later.slice(0, replacedAt))];

  for (const subscription of chain) {
    const end = addMs(subscription.currentPeriodEnd, -unused);
    const stops = subscription.status === 'ACTIVE' && end <= now;
    await tx.subscription.update({
      where: { id: subscription.id },
      data: {
        currentPeriodEnd: stops ? now : end,
        ...(stops ? { status: 'CANCELED', canceledAt: now } : {}),
      },
    });
  }
}
