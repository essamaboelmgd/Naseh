import { transactionScope } from './lib/transaction-scope.js';
import { financialRequests } from './lib/financial-requests.js';
import { currencyWriteGuard } from './lib/currency-write-guard.js';
import { createVisitsService } from './modules/waitlist/visits.service.js';
import { createWaitlistService } from './modules/waitlist/waitlist.service.js';
import { createCaptureService } from './modules/capture/capture.service.js';
import { createAssistantService } from './modules/assistant/assistant.service.js';
import { createTelegramService } from './modules/telegram/telegram.service.js';
import { createOrganizerService } from './modules/organizer/organizer.service.js';
import { createHabitsService } from './modules/habits/habits.service.js';
import { createDailyReviewService } from './modules/daily-review/daily-review.service.js';
import { createNotificationService } from './modules/notifications/notifications.service.js';
import { createFamilyService } from './modules/family/family.service.js';
import { createPushService } from './modules/push/push.service.js';
import type { AssistantProvider } from './modules/assistant/gemini.js';
import { createAssistantProviderChain } from './modules/assistant/provider-chain.js';
import { createMediaReader } from './modules/media/media-provider.js';
import { createMediaService } from './modules/media/media.service.js';
import type { MediaReader } from './modules/media/media-reader.js';
import type { Env } from './config/env.js';
import type { Logger } from './lib/logger.js';
import type { Database } from './lib/prisma.js';
import { DAY } from './lib/time.js';
import { createAccountService } from './modules/accounts/accounts.service.js';
import { createAdminService } from './modules/admin/admin.service.js';
import { createBudgetService } from './modules/budgets/budgets.service.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createCredentialsService } from './modules/auth/credentials.js';
import { createAuthMail, type AuthMail } from './modules/auth/mail.js';
import { createGoogleVerifier, type IdTokenVerifier } from './modules/auth/google.js';
import { createOtpService } from './modules/auth/otp.js';
import { createSessionStore } from './modules/auth/sessions.js';
import { createSmsSender, type SmsSender } from './modules/auth/sms.js';
import { createTokenService } from './modules/auth/tokens.js';
import { createCategoryService } from './modules/categories/categories.service.js';
import { createGoalService } from './modules/goals/goals.service.js';
import { createGoldService } from './modules/gold/gold.service.js';
import { createHoldingService } from './modules/holdings/holdings.service.js';
import { createNetWorthService } from './modules/networth/networth.service.js';
import { createAlertService } from './modules/prices/alerts.service.js';
import { createPriceUpdates } from './modules/prices/price-updates.js';
import { createManualPriceSource, type PriceFetcher } from './modules/prices/price-source.js';
import { createPriceBook } from './modules/prices/prices.service.js';
import { createHealthService } from './modules/health/health.service.js';
import { createPlanService } from './modules/plan/plan.service.js';
import { createPositionService } from './modules/plan/position.js';
import { createDebtService } from './modules/debts/debts.service.js';
import { createPeopleService } from './modules/people/people.service.js';
import { createSplitService } from './modules/splits/splits.service.js';
import { createBillingMethodService } from './modules/billing/methods.service.js';
import { createOfferService } from './modules/billing/offers.service.js';
import { createOrderService } from './modules/billing/orders.service.js';
import { createPlanAdminService } from './modules/billing/plans.service.js';
import { createPromoService } from './modules/billing/promo.service.js';
import { createBlocksService } from './modules/blocks/blocks.service.js';
import { createBroadcastsService } from './modules/broadcasts/broadcasts.service.js';
import { createLedgerService } from './modules/ledger/ledger.service.js';
import { createReportsService } from './modules/reports/reports.service.js';
import { createDashboardService } from './modules/dashboard/dashboard.service.js';
import { createRecurringService } from './modules/recurring/recurring.service.js';
import { createSubscriptionService } from './modules/subscriptions/subscriptions.service.js';
import { createTransactionService } from './modules/transactions/transactions.service.js';
import { createUserService } from './modules/users/users.service.js';

export interface Overrides {
  sms?: SmsSender;
  mail?: AuthMail;
  google?: IdTokenVerifier;
  assistant?: AssistantProvider;
  media?: MediaReader;
  /** Live price feeds; the API itself runs none, scripts/refresh-prices.ts passes them in. */
  priceFetchers?: readonly PriceFetcher[];
}

