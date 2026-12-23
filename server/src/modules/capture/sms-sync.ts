import type { z } from 'zod';
import type { Account, BankSender, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import { DAY, MINUTE } from '../../lib/time.js';
import { OTHER_CATEGORY } from '../categories/defaults.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { TransactionService } from '../transactions/transactions.service.js';
import { candidateFingerprint, normalizeSender } from './candidate.js';
import type { bankSenderBody, smsSyncBody } from './capture.schemas.js';
import { previewSms, smsMessageFingerprint } from './sms.js';

/** Maximum interval for matching two notices about one transaction. */
export const SAME_TRANSACTION_WINDOW = 30 * MINUTE;
const MAX_TITLE = 60;

type Message = z.output<typeof smsSyncBody>['messages'][number];
type Sender = BankSender & { defaultAccount: Account | null };
type Parsed = ReturnType<typeof previewSms>;
type Clear = Parsed & { candidate: NonNullable<Parsed['candidate']> };

function presentSender(row: BankSender) {
  return {
    id: row.id,
    sender: row.label,
    defaultAccountId: row.defaultAccountId,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createSmsSync(
  db: Database,
  subscriptions: SubscriptionService,
  transactions: TransactionService,
) {
  async function settings(userId: string) {
    const [user, senders, { limits }] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: { smsAutoRecordAt: true } }),
      db.bankSender.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      subscriptions.current(userId),
    ]);
    return {
      autoRecord: user.smsAutoRecordAt !== null,
      consentedAt: user.smsAutoRecordAt?.toISOString() ?? null,
      senders: senders.map(presentSender),
      maxSenders: limits.bankSenders,
    };
  }

  async function setAutoRecord(userId: string, enabled: boolean) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { smsAutoRecordAt: true },
      });
      if (enabled === (user.smsAutoRecordAt !== null)) return;
      await tx.user.update({
        where: { id: userId },
        data: { smsAutoRecordAt: enabled ? new Date() : null },
      });
    });
    return settings(userId);
  }

  async function usableAccount(tx: Prisma.TransactionClient, userId: string, id: string) {
    const account = await tx.account.findFirst({ where: { id, userId } });
    if (!account) throw new AppError('NOT_FOUND', 'Account not found');
    if (account.archivedAt)
      throw new AppError('VALIDATION_FAILED', 'Choose an active account', {
        field: 'defaultAccountId',
      });
  }

  async function addSender(userId: string, input: z.output<typeof bankSenderBody>) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      if (input.defaultAccountId) await usableAccount(tx, userId, input.defaultAccountId);
      const address = normalizeSender(input.sender);
      const existing = await tx.bankSender.findUnique({
        where: { userId_address: { userId, address } },
      });
      if (existing) {
        if (input.defaultAccountId === undefined) return presentSender(existing);
        return presentSender(
          await tx.bankSender.update({
            where: { id: existing.id },
            data: { defaultAccountId: input.defaultAccountId },
          }),
        );
      }
      const { limits } = await subscriptions.current(userId, tx);
      const count = await tx.bankSender.count({ where: { userId } });
      if (limits.bankSenders !== null && count >= limits.bankSenders)
        throw new AppError('PLAN_LIMIT_REACHED', 'Your plan limits bank senders', {
          limit: 'bankSenders',
          max: limits.bankSenders,
        });
      return presentSender(
        await tx.bankSender.create({
          data: {
            userId,
            address,
            label: input.sender,
            defaultAccountId: input.defaultAccountId ?? null,
          },
        }),
      );
    });
  }

  async function updateSender(userId: string, id: string, defaultAccountId: string | null) {
    return db.$transaction(async (tx) => {
      const row = await tx.bankSender.findFirst({ where: { id, userId } });
      if (!row) throw new AppError('NOT_FOUND', 'Bank sender not found');
      if (defaultAccountId) await usableAccount(tx, userId, defaultAccountId);
      return presentSender(
        await tx.bankSender.update({ where: { id }, data: { defaultAccountId } }),
      );
    });
  }

  async function removeSender(userId: string, id: string) {
    const { count } = await db.bankSender.deleteMany({ where: { id, userId } });
    if (count === 0) throw new AppError('NOT_FOUND', 'Bank sender not found');
  }

  /** The candidate or transaction an earlier message about the same money produced. */
  async function sameTransaction(
    tx: Prisma.TransactionClient,
    userId: string,
    parsed: Clear,
    sender: Sender,
    text: string,
  ) {
    const at = new Date(parsed.candidate.occurredAt).getTime();
    const window = {
      gte: new Date(at - SAME_TRANSACTION_WINDOW),
      lte: new Date(at + SAME_TRANSACTION_WINDOW),
    };
    const amount = BigInt(parsed.candidate.amount);
    const accountId = sender.defaultAccountId;
    const candidates = await tx.captureCandidate.findMany({
      where: {
        userId,
        source: 'SMS',
        type: parsed.candidate.type,
        amount,
        currency: parsed.candidate.currency,
        occurredAt: window,
        OR: [{ sender: sender.address }, ...(accountId ? [{ accountId }] : [])],
      },
      orderBy: { occurredAt: 'desc' },
    });
    for (const candidate of candidates) {
      const earlierBalance = candidate.balanceAfter;
      const laterBalance = parsed.balanceAfter === null ? null : BigInt(parsed.balanceAfter);
      const balanceProvesMatch =
        earlierBalance !== null &&
        laterBalance !== null &&
        (parsed.candidate.type === 'INCOME' ? earlierBalance + amount : earlierBalance - amount) ===
          laterBalance;
      const balanceConfirmation =
        earlierBalance === null &&
        laterBalance !== null &&
        /(?:تم\s*(?:إضافة|اضافة)|added to your account)/i.test(text);
      if (balanceProvesMatch || balanceConfirmation) return candidate;
    }
    return null;
  }

  async function autoRecord(
    tx: Prisma.TransactionClient,
    userId: string,
    parsed: Clear,
    sender: Sender,
  ) {
    const account = sender.defaultAccount;
    if (!account || account.archivedAt || account.currency !== parsed.candidate.currency)
      return null;
    const category = await tx.category.findFirst({
      where: { userId, key: OTHER_CATEGORY[parsed.candidate.type], archivedAt: null },
      select: { id: true },
    });
    if (!category) return null;
    try {
      const transaction = await transactions.create(
        userId,
        {
          type: parsed.candidate.type,
          accountId: account.id,
          amount: parsed.candidate.amount,
          categoryId: category.id,
          title: (parsed.counterparty ?? sender.label).slice(0, MAX_TITLE),
          occurredAt: parsed.candidate.occurredAt,
        },
        tx,
      );
      return transaction.id;
    } catch (error) {
      if (error instanceof AppError) return null;
      throw error;
    }
  }

  async function sync(userId: string, messages: Message[]) {
    return db.$transaction(
      async (tx) => {
        await lockRow(tx, 'User', userId);
        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { smsAutoRecordAt: true },
        });
        const senders = new Map(
          (
            await tx.bankSender.findMany({ where: { userId }, include: { defaultAccount: true } })
          ).map((sender) => [sender.address, sender]),
        );
        const counts = { recorded: 0, pending: 0, duplicates: 0, ignored: 0 };
        const ordered = [...messages].sort(
          (a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime(),
        );
        for (const message of ordered) {
          const sender = senders.get(normalizeSender(message.sender));
          if (!sender) {
            counts.ignored++;
            continue;
          }
          const fingerprint = smsMessageFingerprint(
            message.sender,
            message.receivedAt,
            message.text,
          );
          const seen = await tx.smsMessage.findUnique({
            where: { userId_fingerprint: { userId, fingerprint } },
          });
          if (seen) {
            counts.duplicates++;
            continue;
          }
          const outcome = await handle(tx, userId, message, sender, user.smsAutoRecordAt);
          counts[outcome.result]++;
          await tx.smsMessage.create({
            data: { userId, fingerprint, candidateId: outcome.candidateId },
          });
        }
        const pendingTotal = await tx.captureCandidate.count({
          where: { userId, source: 'SMS', status: 'PENDING' },
        });
        return { ...counts, pendingTotal };
      },
      { timeout: 60_000 },
    );
  }

  async function handle(
    tx: Prisma.TransactionClient,
    userId: string,
    message: Message,
    sender: Sender,
    consentedAt: Date | null,
  ): Promise<{
    result: 'recorded' | 'pending' | 'duplicates' | 'ignored';
    candidateId: string | null;
  }> {
    const parsed = previewSms(message);
    const receivedAt = new Date(message.receivedAt);
    if (!parsed.candidate || receivedAt.getTime() > Date.now() + DAY)
      return { result: 'ignored', candidateId: null };
    const clear = parsed;
    const same = await sameTransaction(tx, userId, clear, sender, message.text);
    if (same) {
      const extra = {
        ...(same.balanceAfter === null && clear.balanceAfter !== null
          ? { balanceAfter: BigInt(clear.balanceAfter) }
          : {}),
        ...(same.counterparty === null && clear.counterparty !== null
          ? { counterparty: clear.counterparty }
          : {}),
      };
      if (Object.keys(extra).length > 0)
        await tx.captureCandidate.update({ where: { id: same.id }, data: extra });
      return { result: 'duplicates', candidateId: same.id };
    }
    const key = candidateFingerprint(clear.candidate, sender.address);
    const staged = await tx.captureCandidate.findUnique({
      where: { userId_fingerprint: { userId, fingerprint: key } },
    });
    if (staged) return { result: 'duplicates', candidateId: staged.id };
    const transactionId =
      consentedAt && receivedAt >= consentedAt ? await autoRecord(tx, userId, clear, sender) : null;
    const account = sender.defaultAccount;
    const row = await tx.captureCandidate.create({
      data: {
        userId,
        fingerprint: key,
        source: 'SMS',
        status: transactionId ? 'CONFIRMED' : 'PENDING',
        type: clear.candidate.type,
        amount: BigInt(clear.candidate.amount),
        currency: clear.candidate.currency,
        occurredAt: receivedAt,
        title: clear.counterparty?.slice(0, MAX_TITLE) ?? null,
        sender: sender.address,
        accountId:
          account && !account.archivedAt && account.currency === clear.candidate.currency
            ? account.id
            : null,
        transactionId,
        balanceAfter: clear.balanceAfter === null ? null : BigInt(clear.balanceAfter),
        counterparty: clear.counterparty,
      },
    });
    return { result: transactionId ? 'recorded' : 'pending', candidateId: row.id };
  }

  return { settings, setAutoRecord, addSender, updateSender, removeSender, sync };
}
