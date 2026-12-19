import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';
import type { Env } from '../../config/env.js';
import { randomToken, safeEqual, sha256 } from '../../lib/crypto.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import type { PlanService } from '../plan/plan.service.js';
import type { TransactionService } from '../transactions/transactions.service.js';
import { lockRow } from '../../lib/row-lock.js';
import { parseTelegramExpense } from './expense.js';
import { dateKey, TIME_ZONE } from '../../lib/period.js';
import { suggestedTransferFee } from '../transactions/fees.js';
import type { AccountService } from '../accounts/accounts.service.js';
import type { DebtService } from '../debts/debts.service.js';
import type { RecurringService } from '../recurring/recurring.service.js';
import type { OrganizerService } from '../organizer/organizer.service.js';
import { createTelegramActions } from './actions.js';

const updateSchema = z.object({
  message: z.object({
    chat: z.object({ id: z.number().int(), type: z.string() }),
    from: z.object({ id: z.number().int(), is_bot: z.boolean().optional() }),
    text: z.string().max(4096),
  }),
});

export type TelegramSender = (chatId: string, text: string) => Promise<void>;

export function createTelegramService(
  db: Database,
  plan: PlanService,
  transactions: TransactionService,
  reads: {
    accounts: AccountService;
    debts: DebtService;
    recurring: RecurringService;
    organizer: OrganizerService;
  },
  env: Pick<Env, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_WEBHOOK_SECRET' | 'TELEGRAM_BOT_USERNAME'>,
  send: TelegramSender = async (chatId, text) => {
    const response = await fetch(
      `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      },
    ).catch(() => null);
    if (!response?.ok) throw new AppError('PROVIDER_DISABLED', 'Telegram delivery failed');
  },
) {
  const configured = Boolean(
    env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_WEBHOOK_SECRET && env.TELEGRAM_BOT_USERNAME,
  );
  const actions = createTelegramActions(db, reads.debts, reads.organizer, send);
  const money = (amount: number, currency: string) =>
    `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount / 100)} ${currency}`;

  async function status(userId: string) {
    const connection = await db.telegramConnection.findUnique({ where: { userId } });
    return {
      configured,
      linked: Boolean(connection?.chatId),
      username: configured ? env.TELEGRAM_BOT_USERNAME : null,
    };
  }

  async function linkCode(userId: string) {
    if (!configured) throw new AppError('PROVIDER_DISABLED', 'Telegram is unavailable');
    const code = `NSH-${randomToken(12)}`;
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    await db.telegramConnection.upsert({
      where: { userId },
      create: { userId, codeHash: sha256(code), expiresAt },
      update: { codeHash: sha256(code), expiresAt },
    });
    return {
      code,
      url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${code}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async function unlink(userId: string) {
    await db.telegramConnection.deleteMany({ where: { userId } });
    return undefined;
  }

  function authorized(secret: string | undefined) {
    return configured && !!secret && safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET);
  }

  async function sendDaily(now = new Date()) {
    if (!configured) return { sent: 0, failed: 0 };
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: TIME_ZONE,
        hour: '2-digit',
        hourCycle: 'h23',
      }).format(now),
    );
    if (hour < 8 || hour >= 10) return { sent: 0, failed: 0 };
    const day = dateKey(now);
    const connections = await db.telegramConnection.findMany({
      where: {
        dailyEnabled: true,
        chatId: { not: null },
        OR: [{ lastDailyDate: null }, { lastDailyDate: { not: day } }],
        user: { status: 'ACTIVE' },
      },
      take: 100,
    });
    let sent = 0;
    let failed = 0;
    for (const connection of connections) {
      if (!connection.chatId) continue;
      const claimed = await db.telegramConnection.updateMany({
        where: {
          userId: connection.userId,
          chatId: connection.chatId,
          dailyEnabled: true,
          OR: [{ lastDailyDate: null }, { lastDailyDate: { not: day } }],
        },
        data: { lastDailyDate: day },
      });
      if (!claimed.count) continue;
      try {
        const safe = await plan.todaySafeToSpend(connection.userId);
        const amount = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
          safe.availableToday / 100,
        );
        await send(
          connection.chatId,
          `ملخص ناصح الصباحي: الصرف المتاح النهارده ${amount} ${safe.currency}.`,
        );
        sent++;
      } catch {
        failed++;
      }
    }
    return { sent, failed };
  }

  async function proposeExpense(userId: string, input: string, chatId: string) {
    const parsed = parseTelegramExpense(input);
    if (!parsed) return false;
    const type = ['دخل', 'مرتب'].includes(parsed.title) ? 'INCOME' : 'EXPENSE';
    const accounts = await db.account.findMany({
      where: {
        userId,
        archivedAt: null,
        name: { equals: parsed.accountName, mode: 'insensitive' },
      },
      select: { id: true, name: true, currency: true },
      take: 2,
    });
    const category = await db.category.findFirst({
      where: {
        userId,
        key: type === 'INCOME' ? 'other_income' : 'other_expense',
        archivedAt: null,
      },
      select: { id: true },
    });
    const account = accounts[0];
    if (!account || accounts.length !== 1 || !category) {
      await send(chatId, 'اكتب اسم حساب نشط واحد بالظبط، زي: قهوة 65 كاش.');
      return true;
    }
    const draft = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await tx.telegramDraft.deleteMany({
        where: { userId, OR: [{ transactionId: null }, { expiresAt: { lte: new Date() } }] },
      });
      return tx.telegramDraft.create({
        data: {
          userId,
          accountId: account.id,
          categoryId: category.id,
          amount: parsed.amount,
          currency: account.currency,
          title: parsed.title,
          type,
          expiresAt: new Date(Date.now() + 10 * 60_000),
        },
      });
    });
    await send(
      chatId,
      `راجع ${type === 'INCOME' ? 'الدخل' : 'المصروف'}: ${parsed.title}، ${(Number(parsed.amount) / 100).toFixed(2)} ${account.currency}، حساب ${account.name}، فئة أخرى. للتأكيد خلال 10 دقايق اكتب /confirm ${draft.id}`,
    );
    return true;
  }

  async function proposeTransfer(userId: string, input: string, chatId: string) {
    const parts = /^\/transfer\s+([^|]+)\|([^|]+)\|([^|]+)$/.exec(input);
    if (!parts) return false;
    const [, amountText, fromName, toName] = parts;
    const parsed = parseTelegramExpense(`تحويل ${amountText?.trim() ?? ''} حساب`);
    if (!parsed || !fromName?.trim() || !toName?.trim()) return false;
    const accounts = await db.account.findMany({
      where: {
        userId,
        archivedAt: null,
        OR: [
          { name: { equals: fromName.trim(), mode: 'insensitive' } },
          { name: { equals: toName.trim(), mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, currency: true, institution: true },
    });
    const from = accounts.filter((a) => a.name.toLowerCase() === fromName.trim().toLowerCase());
    const to = accounts.filter((a) => a.name.toLowerCase() === toName.trim().toLowerCase());
    const source = from[0];
    const destination = to[0];
    if (
      from.length !== 1 ||
      to.length !== 1 ||
      !source ||
      !destination ||
      source.id === destination.id ||
      source.currency !== destination.currency
    ) {
      await send(chatId, 'اختار حسابين نشطين مختلفين بنفس العملة وبأسماء واضحة.');
      return true;
    }
    const fee = suggestedTransferFee(source.institution, Number(parsed.amount)).fee;
    const draft = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await tx.telegramDraft.deleteMany({
        where: { userId, OR: [{ transactionId: null }, { expiresAt: { lte: new Date() } }] },
      });
      return tx.telegramDraft.create({
        data: {
          userId,
          accountId: source.id,
          toAccountId: destination.id,
          categoryId: null,
          amount: parsed.amount,
          fee: BigInt(fee),
          currency: source.currency,
          title: 'تحويل',
          type: 'TRANSFER',
          expiresAt: new Date(Date.now() + 10 * 60_000),
        },
      });
    });
    await send(
      chatId,
      `راجع التحويل: ${money(Number(parsed.amount), source.currency)} من ${source.name} إلى ${destination.name}، الرسوم ${money(fee, source.currency)}. للتأكيد اكتب /confirm ${draft.id}`,
    );
    return true;
  }

  async function confirmExpense(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const draft = await tx.telegramDraft.findFirst({
        where: { id, userId, transactionId: null, expiresAt: { gt: new Date() } },
      });
      if (!draft) return false;
      for (const accountId of [draft.accountId, draft.toAccountId]
        .filter((value): value is string => !!value)
        .sort()) {
        await lockRow(tx, 'Account', accountId);
      }
      const account = await tx.account.findFirst({
        where: { id: draft.accountId, userId, currency: draft.currency, archivedAt: null },
        select: { id: true },
      });
      if (!account) return false;
      if (draft.type !== 'EXPENSE' && draft.type !== 'INCOME' && draft.type !== 'TRANSFER')
        return false;
      if (draft.type === 'TRANSFER') {
        if (!draft.toAccountId) return false;
        const destination = await tx.account.findFirst({
          where: { id: draft.toAccountId, userId, currency: draft.currency, archivedAt: null },
        });
        const source = await tx.account.findUniqueOrThrow({ where: { id: draft.accountId } });
        if (
          !destination ||
          BigInt(suggestedTransferFee(source.institution, Number(draft.amount)).fee) !== draft.fee
        )
          return false;
      }
      const created = await transactions.create(
        userId,
        {
          type: draft.type,
          accountId: draft.accountId,
          categoryId: draft.categoryId,
          toAccountId: draft.toAccountId,
          fee: Number(draft.fee),
          amount: Number(draft.amount),
          title: draft.title,
        },
        tx,
      );
      const row = await tx.transaction.findUniqueOrThrow({ where: { id: created.id } });
      await tx.telegramDraft.update({
        where: { id },
        data: {
          transactionId: row.id,
          transactionUpdatedAt: row.updatedAt,
          transactionOccurredAt: row.occurredAt,
          expiresAt: new Date(Date.now() + 10 * 60_000),
        },
      });
      return true;
    });
  }

  async function undoExpense(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const draft = await tx.telegramDraft.findFirst({
        where: { id, userId, expiresAt: { gt: new Date() } },
      });
      if (!draft?.transactionId || !draft.transactionUpdatedAt) return false;
      await lockRow(tx, 'Transaction', draft.transactionId);
      const row = await tx.transaction.findFirst({ where: { id: draft.transactionId, userId } });
      if (
        !row ||
        row.updatedAt.getTime() !== draft.transactionUpdatedAt.getTime() ||
        row.occurredAt.getTime() !== draft.transactionOccurredAt?.getTime() ||
        row.type !== draft.type ||
        row.amount !== draft.amount ||
        row.accountId !== draft.accountId ||
        row.categoryId !== draft.categoryId ||
        row.title !== draft.title ||
        row.note !== null ||
        row.fee !== draft.fee ||
        row.toAccountId !== draft.toAccountId ||
        row.excludeFromStats
      )
        return false;
      const split = await tx.splitBill.findFirst({ where: { userId, transactionId: row.id } });
      if (split) return false;
      const deleted = await tx.transaction.deleteMany({
        where: {
          id: row.id,
          userId,
          refunds: { none: {} },
          debt: { is: null },
          debtPayment: { is: null },
          occurrences: { none: {} },
        },
      });
      if (deleted.count !== 1) return false;
      await tx.telegramDraft.delete({ where: { id } });
      return true;
    });
  }

  async function handle(update: unknown) {
    const parsed = updateSchema.safeParse(update);
    if (!configured || !parsed.success) return;
    const { chat, from, text } = parsed.data.message;
    if (chat.type !== 'private' || from.is_bot || chat.id !== from.id) return;
    const chatId = String(chat.id);
    const input = text.trim();
    const code = /^(?:\/start\s+)?(NSH-[A-Za-z0-9_-]{16})$/.exec(input)?.[1];
    if (code) {
      const codeHash = sha256(code);
      const linked = await db
        .$transaction(async (tx) => {
          const existing = await tx.telegramConnection.findUnique({ where: { chatId } });
          const pending = await tx.telegramConnection.findUnique({ where: { codeHash } });
          if (
            !pending ||
            !pending.expiresAt ||
            pending.expiresAt <= new Date() ||
            (existing && existing.userId !== pending.userId)
          )
            return false;
          const claimed = await tx.telegramConnection.updateMany({
            where: { userId: pending.userId, codeHash, expiresAt: { gt: new Date() } },
            data: { chatId, codeHash: null, expiresAt: null, linkedAt: new Date() },
          });
          return claimed.count === 1;
        })
        .catch((error: unknown) => {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            return false;
          throw error;
        });
      await send(
        chatId,
        linked
          ? 'تم ربط ناصح. اكتب /today لملخص اليوم أو /help للمساعدة.'
          : 'الرابط منتهي أو الحساب مرتبط بمستخدم تاني. اعمل رابط جديد من ناصح.',
      );
      return;
    }
    const connection = await db.telegramConnection.findUnique({ where: { chatId } });
    if (
      connection &&
      !(await db.user.findFirst({
        where: { id: connection.userId, status: 'ACTIVE' },
        select: { id: true },
      }))
    )
      return;
    if (connection && (input === '/daily on' || input === '/daily off')) {
      await db.telegramConnection.updateMany({
        where: { userId: connection.userId, chatId },
        data: { dailyEnabled: input === '/daily on' },
      });
      await send(
        chatId,
        input === '/daily on'
          ? 'اتفعّل الملخص اليومي الساعة 8 صباحًا بتوقيت القاهرة.'
          : 'اتوقف الملخص اليومي.',
      );
      return;
    }
    if (text.trim() === '/unlink' && connection) {
      await db.telegramConnection.deleteMany({ where: { userId: connection.userId, chatId } });
      await send(chatId, 'اتلغى ربط ناصح.');
      return;
    }
    if (connection) {
      const confirm = /^\/confirm ([0-9a-f-]{36})$/i.exec(input)?.[1];
      if (confirm && z.uuid().safeParse(confirm).success) {
        const action = await actions.confirm(connection.userId, confirm, chatId);
        if (action !== 'missing') {
          await send(
            chatId,
            action === 'saved'
              ? `اتسجل الطلب.${(await db.telegramAction.findUnique({ where: { id: confirm }, select: { kind: true } }))?.kind === 'TASK' ? ` للتراجع خلال 10 دقايق اكتب /undo ${confirm}` : ' التراجع من ناصح بعد مراجعة السجل.'}`
              : action === 'confirmed'
                ? 'الطلب اتأكد قبل كده.'
                : 'الطلب اتغير أو لم يعد متاحًا. اعمل معاينة جديدة.',
          );
          return;
        }
        const saved = await confirmExpense(connection.userId, confirm);
        await send(
          chatId,
          saved
            ? `اتسجلت العملية. للتراجع خلال 10 دقايق اكتب /undo ${confirm}`
            : 'الطلب انتهى أو اتأكد قبل كده.',
        );
        return;
      }
      const undo = /^\/undo ([0-9a-f-]{36})$/i.exec(input)?.[1];
      if (undo && z.uuid().safeParse(undo).success) {
        const removed =
          (await actions.undo(connection.userId, undo, chatId)) ||
          (await undoExpense(connection.userId, undo));
        await send(
          chatId,
          removed ? 'اتلغت العملية.' : 'التراجع غير متاح. ممكن تكون العملية اتعدّلت أو انتهت المدة.',
        );
        return;
      }
      if (await actions.propose(connection.userId, input, chatId)) return;
      if (await proposeTransfer(connection.userId, input, chatId)) return;
      if (!input.startsWith('/') && (await proposeExpense(connection.userId, input, chatId)))
        return;
    }
    if (text.trim() === '/today' && connection) {
      const user = await db.user.findFirst({ where: { id: connection.userId, status: 'ACTIVE' } });
      if (!user) return;
      const safe = await plan.todaySafeToSpend(user.id);
      const pounds = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
      await send(
        chatId,
        `الصرف المتاح النهارده ${pounds.format(safe.availableToday / 100)} ${safe.currency}.`,
      );
      return;
    }
    if (connection && input === '/accounts') {
      const { accounts } = await reads.accounts.list(connection.userId);
      await send(
        chatId,
        accounts.length
          ? accounts
              .slice(0, 20)
              .map((a) => `${a.name}: ${money(a.balance, a.currency)}`)
              .join('\n')
          : 'مفيش حسابات نشطة.',
      );
      return;
    }
    if (connection && input === '/debts') {
      const summary = await reads.debts.summary(connection.userId);
      const { items } = await reads.debts.list(connection.userId, {});
      const open = items.filter((item) => item.remaining > 0).slice(0, 10);
      await send(
        chatId,
        `ليك ${money(summary.lent, summary.currency)}، وعليك ${money(summary.borrowed, summary.currency)}.` +
          open
            .map(
              (item) =>
                `\n${item.title} · ${item.person.name} · ${money(item.remaining, item.currency)} · ${item.id}`,
            )
            .join(''),
      );
      return;
    }
    if (connection && input === '/bills') {
      const items = await reads.recurring.upcoming(connection.userId, 10);
      await send(
        chatId,
        items.length
          ? items
              .map(
                (item) =>
                  `${item.name}: ${money(item.amount, item.currency)} · ${item.nextDueDate}`,
              )
              .join('\n')
          : 'مفيش التزامات جاية.',
      );
      return;
    }
    await send(
      chatId,
      connection
        ? 'اكتب /today أو /accounts أو /debts أو /bills. للتسجيل استخدم /debt أو /repay أو /task أو /appointment لعرض الصيغ، أو قهوة 65 كاش لمصروف. /daily on و/daily off للملخص، و/unlink للفصل.'
        : 'افتح ناصح واعمل رابط تيليجرام من حسابك الأول.',
    );
  }

  return { status, linkCode, unlink, authorized, handle, sendDaily };
}

export type TelegramService = ReturnType<typeof createTelegramService>;
