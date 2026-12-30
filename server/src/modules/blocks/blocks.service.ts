import { isIP } from 'node:net';
import { z } from 'zod';
import type { BlockEntry, Prisma, User } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { addLocalDays } from '../../lib/period.js';
import { normalizeMobile } from '../../lib/phone.js';
import type { Database } from '../../lib/prisma.js';
import {
  blockEntrySchema,
  type BlockUserInput,
  type CreateBlockInput,
  type UpdateBlockInput,
} from './blocks.schemas.js';

export const BLOCK_IP_CACHE_TTL_MS = 15_000;

let blockIpCacheVersion = 0;

export function invalidateBlockIpCache() {
  blockIpCacheVersion += 1;
}

export function getBlockIpCacheVersion() {
  return blockIpCacheVersion;
}

export function normalizeIp(input: string | null | undefined): string | null {
  if (!input) return null;
  const value = input.trim();
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value);
  if (mapped) {
    const address = mapped[1];
    return address && isIP(address) === 4 ? address : null;
  }
  const version = isIP(value);
  if (version === 0) return null;
  if (version === 4) return value;
  try {
    const canonical = new URL(`http://[${value}]/`).hostname.slice(1, -1).toLowerCase();
    const groups = ipv6Groups(canonical);
    if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
      const high = groups[6] ?? 0;
      const low = groups[7] ?? 0;
      return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
    }
    return canonical;
  } catch {
    return null;
  }
}

function ipv6Groups(address: string): number[] {
  const [left = '', right = ''] = address.split('::');
  const leftGroups = left ? left.split(':') : [];
  const rightGroups = right ? right.split(':') : [];
  const missing = 8 - leftGroups.length - rightGroups.length;
  return [
    ...leftGroups,
    ...Array.from({ length: Math.max(0, missing) }, () => '0'),
    ...rightGroups,
  ].map((group) => Number.parseInt(group, 16));
}

export function isPrivateOrLoopbackIp(address: string): boolean {
  const normalized = normalizeIp(address);
  if (!normalized) return true;
  if (isIP(normalized) === 4) {
    const [first = 0, second = 0] = normalized.split('.').map(Number);
    return (
      first === 10 ||
      first === 127 ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 169 && second === 254)
    );
  }
  const groups = ipv6Groups(normalized);
  const first = groups[0] ?? 0;
  return (
    normalized === '::' ||
    normalized === '::1' ||
    (first & 0xfe00) === 0xfc00 ||
    (first & 0xffc0) === 0xfe80
  );
}

