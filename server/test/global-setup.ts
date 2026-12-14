import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { startEmbeddedDatabase } from '../scripts/embedded-db.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') resolve(address.port);
        else reject(new Error('Could not find a free port'));
      });
    });
  });

export default async function setup(project: TestProject) {
  if (process.env.TEST_DATABASE_URL) {
    const { migrate } = await import('../scripts/embedded-db.js');
    migrate(process.env.TEST_DATABASE_URL);
    project.provide('databaseUrl', process.env.TEST_DATABASE_URL);
    return;
  }

  const dataDir = mkdtempSync(join(tmpdir(), 'naseh-test-db-'));
  const database = await startEmbeddedDatabase({
    dataDir,
    port: await freePort(),
    database: 'naseh_test',
    persistent: false,
  });
  project.provide('databaseUrl', database.url);

  return async () => {
    await database.stop();
    rmSync(dataDir, { recursive: true, force: true });
  };
}
