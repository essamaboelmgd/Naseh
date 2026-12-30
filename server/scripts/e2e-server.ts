import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';
import { startEmbeddedDatabase } from './embedded-db.js';

const ADMIN_PHONES = [
  '+201000000001',
  '+201000000002',
  '+201000000003',
  '+201000000004',
  '+201000000005',
  '+201000000006',
  '+201000000007',
  '+201000000008',
  '+201000000009',
  '+201000000010',
  '+201000000011',
  '+201000000012',
];
const secret = 'e2e'.repeat(16);
const port = Number(process.env.PORT ?? 4100);

const dataDir = mkdtempSync(join(tmpdir(), 'naseh-e2e-db-'));
const database = await startEmbeddedDatabase({
  dataDir,
  port: port + 1000,
  database: 'naseh_e2e',
  persistent: false,
});

const env = loadEnv({
  NODE_ENV: 'development',
  LOG_LEVEL: 'warn',
  PORT: String(port),
  DATABASE_URL: database.url,
  JWT_SECRET: secret,
  OTP_PEPPER: secret,
  OTP_FIXED_CODE: '123456',
  AUTH_RATE_LIMIT: '1000',
  STOCKS_ENABLED: 'true',
  CORS_ORIGINS: 'http://localhost:4173',
});
const db = createDatabase(env.DATABASE_URL);
await db.user.createMany({
  data: ADMIN_PHONES.map((phone) => ({
    phone,
    role: 'ADMIN' as const,
    name: 'عصام',
    onboardedAt: new Date(),
  })),
});

const { app } = createApp(createContainer(env, db, createLogger(env)));
const server = app.listen(port, () => {
  console.log(`e2e API ready on http://localhost:${port}`);
});

const stop = () => {
  server.close();
  void db
    .$disconnect()
    .then(() => database.stop())
    .finally(() => {
      rmSync(dataDir, { recursive: true, force: true });
      process.exit(0);
    });
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
