import { AppError } from '../../lib/errors.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { presentUser } from './users.presenter.js';

interface ProfileChanges {
  name?: string | undefined;
  currency?: string | undefined;
  salaryDay?: number | null | undefined;
  locale?: string | undefined;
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
      await lockRow(tx, 'User', userId);
      if (
        changes.currency &&
        changes.currency !== 'EGP' &&
        (await tx.holdingTrade.count({ where: { holding: { userId }, accountId: { not: null } } }))
      ) {
        throw new AppError(
          'CONFLICT',
          'The profile currency cannot change while account-linked holding trades exist',
        );
      }
      await tx.user.update({ where: { id: userId }, data: changes });
    });
  }

  async function updateProfile(userId: string, changes: ProfileChanges) {
    await saveProfile(userId, changes);
    return me(userId);
  }

  async function completeOnboarding(
    userId: string,
    profile: Required<Omit<ProfileChanges, 'locale'>>,
  ) {
    await saveProfile(userId, { ...profile, onboardedAt: new Date() });
    return me(userId);
  }

  return { me, updateProfile, completeOnboarding };
}

export type UserService = ReturnType<typeof createUserService>;
