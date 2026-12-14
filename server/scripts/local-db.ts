import { resolve } from 'node:path';
import { startEmbeddedDatabase } from './embedded-db.js';

const port = Number(process.env.LOCAL_DB_PORT ?? 5433);
const database = await startEmbeddedDatabase({
  dataDir: resolve(import.meta.dirname, '../.pgdata'),
  port,
  database: 'naseh',
  persistent: true,
});

console.log(
  `PostgreSQL is running. Put this in server/.env:\n\nDATABASE_URL=${database.url}\n\nPress Ctrl+C to stop.`,
);

const stop = () => {
  void database.stop().then(() => process.exit(0));
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
