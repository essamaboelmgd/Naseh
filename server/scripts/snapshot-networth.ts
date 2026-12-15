import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';

const env = loadEnv();
const db = createDatabase(env.DATABASE_URL);
const { netWorth } = createContainer(env, db, createLogger(env));

const written = await netWorth.snapshotAll();
await db.$disconnect();
console.log(`wrote ${written} net worth snapshots`);
