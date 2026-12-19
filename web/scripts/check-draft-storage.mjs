import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  assert(address && typeof address !== 'string');
  browser = await chromium.launch({
    ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}),
    headless: true,
  });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}/src/features/offline/draft-store.ts`);
  const result = await page.evaluate(async () => {
    const store = await import('/src/features/offline/draft-store.ts');
    const transaction = {
      type: 'EXPENSE',
      accountId: 'account-1',
      categoryId: 'category-1',
      amount: 1250,
      title: 'Private title',
      occurredAt: '2026-12-19T10:00:00.000Z',
    };
    const id = await store.saveDraft('user-1', transaction, { account: 'Cash', currency: 'EGP' });
    const other = await store.listDrafts('user-2');
    await store.markAttempted('user-1', id);
    await store.markConflict('user-1', id);
    const saved = await store.listDrafts('user-1');
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('naseh-transaction-drafts');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const rows = await new Promise((resolve, reject) => {
      const request = db.transaction('drafts').objectStore('drafts').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    const plaintextStored = JSON.stringify(rows).includes('Private title');
    await store.clearAllDrafts();
    return { id, other, saved, plaintextStored, remaining: await store.listDrafts('user-1') };
  });
  assert.equal(result.other.length, 0);
  assert.equal(result.saved[0].mutationId, result.id);
  assert.equal(result.saved[0].transaction.title, 'Private title');
  assert.equal(result.saved[0].attempted, true);
  assert.equal(result.saved[0].conflict, true);
  assert.equal(result.plaintextStored, false);
  assert.equal(result.remaining.length, 0);
  process.stdout.write('Encrypted draft storage check passed\n');
} finally {
  await browser?.close();
  await server.close();
}
