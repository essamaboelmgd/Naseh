import { captureEndpoints } from './modules/capture/capture.routes.js';
import { statementFileBody } from './modules/capture/statement-file-body.js';
import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { requestProtection } from './middleware/request-protection.js';
import type { Container } from './container.js';
import { AppError } from './lib/errors.js';
import { DAY } from './lib/time.js';
import { errorHandler } from './lib/http/error-handler.js';
import { mountEndpoints } from './lib/http/mount.js';
import { createBlockGuard } from './middleware/block-guard.js';
import { createAuthGuards } from './middleware/authenticate.js';
import { accountEndpoints } from './modules/accounts/accounts.routes.js';
import { assistantEndpoints } from './modules/assistant/assistant.routes.js';
import { telegramEndpoints } from './modules/telegram/telegram.routes.js';
import { organizerEndpoints } from './modules/organizer/organizer.routes.js';
import { habitEndpoints } from './modules/habits/habits.routes.js';
import { dailyReviewEndpoints } from './modules/daily-review/daily-review.routes.js';
import { notificationEndpoints } from './modules/notifications/notifications.routes.js';
import { familyEndpoints } from './modules/family/family.routes.js';
import { pushEndpoints } from './modules/push/push.routes.js';
import { adminEndpoints } from './modules/admin/admin.routes.js';
import { authEndpoints } from './modules/auth/auth.routes.js';
import { adminBillingEndpoints } from './modules/billing/billing.admin-routes.js';
import { billingEndpoints } from './modules/billing/billing.routes.js';
import { blocksEndpoints } from './modules/blocks/blocks.routes.js';
import { broadcastEndpoints } from './modules/broadcasts/broadcasts.routes.js';
import { ledgerEndpoints } from './modules/ledger/ledger.routes.js';
import { reportsEndpoints } from './modules/reports/reports.routes.js';
import { budgetEndpoints } from './modules/budgets/budgets.routes.js';
import { categoryEndpoints } from './modules/categories/categories.routes.js';
import { goalEndpoints } from './modules/goals/goals.routes.js';
import { goldEndpoints } from './modules/gold/gold.routes.js';
import { holdingEndpoints } from './modules/holdings/holdings.routes.js';
import { netWorthEndpoints } from './modules/networth/networth.routes.js';
import { priceEndpoints } from './modules/prices/prices.routes.js';
import { healthEndpoints } from './modules/health/health.routes.js';
import { planEndpoints } from './modules/plan/plan.routes.js';
import { debtEndpoints } from './modules/debts/debts.routes.js';
import { peopleEndpoints } from './modules/people/people.routes.js';
import { publicSplitEndpoints, splitEndpoints } from './modules/splits/splits.routes.js';
import { dashboardEndpoints } from './modules/dashboard/dashboard.routes.js';
import { recurringEndpoints } from './modules/recurring/recurring.routes.js';
import { transactionEndpoints } from './modules/transactions/transactions.routes.js';
import { subscriptionEndpoints } from './modules/subscriptions/subscriptions.routes.js';
import { userEndpoints } from './modules/users/users.routes.js';
import { exportEndpoints } from './modules/exports/exports.routes.js';
import { syncEndpoints } from './modules/sync/sync.routes.js';
import {
  adminWaitlistEndpoints,
  launchEndpoints,
  waitlistJoinEndpoints,
} from './modules/waitlist/waitlist.routes.js';
import { mediaEndpoints } from './modules/media/media.routes.js';
import { receiptMediaParser, voiceMediaParser } from './modules/media/media-body.js';