export function createContainer(
  env: Env,
  database: Database,
  logger: Logger,
  overrides: Overrides = {},
) {
  const scope = transactionScope(database);
  const { db } = scope;
  const tokens = createTokenService(env.JWT_SECRET, env.ACCESS_TOKEN_TTL_MINUTES * 60);
  const sessions = createSessionStore(db, env.REFRESH_TOKEN_TTL_DAYS * DAY);
  const otp = createOtpService({
    db,
    sms: overrides.sms ?? createSmsSender(env.NODE_ENV, logger, env.SMS_PROVIDER),
    pepper: env.OTP_PEPPER,
    fixedCode: env.OTP_FIXED_CODE,
    demoCode: env.DEMO_OTP_CODE,
  });
  const google = overrides.google ?? createGoogleVerifier(env.GOOGLE_CLIENT_IDS);
  const subscriptions = createSubscriptionService(db);
  const promos = createPromoService(db, subscriptions);
  const priceBook = createPriceBook({ db, source: createManualPriceSource(db) });
  const holdings = createHoldingService({
    db,
    subscriptions,
    prices: priceBook,
    stocksEnabled: env.STOCKS_ENABLED,
  });
  const accounts = createAccountService(db, subscriptions, holdings.settleDuePayouts);
  const categories = createCategoryService(db);
  const transactions = createTransactionService({ db, subscriptions, accounts, categories });
  const budgets = createBudgetService({ db, subscriptions, categories, transactions });
  const recurring = createRecurringService({ db, accounts, categories, transactions });
  const people = createPeopleService(db);
  const debts = createDebtService({ db, people, accounts });
  const splits = createSplitService({ db, debts, people, categories });
  const goals = createGoalService({ db, subscriptions, accounts });
  const position = createPositionService({ db, recurring, goals });
  const health = createHealthService({ db, position, budgets, debts });
  const plan = createPlanService({ db, position, health, budgets });
  const alerts = createAlertService(db, priceBook, env.STOCKS_ENABLED);
  const priceUpdates = createPriceUpdates({
    book: priceBook,
    alerts,
    fetchers: overrides.priceFetchers ?? [],
    logger,
  });
  const netWorth = createNetWorthService({
    db,
    accounts,
    recurring,
    holdings,
    prices: priceBook,
  });
  const gold = createGoldService({ prices: priceBook, holdings, alerts });
  const dashboard = createDashboardService({
    db,
    accounts,
    transactions,
    budgets,
    recurring,
    debts,
    goals,
    plan,
  });

  const notifications = createNotificationService(db, budgets);
  const organizer = createOrganizerService(db, plan);
  const mail = overrides.mail ?? createAuthMail(env);

  return {
    organizer,
    habits: createHabitsService(db),
    dailyReview: createDailyReviewService(db),
    notifications,
    push: createPushService(db, notifications, env),
    family: createFamilyService(db, subscriptions),
    env,
    financialRequests: financialRequests(scope),
    currencyWrite: currencyWriteGuard(scope),
    db,
    logger,
    tokens,
    auth: createAuthService({
      db,
      runInTransaction: (work) => scope.run(() => work()),
      otp,
      sessions,
      tokens,
      google,
      credentials: createCredentialsService(db, env.TOTP_ENCRYPTION_KEY),
      mail,
      demoEnabled: Boolean(env.DEMO_OTP_CODE),
      waitlistMode: env.WAITLIST_MODE,
    }),
    waitlist: createWaitlistService({
      db,
      mail,
      logger,
      waitlistMode: env.WAITLIST_MODE,
      stocksEnabled: env.STOCKS_ENABLED,
    }),
    visits: createVisitsService(db),
    users: createUserService(db, subscriptions),
    subscriptions,
    billing: {
      plans: createPlanAdminService(db),
      methods: createBillingMethodService(db),
      orders: createOrderService({ db, subscriptions, promos }),
      promos,
      offers: createOfferService(db, subscriptions),
    },
    ledger: createLedgerService({ db }),
    reports: createReportsService({ db }),
    blocks: createBlocksService({ db }),
    broadcasts: createBroadcastsService({ db }),
    accounts,
    categories,
    transactions,
    capture: createCaptureService(db, subscriptions, transactions),
    media: createMediaService({
      reader:
        overrides.media ??
        createMediaReader({
          geminiKey: env.GEMINI_API_KEY,
          geminiModel: env.GEMINI_MODEL,
          groqKey: env.GROQ_API_KEY,
          groqModel: env.GROQ_TRANSCRIBE_MODEL,
          groqChatModel: env.GROQ_CHAT_MODEL,
          groqVisionModel: env.GROQ_VISION_MODEL,
          voiceOrder: env.AI_VOICE_PROVIDERS,
          receiptOrder: env.AI_RECEIPT_PROVIDERS,
          logger,
        }),
      subscriptions,
      logger,
    }),
    budgets,
    recurring,
    people,
    debts,
    splits,
    goals,
    health,
    plan,
    prices: priceBook,
    priceAlerts: alerts,
    priceUpdates,
    holdings,
    netWorth,
    gold,
    dashboard,
    telegram: createTelegramService(
      db,
      plan,
      transactions,
      { accounts, debts, recurring, organizer },
      env,
    ),
    assistant: createAssistantService(
      db,
      transactions,
      overrides.assistant ??
        createAssistantProviderChain({
          order: env.AI_CHAT_PROVIDERS,
          groqKey: env.GROQ_API_KEY,
          groqModel: env.GROQ_CHAT_MODEL,
          geminiKey: env.GEMINI_API_KEY,
          geminiModel: env.GEMINI_MODEL,
          logger,
        }),
      dashboard,
      logger,
    ),
    admin: createAdminService({
      db,
      subscriptions,
      sessions,
      prices: priceBook,
      priceUpdates,
      holdings,
    }),
  };
}

export type Container = ReturnType<typeof createContainer>;
