import { Prisma, type Broadcast } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { FREE_PLAN } from '../subscriptions/plans.js';
import type { BroadcastAudienceInput, CreateBroadcastInput } from './broadcasts.schemas.js';

const livePaidSubscription = (now: Date): Prisma.SubscriptionWhereInput => ({
  status: { in: ['TRIALING', 'ACTIVE'] },
  currentPeriodEnd: { gt: now },
  planCode: { not: FREE_PLAN },
});

function audienceWhere(input: BroadcastAudienceInput | CreateBroadcastInput, now: Date) {
  const available = { status: 'ACTIVE' as const, demoExpiresAt: null };
  switch (input.audience) {
    case 'ALL':
      return available;
    case 'FREE':
      return { ...available, subscriptions: { none: livePaidSubscription(now) } };
    case 'PAID':
      return { ...available, subscriptions: { some: livePaidSubscription(now) } };
    case 'GOVERNORATE':
      return { ...available, governorate: input.governorate };
    case 'SELECTED':
      return { ...available, id: { in: input.userIds } };
  }
}

function sqlAudienceFilter(input: CreateBroadcastInput, now: Date) {
  switch (input.audience) {
    case 'ALL':
      return undefined;
    case 'FREE':
      return Prisma.sql`AND NOT EXISTS (
        SELECT 1 FROM "Subscription" AS s
        WHERE s."userId" = u."id"
          AND s."status" IN ('TRIALING', 'ACTIVE')
          AND s."currentPeriodEnd" > ${now}
          AND s."planCode" <> ${FREE_PLAN}
      )`;
    case 'PAID':
      return Prisma.sql`AND EXISTS (
        SELECT 1 FROM "Subscription" AS s
        WHERE s."userId" = u."id"
          AND s."status" IN ('TRIALING', 'ACTIVE')
          AND s."currentPeriodEnd" > ${now}
          AND s."planCode" <> ${FREE_PLAN}
      )`;
    case 'GOVERNORATE':
      return Prisma.sql`AND u."governorate" = ${input.governorate}`;
    case 'SELECTED':
      return Prisma.sql`AND u."id" IN (${Prisma.join(
        input.userIds.map((userId) => Prisma.sql`${userId}::uuid`),
      )})`;
  }
}

function selectedIdsFromDetails(details: Prisma.JsonValue | undefined): string[] | null {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  const ids = details.userIds;
  if (!Array.isArray(ids) || !ids.every((value) => typeof value === 'string')) return null;
  return ids;
}

const normalizedIds = (ids: readonly string[]) => [...ids].sort();

export function createBroadcastsService({ db }: { db: Database }) {
  async function preview(input: BroadcastAudienceInput) {
    return { recipients: await db.user.count({ where: audienceWhere(input, new Date()) }) };
  }

  async function create(actorId: string, input: CreateBroadcastInput) {
    const now = new Date();
    return db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`broadcast:${input.id}`}, 0))`;
      const existing = await tx.broadcast.findUnique({ where: { id: input.id } });
      if (existing) {
        let sameSelection = true;
        if (input.audience === 'SELECTED') {
          const saved = await tx.$queryRaw<{ details: Prisma.JsonValue }[]>`
            SELECT "details" FROM "AuditLog"
            WHERE "action" = 'broadcast.create'
              AND "details"->>'broadcastId' = ${input.id}
            ORDER BY "createdAt" ASC
            LIMIT 1
          `;
          const savedIds = selectedIdsFromDetails(saved[0]?.details);
          sameSelection =
            savedIds !== null &&
            JSON.stringify(normalizedIds(savedIds)) ===
              JSON.stringify(normalizedIds(input.userIds));
        }
        const sameContent =
          existing.title === input.title &&
          existing.body === input.body &&
          existing.link === input.link &&
          existing.audience === input.audience &&
          existing.governorate === (input.audience === 'GOVERNORATE' ? input.governorate : null) &&
          sameSelection;
        if (!sameContent) throw new AppError('CONFLICT', 'Broadcast id was already used');
        const readCount = await tx.notification.count({
          where: { broadcastId: input.id, readAt: { not: null } },
        });
        return present(existing, readCount);
      }

      const broadcast = await tx.broadcast.create({
        data: {
          id: input.id,
          title: input.title,
          body: input.body,
          link: input.link,
          audience: input.audience,
          governorate: input.audience === 'GOVERNORATE' ? input.governorate : null,
          createdById: actorId,
          createdAt: now,
        },
      });
      const filter = sqlAudienceFilter(input, now);
      const recipients = await tx.$executeRaw`
        INSERT INTO "Notification" (
          "id", "userId", "sourceKey", "kind", "title", "body", "link", "broadcastId", "createdAt"
        )
        SELECT
          gen_random_uuid(),
          u."id",
          'broadcast:' || ${input.id},
          'GENERAL'::"NotificationKind",
          ${input.title},
          ${input.body},
          ${input.link},
          ${input.id}::uuid,
          ${now}
        FROM "User" AS u
        WHERE u."status" = 'ACTIVE'::"UserStatus"
          AND u."demoExpiresAt" IS NULL
          ${filter ?? Prisma.empty}
      `;
      const saved = await tx.broadcast.update({
        where: { id: broadcast.id },
        data: { recipients },
      });
      const details: Prisma.InputJsonObject = {
        broadcastId: input.id,
        audience: input.audience,
        ...(input.audience === 'SELECTED' ? { userIds: normalizedIds(input.userIds) } : {}),
      };
      await tx.auditLog.create({
        data: { actorId, action: 'broadcast.create', details, createdAt: now },
      });
      return present(saved, 0);
    });
  }

  async function list(page: number, pageSize: number) {
    const [total, broadcasts] = await Promise.all([
      db.broadcast.count(),
      db.broadcast.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const ids = broadcasts.map(({ id }) => id);
    const readCounts = ids.length
      ? await db.notification.groupBy({
          by: ['broadcastId'],
          where: { broadcastId: { in: ids }, readAt: { not: null } },
          _count: { _all: true },
        })
      : [];
    const readCountById = new Map(readCounts.map((row) => [row.broadcastId, row._count._all]));
    return {
      items: broadcasts.map((broadcast) =>
        present(broadcast, readCountById.get(broadcast.id) ?? 0),
      ),
      meta: { page, pageSize, total },
    };
  }

  return { preview, create, list };
}

function present(
  broadcast: Pick<
    Broadcast,
    'id' | 'title' | 'body' | 'link' | 'audience' | 'governorate' | 'createdAt' | 'recipients'
  >,
  readCount: number,
) {
  return {
    id: broadcast.id,
    title: broadcast.title,
    body: broadcast.body,
    link: broadcast.link,
    audience: broadcast.audience,
    governorate: broadcast.governorate,
    createdAt: broadcast.createdAt.toISOString(),
    sentCount: broadcast.recipients,
    readCount,
  };
}

export type BroadcastsService = ReturnType<typeof createBroadcastsService>;
