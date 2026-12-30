import type { Logger } from 'pino';
import type { WaitlistEntry } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { normalizeEgyptianMobile } from '../../lib/phone.js';
import type { Database } from '../../lib/prisma.js';
import { assertNotBlocked } from '../blocks/blocks.service.js';
import type { AuthMail } from '../auth/mail.js';
import { GOVERNORATES } from './governorates.js';
import type { JoinWaitlistInput } from './waitlist.schemas.js';

export const FOUNDER_LIMIT = 500;

/** Serializes joins, so two people never get the same position and a repeat is always seen. */
const JOIN_LOCK = 7_204_501;

interface WaitlistDeps {
  db: Database;
  mail: AuthMail;
  logger: Pick<Logger, 'warn'>;
  waitlistMode: boolean;
  stocksEnabled: boolean;
}

const isFounder = (position: number) => position <= FOUNDER_LIMIT;

function present(row: WaitlistEntry) {
  return {
    id: row.id,
    position: row.position,
    founder: isFounder(row.position),
    name: row.name,
    phone: row.phone,
    email: row.email,
    governorate: GOVERNORATES.find((code) => code === row.governorate) ?? null,
    source: row.source === 'mobile' ? ('mobile' as const) : ('web' as const),
    utmSource: row.utmSource,
    utmMedium: row.utmMedium,
    utmCampaign: row.utmCampaign,
    utmContent: row.utmContent,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createWaitlistService({
  db,
  mail,
  logger,
  waitlistMode,
  stocksEnabled,
}: WaitlistDeps) {
  async function launch() {
    if (!waitlistMode) return { waitlist: false, founderOffer: false, stocks: stocksEnabled };
    const { _max } = await db.waitlistEntry.aggregate({ _max: { position: true } });
    return {
      waitlist: true,
      founderOffer: (_max.position ?? 0) < FOUNDER_LIMIT,
      stocks: stocksEnabled,
    };
  }

  async function join({ website, ...input }: JoinWaitlistInput) {
    if (website) throw new AppError('VALIDATION_FAILED', 'This sign-up looks automated');
    const phone = normalizeEgyptianMobile(input.phone);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter an Egyptian mobile number', {
        field: 'phone',
      });
    await assertNotBlocked(db, 'PHONE', phone);
    await assertNotBlocked(db, 'EMAIL', input.email);

    const result = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${JOIN_LOCK}::bigint)`;
      const existing = await tx.waitlistEntry.findFirst({
        where: { OR: [{ phone }, { email: input.email }] },
        orderBy: { position: 'asc' },
      });
      if (existing) return { position: existing.position, alreadyJoined: true };
      const { _max } = await tx.waitlistEntry.aggregate({ _max: { position: true } });
      const { position } = await tx.waitlistEntry.create({
        data: {
          position: (_max.position ?? 0) + 1,
          name: input.name,
          phone,
          email: input.email,
          governorate: input.governorate,
          source: input.source,
          utmSource: input.utmSource ?? null,
          utmMedium: input.utmMedium ?? null,
          utmCampaign: input.utmCampaign ?? null,
          utmContent: input.utmContent ?? null,
        },
      });
      return { position, alreadyJoined: false };
    });

    const founder = isFounder(result.position);
    if (!result.alreadyJoined && mail.enabled) {
      mail.sendWaitlistConfirmation(input.email, { ...result, founder }).catch((error: unknown) => {
        logger.warn({ err: error }, 'waitlist confirmation email failed');
      });
    }
    return { ...result, founder };
  }

  async function list(page: number, pageSize: number) {
    const [total, rows] = await Promise.all([
      db.waitlistEntry.count(),
      db.waitlistEntry.findMany({
        orderBy: { position: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { items: rows.map(present), meta: { page, pageSize, total } };
  }

  /** People may ask for their details to be deleted. The audit entry keeps no personal data. */
  async function remove(actorId: string, id: string) {
    await db.$transaction(async (tx) => {
      const { count } = await tx.waitlistEntry.deleteMany({ where: { id } });
      if (!count) throw new AppError('NOT_FOUND', 'Waitlist entry not found');
      await tx.auditLog.create({ data: { actorId, action: 'waitlist.delete', details: {} } });
    });
  }

  return { launch, join, list, remove };
}

export type WaitlistService = ReturnType<typeof createWaitlistService>;
