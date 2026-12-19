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
import type { AccountService } from '../accounts/accounts.service.js';
import type { DebtService } from '../debts/debts.service.js';
import type { RecurringService } from '../recurring/recurring.service.js';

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
  reads: { accounts: AccountService; debts: DebtService; recurring: RecurringService },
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
      where: { userId, key: 'other_expense', archivedAt: null },
      select: { id: true },
    });
    const account = accounts[0];
    if (!account || accounts.length !== 1 || !category) {
      await send(chatId, 'اكتب اسم حساب نشط واحد بالظبط، زي: قهوة 65 كاش.');
      return true;
    }
    const draft = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await tx.telegramDraft.deleteMany({ where: { userId } });
      return tx.telegramDraft.create({
        data: {
          userId,
          accountId: account.id,
          categoryId: category.id,
          amount: parsed.amount,
          currency: account.currency,
          title: parsed.title,
          expiresAt: new Date(Date.now() + 10 * 60_000),
        },
      });
    });
    await send(
      chatId,
      `راجع المصروف: ${parsed.title}، ${(Number(parsed.amount) / 100).toFixed(2)} ${account.currency} من ${account.name}، فئة أخرى. للتأكيد خلال 10 دقايق اكتب /confirm ${draft.id}`,
    );
    return true;
  }

  async function confirmExpense(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const draft = await tx.telegramDraft.findFirst({
        where: { id, userId, expiresAt: { gt: new Date() } },
      });
      if (!draft) return false;
      const account = await tx.account.findFirst({
        where: { id: draft.accountId, userId, currency: draft.currency, archivedAt: null },
        select: { id: true },
      });
      if (!account) return false;
      await transactions.create(
        userId,
        {
          type: 'EXPENSE',
          accountId: draft.accountId,
          categoryId: draft.categoryId,
          amount: Number(draft.amount),
          title: draft.title,
        },
        tx,
      );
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
        const saved = await confirmExpense(connection.userId, confirm);
        await send(chatId, saved ? 'اتسجل المصروف.' : 'الطلب انتهى أو اتأكد قبل كده.');
        return;
      }
      if (await proposeExpense(connection.userId, input, chatId)) return;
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
      await send(
        chatId,
        `ليك ${money(summary.lent, summary.currency)}، وعليك ${money(summary.borrowed, summary.currency)}.`,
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
        ? 'اكتب /today لملخص اليوم، /accounts للأرصدة، /debts للديون، /bills للالتزامات، أو قهوة 65 كاش لمصروف. /daily on للملخص الصباحي و/daily off لإيقافه، و/unlink لإلغاء الربط.'
        : 'افتح ناصح واعمل رابط تيليجرام من حسابك الأول.',
    );
  }

  return { status, linkCode, unlink, authorized, handle, sendDaily };
}

export type TelegramService = ReturnType<typeof createTelegramService>;
