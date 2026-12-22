import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';

const env = loadEnv();
const db = createDatabase(env.DATABASE_URL);
const { holdings } = createContainer(env, db, createLogger(env));

await holdings.settleDuePayouts();
await db.$disconnect();
console.log('recorded certificate and yield product interest that fell due');
