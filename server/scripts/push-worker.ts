import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';

const env = loadEnv();
const logger = createLogger(env);
const db = createDatabase(env.DATABASE_URL);
const { push } = createContainer(env, db, logger);
let running: Promise<void> | null = null;

function tick() {
  if (running) return;
  running = push
    .deliver()
    .then(({ sent, failed }) => {
      if (sent || failed) logger.info({ sent, failed }, 'Browser push delivery finished');
    })
    .catch(() => {
      logger.error('Browser push delivery failed');
    })
    .finally(() => {
      running = null;
    });
}

tick();
const timer = setInterval(tick, 60_000);
async function stop() {
  clearInterval(timer);
  await running;
  await db.$disconnect();
}
process.once('SIGINT', () => {
  void stop();
});
process.once('SIGTERM', () => {
  void stop();
});
