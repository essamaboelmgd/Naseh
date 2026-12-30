import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';

/** Serializes everything that can start or stop a plan for one person. */
export async function lockUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('NOT_FOUND', 'User not found');
  if (user.demoExpiresAt) throw new AppError('FORBIDDEN', 'Demo accounts cannot subscribe');
  return user;
}