export async function assertNotBlocked(
  db: Pick<Database, 'blockEntry'>,
  kind: 'PHONE' | 'EMAIL',
  value: string | null | undefined,
) {
  if (!value) return;
  const blocked = await db.blockEntry.findFirst({
    where: {
      kind,
      value,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { id: true },
  });
  if (blocked) throw new AppError('BLOCKED', 'This sign-in detail is blocked');
}

export async function assertUserNotBlocked(db: Pick<Database, 'blockEntry'>, user: User) {
  await assertNotBlocked(db, 'PHONE', user.phone);
  await assertNotBlocked(db, 'EMAIL', user.email);
}

function normalizeBlockValue(kind: CreateBlockInput['kind'], value: string): string {
  if (kind === 'PHONE') {
    const phone = normalizeMobile(value);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid mobile number', { field: 'value' });
    return phone;
  }
  if (kind === 'EMAIL') {
    const email = value.trim().toLowerCase();
    if (!z.email().safeParse(email).success)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid email address', { field: 'value' });
    return email;
  }
  const address = normalizeIp(value);
  if (!address)
    throw new AppError('VALIDATION_FAILED', 'Enter a valid IP address', { field: 'value' });
  return address;
}

type Transaction = Prisma.TransactionClient;

async function matchingUser(tx: Transaction, kind: 'PHONE' | 'EMAIL', value: string) {
  return kind === 'PHONE'
    ? tx.user.findUnique({ where: { phone: value } })
    : tx.user.findUnique({ where: { email: value } });
}

async function assertCanBlock(
  tx: Transaction,
  actorId: string,
  kind: CreateBlockInput['kind'],
  value: string,
  currentIp: string | undefined,
) {
  if (kind === 'IP') {
    const actorAddress = normalizeIp(currentIp);
    if (isPrivateOrLoopbackIp(value) || (actorAddress !== null && actorAddress === value)) {
      throw new AppError('FORBIDDEN', 'This IP address cannot be blocked');
    }
    return null;
  }

  const actor = await tx.user.findUnique({
    where: { id: actorId },
    select: { phone: true, email: true },
  });
  if ((kind === 'PHONE' && actor?.phone === value) || (kind === 'EMAIL' && actor?.email === value))
    throw new AppError('FORBIDDEN', 'You cannot block your own sign-in detail');
  const user = await matchingUser(tx, kind, value);
  if (user?.role === 'ADMIN')
    throw new AppError('FORBIDDEN', 'An admin sign-in detail cannot be blocked');
  return user;
}

function present(entry: BlockEntry & { createdBy: { name: string | null } | null }) {
  return blockEntrySchema.parse({
    id: entry.id,
    kind: entry.kind,
    value: entry.value,
    reason: entry.reason,
    createdAt: entry.createdAt.toISOString(),
    expiresAt: entry.expiresAt?.toISOString() ?? null,
    creatorName: entry.createdBy?.name ?? null,
  });
}

const suspended = (user: Pick<User, 'id' | 'name' | 'phone' | 'email'> | null) =>
  user
    ? {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        status: 'SUSPENDED' as const,
      }
    : null;

export function createBlocksService({ db }: { db: Database }) {
  async function list({
    page,
    pageSize,
    kind,
    search,
  }: {
    page: number;
    pageSize: number;
    kind?: CreateBlockInput['kind'];
    search?: string;
  }) {
    const where: Prisma.BlockEntryWhereInput = {
      ...(kind ? { kind } : {}),
      ...(search
        ? {
            OR: [
              { value: { contains: search, mode: 'insensitive' } },
              { reason: { contains: search, mode: 'insensitive' } },
              { createdBy: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      db.blockEntry.count({ where }),
      db.blockEntry.findMany({
        where,
        include: { createdBy: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { items: rows.map(present), meta: { page, pageSize, total } };
  }

  async function upsertEntry(
    tx: Transaction,
    actorId: string,
    kind: CreateBlockInput['kind'],
    value: string,
    reason: string,
    expiresAt: Date | null,
  ) {
    // Without `include` this is one INSERT … ON CONFLICT, safe when two admins block at once.
    const { id } = await tx.blockEntry.upsert({
      where: { kind_value: { kind, value } },
      create: { kind, value, reason, expiresAt, createdById: actorId },
      update: { reason, expiresAt, createdById: actorId },
    });
    return tx.blockEntry.findUniqueOrThrow({
      where: { id },
      include: { createdBy: { select: { name: true } } },
    });
  }

  const signOutEverywhere = (tx: Transaction, userId: string) =>
    tx.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

  async function suspendAndRevoke(tx: Transaction, user: User) {
    const updated = await tx.user.update({
      where: { id: user.id },
      data: { status: 'SUSPENDED' },
    });
    await signOutEverywhere(tx, user.id);
    return updated;
  }

  async function create(actorId: string, currentIp: string | undefined, input: CreateBlockInput) {
    const value = normalizeBlockValue(input.kind, input.value);
    const expiresAt =
      input.expiresAt === undefined
        ? input.kind === 'IP'
          ? addLocalDays(new Date(), 7)
          : null
        : new Date(input.expiresAt);
    const result = await db.$transaction(async (tx) => {
      let user: User | null = null;
      if (input.kind === 'IP') await assertCanBlock(tx, actorId, input.kind, value, currentIp);
      else user = await assertCanBlock(tx, actorId, input.kind, value, currentIp);
      const entry = await upsertEntry(tx, actorId, input.kind, value, input.reason, expiresAt);
      // A block with an end date only signs the person out, so they can come back when it ends.
      const suspendedUser = user && !expiresAt ? await suspendAndRevoke(tx, user) : null;
      if (user && expiresAt) await signOutEverywhere(tx, user.id);
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: user?.id ?? null,
          action: 'block.create',
          details: { kind: input.kind, reason: input.reason },
        },
      });
      return { entry: present(entry), suspendedUser: suspended(suspendedUser) };
    });
    invalidateBlockIpCache();
    return result;
  }

  async function blockUser(
    actorId: string,
    targetId: string,
    currentIp: string | undefined,
    input: BlockUserInput,
  ) {
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: targetId } });
      if (!user) throw new AppError('NOT_FOUND', 'User not found');
      if (user.role === 'ADMIN')
        throw new AppError('FORBIDDEN', 'An admin account cannot be blocked');
      const candidates: Array<{ kind: CreateBlockInput['kind']; value: string }> = [];
      if (user.phone) candidates.push({ kind: 'PHONE', value: user.phone });
      if (user.email) candidates.push({ kind: 'EMAIL', value: user.email });
      if (input.includeIp) {
        const lastSession = await tx.session.findFirst({
          where: { userId: targetId, ip: { not: null } },
          orderBy: { createdAt: 'desc' },
          select: { ip: true },
        });
        const address = normalizeIp(lastSession?.ip);
        if (address && !isPrivateOrLoopbackIp(address) && address !== normalizeIp(currentIp))
          candidates.push({ kind: 'IP', value: address });
      }
      if (!candidates.length)
        throw new AppError('CONFLICT', 'This user has no blockable sign-in details');

      const entries = [];
      for (const candidate of candidates) {
        const value = normalizeBlockValue(candidate.kind, candidate.value);
        await assertCanBlock(tx, actorId, candidate.kind, value, currentIp);
        const expiresAt = candidate.kind === 'IP' ? addLocalDays(new Date(), 7) : null;
        entries.push(
          await upsertEntry(tx, actorId, candidate.kind, value, input.reason, expiresAt),
        );
      }
      const suspendedUser = await suspendAndRevoke(tx, user);
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: user.id,
          action: 'block.user',
          details: { kinds: candidates.map(({ kind }) => kind), reason: input.reason },
        },
      });
      return { entries: entries.map(present), suspendedUser: suspended(suspendedUser) };
    });
    invalidateBlockIpCache();
    return result;
  }

  async function update(actorId: string, id: string, { reason }: UpdateBlockInput) {
    return db.$transaction(async (tx) => {
      const previous = await tx.blockEntry.findUnique({ where: { id } });
      if (!previous) throw new AppError('NOT_FOUND', 'Block entry not found');
      const entry = await tx.blockEntry.update({
        where: { id },
        data: { reason },
        include: { createdBy: { select: { name: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: null,
          action: 'block.update',
          details: { kind: entry.kind, reason, previousReason: previous.reason },
        },
      });
      return present(entry);
    });
  }

  async function remove(actorId: string, id: string) {
    const result = await db.$transaction(async (tx) => {
      const entry = await tx.blockEntry.findUnique({ where: { id } });
      if (!entry) throw new AppError('NOT_FOUND', 'Block entry not found');
      await tx.blockEntry.delete({ where: { id } });
      const user =
        entry.kind === 'PHONE'
          ? await tx.user.findUnique({ where: { phone: entry.value }, select: { status: true } })
          : entry.kind === 'EMAIL'
            ? await tx.user.findUnique({ where: { email: entry.value }, select: { status: true } })
            : null;
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: null,
          action: 'block.delete',
          details: { kind: entry.kind, reason: entry.reason },
        },
      });
      return { accountStillSuspended: user?.status === 'SUSPENDED' };
    });
    invalidateBlockIpCache();
    return result;
  }

  return { list, create, blockUser, update, remove };
}

export type BlocksService = ReturnType<typeof createBlocksService>;
