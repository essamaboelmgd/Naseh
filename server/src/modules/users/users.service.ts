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

  async function updateProfile(userId: string, changes: ProfileChanges) {
    await db.user.update({ where: { id: userId }, data: changes });
    return me(userId);
  }

  async function completeOnboarding(
    userId: string,
    profile: Required<Omit<ProfileChanges, 'locale'>>,
  ) {
    await db.user.update({ where: { id: userId }, data: { ...profile, onboardedAt: new Date() } });
    return me(userId);
  }

  return { me, updateProfile, completeOnboarding };
}

export type UserService = ReturnType<typeof createUserService>;
