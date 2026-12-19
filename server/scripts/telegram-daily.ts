import { loadEnv } from '../src/config/env.js';
import { createContainer } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';

const env = loadEnv();
const logger = createLogger(env);
const db = createDatabase(env.DATABASE_URL);
const { telegram } = createContainer(env, db, logger);
let running: Promise<void> | null = null;

function tick() {
  if (running) return;
  running = telegram
    .sendDaily()
    .then(({ sent, failed }) => {
      if (sent || failed) logger.info({ sent, failed }, 'Telegram daily summary finished');
    })
    .catch(() => {
      logger.error('Telegram daily summary failed');
    })
    .finally(() => {
      running = null;
    });
}

tick();
const timer = setInterval(tick, 15 * 60_000);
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
