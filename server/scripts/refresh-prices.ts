import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';
import { liveFeeds } from '../src/modules/prices/feeds.js';

const env = loadEnv();
const db = createDatabase(env.DATABASE_URL);
const { priceUpdates } = createContainer(env, db, createLogger(env), {
  priceFetchers: liveFeeds(),
});

const result = await priceUpdates.refresh();
await db.$disconnect();
console.log(`recorded ${result.recorded} prices, ${result.alertsTriggered} alerts triggered`);
