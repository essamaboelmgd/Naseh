import type { Logger } from 'pino';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import type { Database } from '../lib/prisma.js';
import {
  BLOCK_IP_CACHE_TTL_MS,
  getBlockIpCacheVersion,
  isPrivateOrLoopbackIp,
  normalizeIp,
} from '../modules/blocks/blocks.service.js';

interface BlockGuardDeps {
  db: Database;
  logger: Pick<Logger, 'warn'>;
}

export function createBlockGuard({ db, logger }: BlockGuardDeps): RequestHandler {
  let cache: { addresses: Set<string>; expiresAt: number; version: number } | undefined;
  let pending: { version: number; promise: Promise<Set<string>> } | undefined;

  async function loadAddresses() {
    const version = getBlockIpCacheVersion();
    if (cache && cache.version === version && cache.expiresAt > Date.now()) return cache.addresses;
    try {
      let promise = pending?.version === version ? pending.promise : undefined;
      if (!promise) {
        promise = db.blockEntry
          .findMany({
            where: { kind: 'IP', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
            select: { value: true },
          })
          .then(
            (rows) =>
              new Set(
                rows.map(({ value }) => normalizeIp(value)).filter((value) => value !== null),
              ),
          );
        pending = { version, promise };
      }
      const addresses = await promise;
      if (version !== getBlockIpCacheVersion()) return await loadAddresses();
      cache = { addresses, expiresAt: Date.now() + BLOCK_IP_CACHE_TTL_MS, version };
      if (pending?.version === version) pending = undefined;
      return addresses;
    } catch (error) {
      if (pending?.version === version) pending = undefined;
      cache = undefined;
      logger.warn({ err: error }, 'block address cache load failed; allowing request');
      return null;
    }
  }

  return async (req, _res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    const address = normalizeIp(req.ip);
    if (!address) {
      next();
      return;
    }
    const addresses = await loadAddresses();
    if (!addresses) {
      next();
      return;
    }
    if (addresses.has(address) && !isPrivateOrLoopbackIp(address)) {
      next(new AppError('BLOCKED', 'This address is blocked'));
      return;
    }
    next();
  };
}
