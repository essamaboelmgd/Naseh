import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createContainer } from './container.js';
import { createLogger } from './lib/logger.js';
import { createDatabase } from './lib/prisma.js';

const env = loadEnv();
const logger = createLogger(env);
const db = createDatabase(env.DATABASE_URL);
const { app } = createApp(createContainer(env, db, logger));

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  server.close(() => {
    void db.$disconnect().finally(() => process.exit(0));
  });
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
