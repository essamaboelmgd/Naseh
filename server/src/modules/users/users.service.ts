import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { Governorate } from '../waitlist/governorates.js';
import { presentUser } from './users.presenter.js';

interface ProfileChanges {
  name?: string | undefined;
  currency?: string | undefined;
  salaryDay?: number | null | undefined;
  locale?: string | undefined;
  theme?: 'system' | 'light' | 'dark' | undefined;
  governorate?: Governorate | null | undefined;
}

/** Money that was received stays in the books, without anything that names the person. */
async function forgetOrders(tx: Prisma.TransactionClient, userId: string) {
  await tx.subscriptionOrder.deleteMany({
    where: { userId, OR: [{ status: { notIn: ['APPROVED', 'REFUNDED'] } }, { amount: 0 }] },
  });
  await tx.subscriptionOrder.updateMany({
    where: { userId },
    data: { reference: null, note: null, reviewNote: null },
  });
}

export function createUserService(db: Database, subscriptions: SubscriptionService) {
  async function me(userId: string) {
    const [user, subscription] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId } }),
      subscriptions.current(userId),
    ]);
    return { user: presentUser(user), subscription };
  }

  async function saveProfile(userId: string, changes: ProfileChanges & { onboardedAt?: Date }) {
    await db.$transaction(async (tx) => {
      let currencyChanged = false;
      if (changes.currency) {
        // Also conflicts with foreign-key inserts into currency-dependent tables.
        await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      } else {
        await lockRow(tx, 'User', userId);
      }
      if (changes.currency) {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { currency: true },
        });
        if (changes.currency !== user.currency) {
          currencyChanged = true;
          // These records have no stored currency or have a fixed EGP valuation.
          const [budgets, goals, splits, plan, holdings, snapshots] = await Promise.all([
            tx.budget.count({ where: { userId } }),
            tx.goal.count({ where: { userId } }),
            tx.splitBill.count({ where: { userId } }),
            tx.planSettings.count({ where: { userId } }),
            tx.holding.count({ where: { userId } }),
            tx.netWorthSnapshot.count({ where: { userId } }),
          ]);
          if (budgets || goals || splits || plan || holdings || snapshots) {
            throw new AppError(
              'CONFLICT',
              'Profile currency cannot change while financial records depend on it',
              {
                reason: 'CURRENCY_IN_USE',
              },
            );
          }
        }
      }
      await tx.user.update({
        where: { id: userId },
        data: {
          ...changes,
          ...(currencyChanged ? { currencyRevision: { increment: 1 } } : {}),
        },
      });
    });
  }

  async function updateProfile(userId: string, changes: ProfileChanges) {
    await saveProfile(userId, changes);
    return me(userId);
  }

  async function completeOnboarding(
    userId: string,
    profile: Required<Pick<ProfileChanges, 'name' | 'currency' | 'salaryDay'>> &
      Pick<ProfileChanges, 'governorate'>,
  ) {
    await saveProfile(userId, { ...profile, onboardedAt: new Date() });
    return me(userId);
  }

  async function deleteProfile(userId: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { phone: true },
      });
      // Remove debts first because their person relation uses RESTRICT.
      await tx.debt.deleteMany({ where: { userId } });
      if (user.phone) await tx.otpChallenge.deleteMany({ where: { phone: user.phone } });
      await forgetOrders(tx, userId);
      await tx.user.delete({ where: { id: userId } });
    });
  }

  return { me, updateProfile, completeOnboarding, deleteProfile };
}

export type UserService = ReturnType<typeof createUserService>;