export function createApp(container: Container) {
  const { env, logger } = container;
  const registry = new OpenAPIRegistry();
  registry.registerComponent('securitySchemes', 'bearer', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
  });

  const guards = {
    ...createAuthGuards(container.db, container.tokens, Boolean(env.DEMO_OTP_CODE)),
    financialRequests: container.financialRequests,
    currencyWrite: container.currencyWrite,
  };
  const app = express();

  app.disable('x-powered-by');
  app.use('/v1/auth', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(createBlockGuard({ db: container.db, logger }));
  const extractionLimiter = rateLimit({
    windowMs: 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 10,
    keyGenerator: (_req, res) => (res.locals.auth as { userId: string }).userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many statement extractions. Try again later');
    },
  });
  app.post(
    '/v1/capture/statement/extract',
    guards.authenticate,
    extractionLimiter,
    statementFileBody,
  );
  const mediaLimiter = rateLimit({
    windowMs: 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 10,
    keyGenerator: (_req, res) => (res.locals.auth as { userId: string }).userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many reading requests. Try again later');
    },
  });
  app.post('/v1/media/receipt', guards.authenticate, mediaLimiter, receiptMediaParser);
  app.post('/v1/media/voice', guards.authenticate, mediaLimiter, voiceMediaParser);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (env.NODE_ENV !== 'test') app.use(pinoHttp({ logger }));
  if (env.WIQA_MODE !== 'off') {
    app.use(requestProtection(env.WIQA_MODE, env.CORS_ORIGINS, logger));
  }

  const assistantLimiter = rateLimit({
    windowMs: 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 20,
    keyGenerator: (_req, res) => (res.locals.auth as { userId: string }).userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many assistant requests. Try again later');
    },
  });
  app.post('/v1/assistant/ask', guards.authenticate, assistantLimiter);
  const telegramLinkLimiter = rateLimit({
    windowMs: 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 5,
    keyGenerator: (_req, res) => (res.locals.auth as { userId: string }).userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many Telegram link requests');
    },
  });
  app.post('/v1/telegram/link-code', guards.authenticate, telegramLinkLimiter);
  app.post('/v1/telegram/webhook', async (req, res) => {
    if (!container.telegram.authorized(req.get('X-Telegram-Bot-Api-Secret-Token'))) {
      res.sendStatus(403);
      return;
    }
    await container.telegram.handle(req.body as unknown);
    res.sendStatus(200);
  });

  const authLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again later');
    },
  });

  const publicLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again later');
    },
  });

  // Mobile networks put many people behind one address, so these limits only stop scripts.
  const launchLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: env.NODE_ENV === 'test' ? 10_000 : 1500,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again later');
    },
  });

  const waitlistLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again later');
    },
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    '/v1/auth',
    authLimiter,
    mountEndpoints(
      registry,
      '/v1/auth',
      authEndpoints(container.auth, {
        secure: env.NODE_ENV === 'production',
        sameSite: env.COOKIE_SAME_SITE,
        refreshTokenMaxAgeMs: env.REFRESH_TOKEN_TTL_DAYS * DAY,
      }),
      guards,
    ),
  );
  app.use('/v1', mountEndpoints(registry, '/v1', userEndpoints(container.users), guards));
  app.use(
    '/v1/exports',
    mountEndpoints(
      registry,
      '/v1/exports',
      exportEndpoints(container.db, container.subscriptions),
      guards,
    ),
  );
  app.use(
    '/v1/sync',
    mountEndpoints(
      registry,
      '/v1/sync',
      syncEndpoints(container.db, container.transactions),
      guards,
    ),
  );
  app.use(
    '/v1',
    mountEndpoints(registry, '/v1', subscriptionEndpoints(container.subscriptions), guards),
  );
  app.use(
    '/v1',
    mountEndpoints(
      registry,
      '/v1',
      [
        ...accountEndpoints(container.accounts),
        ...assistantEndpoints(container.assistant),
        ...telegramEndpoints(container.telegram),
        ...organizerEndpoints(container.organizer),
        ...habitEndpoints(container.habits),
        ...dailyReviewEndpoints(container.dailyReview),
        ...notificationEndpoints(container.notifications),
        ...familyEndpoints(container.family),
        ...pushEndpoints(container.push),
        ...categoryEndpoints(container.categories),
        ...transactionEndpoints(container.transactions),
        ...captureEndpoints(container.capture),
        ...mediaEndpoints(container.media),
        ...budgetEndpoints(container.budgets),
        ...recurringEndpoints(container.recurring),
        ...peopleEndpoints(container.people, container.debts),
        ...debtEndpoints(container.debts),
        ...splitEndpoints(container.splits),
        ...goalEndpoints(container.goals),
        ...planEndpoints(container.plan),
        ...healthEndpoints(container.health),
        ...holdingEndpoints(container.holdings),
        ...netWorthEndpoints(container.netWorth),
        ...goldEndpoints(container.gold),
        ...priceEndpoints(container.prices, container.priceAlerts),
        ...dashboardEndpoints(container.dashboard),
      ],
      guards,
    ),
  );
  const codeLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: env.NODE_ENV === 'test' ? 1000 : 40,
    keyGenerator: (_req, res) => (res.locals.auth as { userId: string }).userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new AppError('RATE_LIMITED', 'Too many tries. Try again later');
    },
  });
  app.post(
    ['/v1/billing/quote', '/v1/billing/redeem', '/v1/billing/orders'],
    guards.authenticate,
    codeLimiter,
  );
  app.use(
    '/v1/billing',
    mountEndpoints(registry, '/v1/billing', billingEndpoints(container.billing), guards),
  );
  app.use(['/v1/public/launch', '/v1/public/visit'], launchLimiter);
  app.use(
    '/v1/public',
    mountEndpoints(
      registry,
      '/v1/public',
      launchEndpoints(container.waitlist, container.visits),
      guards,
    ),
  );
  app.use(
    '/v1/public',
    publicLimiter,
    mountEndpoints(registry, '/v1/public', publicSplitEndpoints(container.splits), guards),
  );
  app.use(
    '/v1/waitlist',
    waitlistLimiter,
    mountEndpoints(registry, '/v1/waitlist', waitlistJoinEndpoints(container.waitlist), guards),
  );
  app.use(
    '/v1/admin',
    mountEndpoints(
      registry,
      '/v1/admin',
      [
        ...adminBillingEndpoints(container.billing),
        ...ledgerEndpoints(container.ledger),
        ...reportsEndpoints(container.reports),
        ...blocksEndpoints(container.blocks),
        ...broadcastEndpoints(container.broadcasts),
        ...adminEndpoints(container.admin),
        ...adminWaitlistEndpoints(container.waitlist, container.visits),
      ],
      guards,
    ),
  );

  const document = new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'Naseh API', version: '1.0.0' },
    servers: [{ url: '/' }],
  });
  app.get('/v1/openapi.json', (_req, res) => {
    res.json(document);
  });

  app.use((_req, _res) => {
    throw new AppError('NOT_FOUND', 'Route not found');
  });
  app.use(errorHandler(logger));

  return { app, document };
}
