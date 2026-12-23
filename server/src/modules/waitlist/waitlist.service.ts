import type { Database } from '../../lib/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { normalizeMobile } from '../../lib/phone.js';

interface JoinInput {
  name: string;
  phone: string;
  email?: string | undefined;
  source: 'web' | 'mobile';
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export function createWaitlistService(db: Database, waitlistMode: boolean) {
  const positionOf = (createdAt: Date) =>
    db.waitlistEntry.count({ where: { createdAt: { lte: createdAt } } });

  async function join(input: JoinInput) {
    const phone = normalizeMobile(input.phone);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid mobile number', { field: 'phone' });
    const existing = await db.waitlistEntry.findUnique({ where: { phone } });
    if (existing) return { position: await positionOf(existing.createdAt) };
    try {
      const entry = await db.waitlistEntry.create({
        data: { name: input.name, phone, email: input.email ?? null, source: input.source },
      });
      return { position: await positionOf(entry.createdAt) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const entry = await db.waitlistEntry.findUniqueOrThrow({ where: { phone } });
      return { position: await positionOf(entry.createdAt) };
    }
  }

  async function list(page: number, pageSize: number) {
    const [total, rows] = await Promise.all([
      db.waitlistEntry.count(),
      db.waitlistEntry.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        source: row.source === 'mobile' ? ('mobile' as const) : ('web' as const),
        createdAt: row.createdAt.toISOString(),
      })),
      meta: { page, pageSize, total },
    };
  }

  return { join, list, launch: () => ({ waitlist: waitlistMode }) };
}

export type WaitlistService = ReturnType<typeof createWaitlistService>;
