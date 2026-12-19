import { AppError } from '../../lib/errors.js';

type DemoUser = { demoExpiresAt: Date | null; role: string };

export function assertDemoAccess(user: DemoUser, enabled: boolean, now = new Date()) {
  if (
    user.demoExpiresAt &&
    (!enabled || user.role !== 'USER' || user.demoExpiresAt.getTime() <= now.getTime())
  ) {
    throw new AppError('UNAUTHENTICATED', 'This demo account is unavailable');
  }
}
