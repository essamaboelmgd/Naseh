import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';
import { createEgxDollarFeed, createEgxFeed } from '../src/modules/prices/egx-feed.js';
import { createStockFeed, liveFeeds } from '../src/modules/prices/feeds.js';

/**
 * Without an argument: gold and crypto, every half hour.
 * With "stocks": closing prices of the Egyptian Exchange, once a day after it closes.
 */
const env = loadEnv();
const stocksOnly = process.argv.includes('stocks');

function feeds() {
  if (!stocksOnly) return liveFeeds();
  if (!env.STOCKS_ENABLED) return [];
  if (env.EODHD_API_KEY) return [createStockFeed(env.EODHD_API_KEY)];
  return [createEgxFeed(), createEgxDollarFeed()];
}

const priceFetchers = feeds();
if (priceFetchers.length === 0) {
  console.log('STOCKS_ENABLED is off, so stock prices are not updated');
} else {
  const db = createDatabase(env.DATABASE_URL);
  const { priceUpdates } = createContainer(env, db, createLogger(env), { priceFetchers });
  const result = await priceUpdates.refresh();
  await db.$disconnect();
  console.log(`received ${result.received} prices, ${result.alertsTriggered} alerts triggered`);
  if (result.failed.length > 0) {
    console.error(`failed: ${result.failed.join(', ')}`);
    process.exitCode = 1;
  }
}
