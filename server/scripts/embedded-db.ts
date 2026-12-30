import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import EmbeddedPostgres from 'embedded-postgres';

const USER = 'postgres';
const PASSWORD = 'postgres';
const require = createRequire(import.meta.url);

/** A database thrown away after the run does not need to survive a crash, so it never waits for the disk. */
const THROWAWAY_FLAGS = [
  '-c',
  'fsync=off',
  '-c',
  'synchronous_commit=off',
  '-c',
  'full_page_writes=off',
];

export interface EmbeddedDatabase {
  url: string;
  stop(): Promise<void>;
}

export async function startEmbeddedDatabase(options: {
  dataDir: string;
  port: number;
  database: string;
  persistent: boolean;
}): Promise<EmbeddedDatabase> {
  const postgres = new EmbeddedPostgres({
    databaseDir: options.dataDir,
    user: USER,
    password: PASSWORD,
    port: options.port,
    persistent: options.persistent,
    autoRehydrateSymlinks: true,
    initdbFlags: ['--encoding=UTF8', '--no-locale'],
    postgresFlags: options.persistent ? [] : THROWAWAY_FLAGS,
    onLog: () => undefined,
  });

  const { existsSync } = await import('node:fs');
  if (!existsSync(`${options.dataDir}/PG_VERSION`)) await postgres.initialise();
  await postgres.start();

  const client = postgres.getPgClient();
  await client.connect();
  const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
    options.database,
  ]);
  if (found.rowCount === 0)
    await client.query(`CREATE DATABASE "${options.database}" ENCODING 'UTF8' TEMPLATE template0`);
  await client.end();

  const url = `postgresql://${USER}:${PASSWORD}@localhost:${options.port}/${options.database}`;
  migrate(url);

  return { url, stop: () => postgres.stop() };
}

export function migrate(url: string) {
  const prismaCli = require.resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
