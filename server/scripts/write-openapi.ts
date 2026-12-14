import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';

const placeholderSecret = 'x'.repeat(32);
const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://unused@localhost/unused',
  JWT_SECRET: placeholderSecret,
  OTP_PEPPER: placeholderSecret,
});
const db = createDatabase(env.DATABASE_URL);
const { document } = createApp(createContainer(env, db, createLogger(env)));

const target = resolve(import.meta.dirname, '../../shared/openapi.json');
writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
console.log(`wrote ${target}`);
