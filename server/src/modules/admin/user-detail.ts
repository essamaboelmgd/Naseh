import type { Prisma, SubscriptionOrder, User } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { normalizeEgyptianMobile } from '../../lib/phone.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { presentUser } from '../users/users.presenter.js';

export const presentAdminUser = (user: User, planCode: string) => ({
  ...presentUser(user),
  status: user.status,
  planCode,
  lastSeenAt: user.lastSeenAt?.toISOString() ?? null,
  governorate: user.governorate,
  utmSource: user.utmSource,
});

const auditInclude = { actor: { select: { id: true, name: true } } } as const;
type AuditRow = Prisma.AuditLogGetPayload<{ include: typeof auditInclude }>;

const presentAudit = (entry: AuditRow) => ({
  id: entry.id,
  action: entry.action,
  actor: entry.actor,
  targetUserId: entry.targetUserId,
  details: (entry.details as Record<string, unknown> | null) ?? null,
  createdAt: entry.createdAt.toISOString(),
});

const presentOrder = (
  order: Pick<
    SubscriptionOrder,
    | 'id'
    | 'planCode'
    | 'term'
    | 'days'
    | 'amount'
    | 'status'
    | 'source'
    | 'method'
    | 'createdAt'
    | 'reviewedAt'
  >,
) => ({
  id: order.id,
  planCode: order.planCode,
  term: order.term,
  days: order.days,
  amount: order.amount,
  status: order.status,
  source: order.source,
  method: order.method,
  createdAt: order.createdAt.toISOString(),
  reviewedAt: order.reviewedAt?.toISOString() ?? null,
});

export function createUserDetailService({
  db,
  subscriptions,
}: {
  db: Database;
  subscriptions: SubscriptionService;
}) {
  async function get(userId: string) {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('NOT_FOUND', 'User not found');

    const email = user.email?.trim().toLowerCase() ?? null;
    const phone = user.phone ? normalizeEgyptianMobile(user.phone) : null;
    const [
      subscription,
      history,
      activeSessions,
      sessions,
      audit,
      accountCount,
      transactionCount,
      budgetCount,
      goalCount,
      debtCount,
      peopleCount,
      recurringCount,
      holdingCount,
      lastRecorded,
      paidOrders,
      orders,
      redemptions,
      offerClaims,
      phoneEntry,
      emailEntry,
    ] = await Promise.all([
      subscriptions.current(userId),
      db.subscription.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          planCode: true,
          status: true,
          source: true,
          currentPeriodEnd: true,
          createdAt: true,
        },
      }),
      db.session.count({
        where: { userId, revokedAt: null, replacedAt: null, expiresAt: { gt: new Date() } },
      }),
      db.session.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          userAgent: true,
          ip: true,
          authenticatedAt: true,
          expiresAt: true,
          revokedAt: true,
          replacedAt: true,
          createdAt: true,
        },
      }),
      db.auditLog.findMany({
        where: { targetUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: auditInclude,
      }),
      db.account.count({ where: { userId } }),
      db.transaction.count({ where: { userId } }),
      db.budget.count({ where: { userId } }),
      db.goal.count({ where: { userId } }),
      db.debt.count({ where: { userId } }),
      db.person.count({ where: { userId } }),
      db.recurringPayment.count({ where: { userId } }),
      db.holding.count({ where: { userId } }),
      db.transaction.findFirst({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { createdAt: true },
      }),
      db.subscriptionOrder.aggregate({
        where: { userId, status: 'APPROVED' },
        _sum: { amount: true },
      }),
      db.subscriptionOrder.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          planCode: true,
          term: true,
          days: true,
          amount: true,
          status: true,
          source: true,
          method: true,
          createdAt: true,
          reviewedAt: true,
        },
      }),
      db.promoRedemption.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { promoCodeId: 'asc' }],
        select: {
          createdAt: true,
          promoCode: { select: { code: true, kind: true } },
        },
      }),
      db.offerClaim.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { offerId: 'asc' }],
        select: { createdAt: true, offer: { select: { name: true } } },
      }),
      phone
        ? db.waitlistEntry.findUnique({
            where: { phone },
            select: {
              id: true,
              position: true,
              name: true,
              phone: true,
              email: true,
              governorate: true,
              source: true,
              utmSource: true,
              utmMedium: true,
              utmCampaign: true,
              utmContent: true,
              createdAt: true,
            },
          })
        : Promise.resolve(null),
      email
        ? db.waitlistEntry.findUnique({
            where: { email },
            select: {
              id: true,
              position: true,
              name: true,
              phone: true,
              email: true,
              governorate: true,
              source: true,
              utmSource: true,
              utmMedium: true,
              utmCampaign: true,
              utmContent: true,
              createdAt: true,
            },
          })
        : Promise.resolve(null),
    ]);

    const waitlistEntry = phoneEntry ?? emailEntry;
    return {
      user: presentAdminUser(user, subscription.planCode),
      subscription,
      history: history.map((row) => ({
        ...row,
        currentPeriodEnd: row.currentPeriodEnd.toISOString(),
        createdAt: row.createdAt.toISOString(),
      })),
      activeSessions,
      finance: {
        accounts: accountCount,
        transactions: transactionCount,
        budgets: budgetCount,
        recurring: recurringCount,
        debts: debtCount,
        people: peopleCount,
        lastTransactionAt: lastRecorded?.createdAt.toISOString() ?? null,
      },
      attribution: {
        governorate: user.governorate,
        utmSource: user.utmSource,
        utmMedium: user.utmMedium,
        utmCampaign: user.utmCampaign,
        utmContent: user.utmContent,
        referrer: user.referrer,
        signupClient: user.signupClient,
      },
      emailVerified: user.emailVerifiedAt !== null,
      phoneVerified: user.phoneVerifiedAt !== null,
      totalPaid: paidOrders._sum.amount ?? 0,
      orders: orders.map(presentOrder),
      redemptions: redemptions.map(({ promoCode, createdAt }) => ({
        code: promoCode.code,
        kind: promoCode.kind,
        date: createdAt.toISOString(),
      })),
      offerClaims: offerClaims.map(({ offer, createdAt }) => ({
        name: offer.name,
        date: createdAt.toISOString(),
      })),
      sessions: sessions.map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        ip: session.ip,
        lastUsedAt: null,
        lastAuthenticatedAt: session.authenticatedAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
        revoked: session.revokedAt !== null || session.replacedAt !== null,
        createdAt: session.createdAt.toISOString(),
      })),
      waitlist: waitlistEntry
        ? {
            ...waitlistEntry,
            createdAt: waitlistEntry.createdAt.toISOString(),
          }
        : null,
      activity: {
        accounts: accountCount,
        transactions: transactionCount,
        budgets: budgetCount,
        goals: goalCount,
        debts: debtCount,
        recurring: recurringCount,
        holdings: holdingCount,
        lastRecordedAt: lastRecorded?.createdAt.toISOString() ?? null,
      },
      audit: audit.map(presentAudit),
    };
  }

  return { get };
}

export type UserDetailService = ReturnType<typeof createUserDetailService>;
