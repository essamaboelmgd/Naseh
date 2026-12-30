import type { Database } from '../../lib/prisma.js';
import { createAnalyticsService } from './analytics.service.js';
import { createFinanceService } from './finance.service.js';
import { createMarketingService } from './marketing.service.js';

interface Deps {
  db: Database;
}

export function createReportsService({ db }: Deps) {
  const finance = createFinanceService({ db });
  const marketing = createMarketingService({ db });
  const analytics = createAnalyticsService({ db });
  return {
    finance: finance.report,
    marketing: marketing.report,
    analytics: analytics.report,
  };
}

export type ReportsService = ReturnType<typeof createReportsService>;
